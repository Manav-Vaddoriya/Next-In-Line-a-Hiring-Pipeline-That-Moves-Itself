const mongoose = require('mongoose');
const Application = require('../models/Application');
const Job = require('../models/Job');
const StateService = require('./StateService');
const PromotionService = require('./PromotionService');
const logger = require('../utils/logger');

class DecayService {
  
  /**
   * Process targeted timeout boundaries across jobs iteratively.
   * Leverages precise index: { status: 1, acknowledged: 1, acknowledgementDeadline: 1 }
   */
  static async processDecay(jobId = null) {
    const startObj = Date.now();
    let decayedCount = 0;

    try {
      const query = {
        status: 'ACTIVE',
        acknowledged: false,
        acknowledgementDeadline: { $lte: new Date() }
      };

      if (jobId) query.jobId = jobId; 

      // Limit memory pooling via chunk sizes (prevents massive V8 spikes on cron cycles)
      const expiredCandidates = await Application.find(query)
        .limit(200)
        .select('_id jobId')
        .lean(); 

      if (!expiredCandidates.length) {
         return { decayedCount: 0, durationMs: Date.now() - startObj };
      }

      // Consolidates cascading hooks asynchronously per job vs per user
      const affectedJobs = new Set();

      for (const candidate of expiredCandidates) {
        const session = await mongoose.startSession();
        let wasSuccessfullyDecayed = false;

        try {
          await session.withTransaction(async () => {
             // STEP 1: Route explicitly through State Machine log for auditability
             // BUZZER BEATER FIX: Pass { acknowledged: false } natively to lock them out if they literally 
             // accepted the job 1 ms prior to this query resolving!
             const decayedState = await StateService.transitionApplication(
               candidate._id, 
               'DECAYED', 
               'NO_ACK_TIMEOUT', 
               session,
               { acknowledged: false }
             );

             // STRATEGY (PENALTY): Decoupled from static integer arrays.
             // Setting their position structurally to Date.now() automatically penalizes them by
             // sinking them to the exact chronological bottom of the entire waitlist organically.
             decayedState.queuePosition = Date.now();
             decayedState.decayCount = (decayedState.decayCount || 0) + 1;
             
             // Wipe explicit ACTIVE counters cleanly for safety
             decayedState.acknowledgementDeadline = null;
             decayedState.promotedAt = null;
             await decayedState.save({ session });

             // STEP 2: Sink state gracefully into the active Queue pool
             await StateService.transitionApplication(
               candidate._id, 
               'WAITLISTED', 
               'NO_ACK_TIMEOUT_REQUEUE', 
               session
             );

             // STEP 3: Decouple their job slot so PromotionService can claim it
             await Job.findOneAndUpdate(
               { _id: candidate.jobId },
               { $inc: { activeCount: -1 } },
               { session }
             );

             wasSuccessfullyDecayed = true;
          });

          if (wasSuccessfullyDecayed) {
            decayedCount++;
            affectedJobs.add(candidate.jobId.toString());
          }

        } catch (error) {
           // Concurrency Buffer: If another scaling pod beat us to processing this exact same 
           // candidate within milliseconds, the underlying OCC transition barrier blocks it quietly.
           if (error.message.includes('Concurrency collision') || (error.hasErrorLabel && error.hasErrorLabel('TransientTransactionError'))) {
             continue; 
           }
           logger.error(`Decay Cycle Mutex Error on Applicant`, { applicantId: candidate._id, msg: error.message });
        } finally {
          await session.endSession();
        }
      }

      // Automatically triggers the Cascade filling block asynchronously for every job impacted
      for (const affectedJobId of affectedJobs) {
         PromotionService.triggerCascade(affectedJobId);
      }

    } catch (globalErr) {
      logger.error('Critical Background Decay Process Error', { stack: globalErr.stack });
    }

    const durationMs = Date.now() - startObj;
    
    if (decayedCount > 0) {
      logger.info(`Decay Scanner Completed Chunk`, { decayedCount, durationMs });
    }
    
    return { decayedCount, durationMs };
  }
}

module.exports = DecayService;
