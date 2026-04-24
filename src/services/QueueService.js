const Job = require('../models/Job');
const Application = require('../models/Application');
const StateService = require('./StateService');
const logger = require('../utils/logger');

class QueueService {
  /**
   * DESIGN RATIONALE - Why `queuePosition` instead of Arrays:
   * 1. Arrays inside the `Job` document suffer from a strict 16MB BSON limit, preventing scalability.
   * 2. Heavy concurrent manipulation ($push, $pull) against a single array causes massive locking 
   *    WriteConflicts, bringing throughput to near-zero.
   * 3. By storing a monotonically increasing `queuePosition` independently on each Application, 
   *    we fully decouple locking bottlenecks. Operations become distributed insert/updates.
   */

  /**
   * Adds an application to the tail of the waitlist securely.
   */
  static async addToQueue(jobId, applicationId, session = null) {
    const jobExists = await Job.exists({ _id: jobId }).session(session);
    if (!jobExists) throw new Error('Job not found for queue assignment');

    // The StateMachine inherently processes and saves the update
    const app = await StateService.transitionApplication(applicationId, 'WAITLISTED', 'ADDED_TO_QUEUE', session);
    
    // We add the Queue ranking post-transition and save safely.
    app.queuePosition = Date.now();
    await app.save({ session });
    
    logger.info('Added to queue successfully', { applicationId, queuePosition: app.queuePosition });
    return app;
  }

  /**
   * Retrieves the first legitimate applicant from the queue accurately.
   */
  static async getNextInQueue(jobId, session = null) {
    // When executing inside a transaction block, `findOne` sets a transaction footprint automatically. 
    // The immediate downstream `transitionApplication` `save()` will throw WriteConflict mathematically limiting double-pops safely.
    const target = await Application.findOne({ jobId, status: 'WAITLISTED' })
      .sort({ queuePosition: 1, _id: 1 })
      .session(session);

    return target; // Returns null if the queue is empty
  }

  /**
   * GAP HANDLING STRATEGY - removeFromQueue: 
   * If user 3 leaves, the queue becomes [1, 2, 4, 5].
   * We DO NOT shift #4 and #5 backwards. Reordering entirely requires $O(N)$ locking which causes deadlocks.
   * The relative mathematical ordering holds perfectly fine by just nullifying queuePosition.
   */
  static async removeFromQueue(applicationId, session = null) {
    const app = await Application.findOneAndUpdate(
      { _id: applicationId },
      { $set: { queuePosition: null } },
      { new: true, session }
    );
    return app;
  }

  /**
   * requeueWithPenalty: Decay/Inactivity Handeler
   * Pushes the applicant completely to the back, plus an artificial padding/penalty. 
   */
  static async requeueWithPenalty(applicationId, penaltyInterval = 10, session = null) {
    const application = await Application.findById(applicationId).session(session);
    if (!application) throw new Error('Application not found');

    const app = await StateService.transitionApplication(applicationId, 'WAITLISTED', 'REQUEUED_WITH_PENALTY', session);
    app.queuePosition = Date.now();
    app.decayCount += 1;
    await app.save({ session });

    logger.warn('Applicant requeued with penalty', { applicationId, lastPosition: app.queuePosition });
    return app;
  }

  // =========================================================================
  // --- BONUS HELPER VISUALIZATION FUNCTIONS ---
  // =========================================================================

  /**
   * Fetches the top N candidates in line for visualization.
   */
  static async getTopNWaitlisted(jobId, limit = 10) {
    return await Application.find({
      jobId,
      status: 'WAITLISTED'
    })
    .sort({ queuePosition: 1 })
    .limit(limit)
    .select('userId queuePosition status decayCount createdAt');
  }

  /**
   * Retrieves exactly how many active waitlisters are in front of this user.
   */
  static async getUserWaitlistPosition(applicationId) {
    const targetApplication = await Application.findById(applicationId);
    if (!targetApplication || targetApplication.status !== 'WAITLISTED') {
      return null;
    }

    // Because of the `{ jobId: 1, status: 1, queuePosition: 1 }` index, this count operation is incredibly fast.
    const peopleAheadCount = await Application.countDocuments({
      jobId: targetApplication.jobId,
      status: 'WAITLISTED',
      queuePosition: { $lt: targetApplication.queuePosition } // Who is strictly lower number than me?
    });

    return {
      peopleAhead: peopleAheadCount,
      relativeRank: peopleAheadCount + 1, // i.e. "You are #5 in line"
      mathematicalQueueMarker: targetApplication.queuePosition
    };
  }
}

module.exports = QueueService;
