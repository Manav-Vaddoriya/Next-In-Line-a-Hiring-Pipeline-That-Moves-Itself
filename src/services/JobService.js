const mongoose = require('mongoose');
const Job = require('../models/Job');
const Application = require('../models/Application');
const StateService = require('./StateService');
const logger = require('../utils/logger');

class JobService {
  
  /**
   * Create a new Job Opening.
   */
  static async createJob({ title, capacity }) {
    if (!title || capacity <= 0) {
      throw new Error("Invalid job parameters. Capacity must be at least 1.");
    }
    const job = new Job({ title, capacity });
    return await job.save();
  }

  /**
   * Concurrency-safe, robust logic to apply/waitlist for a job slot.
   */
  static async applyToJob(jobId, userId, requestId) {
    // Stage 1: Fast IDEMPOTENCY check (avoids opening transaction if duplicate)
    let existingApplication = await Application.findOne({ jobId, userId });
    if (existingApplication) {
      logger.info('Idempotency triggered: User already applied', { requestId, jobId, userId });
      return existingApplication;
    }

    const session = await mongoose.startSession();
    let resultingApplication = null;

    try {
      // Begin an ACID transaction. This handles concurrent double-clicks and ensures
      // that the job slot, the application status, and the event log all commit together.
      await session.withTransaction(async () => {
        
        // Double-check idempotency inside the execution lock space
        existingApplication = await Application.findOne({ jobId, userId }).session(session);
        if (existingApplication) {
          resultingApplication = existingApplication;
          return; // Break out of transaction
        }

        // Initialize the pending application record to ensure referential integrity for our Event Log
        const [app] = await Application.create([{
          jobId,
          userId,
          status: 'APPLIED' // Base state
        }], { session });

        await StateService.initializeApplicationLog(app._id, 'USER_INITIATED', session);

        // Stage 2: Attempt to claim the ACTIVE slot using MongoDB atomic conditions
        // we use $expr to evaluate document fields against each other atomically.
        const acquiredJobSlot = await Job.findOneAndUpdate(
          { 
             _id: jobId, 
             $expr: { $lt: ["$activeCount", "$capacity"] } 
          },
          { $inc: { activeCount: 1 } }, // Only increments if slot is available
          { new: true, session }
        );

        if (acquiredJobSlot) {
          // Process atomic promotion logic through Central State Machine
          resultingApplication = await StateService.transitionApplication(app._id, 'ACTIVE', 'SLOT_ACQUIRED', session);
          return;
        }

        // Stage 3: Slot allocation failed -> Move to WAITLISTED status
        // We utilize dynamic high-resolution timestamps to define sorting rank smoothly without document locking.
        const jobExists = await Job.exists({ _id: jobId }).session(session);
        if (!jobExists) throw new Error('Job not found');

        app.queuePosition = Date.now();
        await app.save({ session });
        
        // Execute the state change completely through the formalized state machine
        resultingApplication = await StateService.transitionApplication(app._id, 'WAITLISTED', 'CAPACITY_FULL', session);
      });

    } catch (error) {
      // In a completely distributed system, if the user hits 2 different edge nodes at the exact same ms,
      // the `Application.create()` index will fire this E11000 duplicate identifier before resolving the Promise.
      if (error.code === 11000) {
        logger.warn('Concurrent double application prevented by MongoDB Unique Index', { requestId, userId });
        resultingApplication = await Application.findOne({ jobId, userId });
        if (resultingApplication) return resultingApplication;
      }
      
      logger.error('Transaction failure during application', { requestId, error: error.message });
      throw error;
      
    } finally {
      session.endSession();
    }

    return resultingApplication;
  }
}

module.exports = JobService;
