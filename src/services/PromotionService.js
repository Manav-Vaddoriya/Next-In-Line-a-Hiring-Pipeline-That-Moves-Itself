const mongoose = require('mongoose');
const Job = require('../models/Job');
const Application = require('../models/Application');
const StateService = require('./StateService');
const logger = require('../utils/logger');

class PromotionService {
  // In-Memory Mutex Debouncer to completely prevent Thundering Herds
  static processingLocks = new Set();
  
  /**
   * The new Debounced asynchronous handler.
   */
  static triggerCascade(jobId) {
    const jobKey = jobId.toString();
    if (this.processingLocks.has(jobKey)) {
      logger.info('Debounce active: Cascade already streaming natively for Job', { jobId });
      return; 
    }

    // Initialize lock
    this.processingLocks.add(jobKey);

    // Completely offload from the HTTP cycle
    setImmediate(async () => {
      try {
        await this.fillActiveSlotsBulk(jobId);
      } catch (err) {
        logger.error('Background Cascade Processing Exception', { jobId, stack: err.stack });
      } finally {
        this.processingLocks.delete(jobKey);
      }
    });
  }

  /**
   * Bulk Optimized Fast-Fill Implementation 
   * Dramatically reduces N+1 loop limitations by processing chunks simultaneously using mathematical deltas.
   */
  static async fillActiveSlotsBulk(jobId) {
    logger.info(`Initializing Bulk Promotion Cascade Pipeline`, { jobId });
    
    // We utilize consecutive loops in case the waitlist populates actively while we process
    let poolHasSpace = true;
    let totalPromoted = 0;

    while (poolHasSpace) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          
          // 1. Snapshot exactly how much space exists
          const job = await Job.findById(jobId).session(session);
          if (!job) throw new Error('Job Integrity Exception');

          const deltaSpace = job.capacity - job.activeCount;
          if (deltaSpace <= 0) {
            poolHasSpace = false;
            return;
          }

          // 2. Atomically lock the bulk buffer size directly utilizing Optimistic Concurrency Control
          const acquired = await Job.findOneAndUpdate(
            { _id: jobId, activeCount: job.activeCount }, 
            { $inc: { activeCount: deltaSpace } },
            { session }
          );

          if (!acquired) {
            throw new Error('TransientCollision'); // Restart loop dynamically
          }

          // 3. Extract the perfect subset of Waitlisted candidates equivalent strictly to the delta array
          const waitlisted = await Application.find({ jobId, status: 'WAITLISTED' })
             .sort({ queuePosition: 1, _id: 1 })
             .limit(deltaSpace)
             .session(session);

          // 4. Compensation Check - If Queue didn't have enough bodies to fill our mathematical buffer lock
          const actualValidCandidates = waitlisted.length;
          if (actualValidCandidates < deltaSpace) {
             const overAllocatedGap = deltaSpace - actualValidCandidates;
             await Job.findOneAndUpdate(
                { _id: jobId },
                { $inc: { activeCount: -overAllocatedGap } },
                { session }
             );
          }

          if (actualValidCandidates === 0) {
             poolHasSpace = false;
             return;
          }

          // 5. Execute secure State Machine validations asynchronously using Promise iterations
          for (const candidate of waitlisted) {
            try {
               await StateService.transitionApplication(candidate._id, 'ACTIVE', 'SYSTEM_BULK_PROMOTED', session);
               totalPromoted++;
            } catch (transitionException) {
               // POISON PILL INTERCEPTION
               // Crucial mechanism to prevent corrupted individual entries from locking horizontal systems
               logger.warn(`Poison Pill Record Intercepted! Isolating via Quarantine.`, { 
                 applicationId: candidate._id, error: transitionException.message 
               });
               
               await Application.updateOne(
                 { _id: candidate._id }, 
                 { $set: { status: 'SYSTEM_QUARANTINED', decayCount: 9999 } }, 
                 { session }
               );

               // Since they failed the workflow, we MUST refund the exact slot we charged in Step 2.
               await Job.findOneAndUpdate({ _id: jobId }, { $inc: { activeCount: -1 } }, { session });
            }
          }
        });
      } catch (error) {
        if (error.message === 'TransientCollision' || error.hasErrorLabel && error.hasErrorLabel('TransientTransactionError')) {
           // Standard OCC throttle. Let it organically replay.
           continue;
        } else {
           poolHasSpace = false;
           throw error;
        }
      } finally {
        await session.endSession();
      }
    }

    if (totalPromoted > 0) {
      logger.info(`Cascade Resolved Successfully`, { jobId, totalPromoted });
    }
  }

  /**
   * Universal Frontend Integration Bridge
   * Safely frees up constraints before initiating independent cascades.
   */
  static async exitActiveStateAndTriggerCascade(jobId, applicationId, terminalState, reason) {
    const session = await mongoose.startSession();
    
    try {
      await session.withTransaction(async () => {
        await StateService.transitionApplication(applicationId, terminalState, reason, session);
        await Job.findOneAndUpdate({ _id: jobId }, { $inc: { activeCount: -1 } }, { session });
      });
    } finally {
      await session.endSession();
    }

    // Call the robust memory-capped debouncing engine
    this.triggerCascade(jobId);
  }
}

module.exports = PromotionService;
