const Application = require('../models/Application');
const StateTransition = require('../models/StateTransition');
const logger = require('../utils/logger');

// Centralized State Machine Configuration
const validTransitions = {
  null: ['APPLIED'], // Represents initial creation boundary
  APPLIED: ['WAITLISTED', 'ACTIVE', 'WITHDRAWN', 'REJECTED', 'SYSTEM_QUARANTINED'],
  WAITLISTED: ['ACTIVE', 'WITHDRAWN', 'REJECTED', 'EXPIRED', 'SYSTEM_QUARANTINED'],
  ACTIVE: ['HIRED', 'REJECTED', 'DECAYED', 'WITHDRAWN'],
  DECAYED: ['WAITLISTED', 'REJECTED', 'WITHDRAWN'],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
  EXPIRED: []
};

class StateService {
  /**
   * The core State Machine kernel.
   * Fetches the document, strictly validates the pathway, transitions the status, and writes the Event Sourcing log.
   * Can accept a MongoDB session to enforce atomic rollback across isolated collections.
   */
  static async transitionApplication(applicationId, toState, reason, session = null, extraConditions = {}) {
    // We enforce native conditional bounds at the exact ms of execution preventing read-phantom mutations.
    const app = await Application.findById(applicationId).session(session);
    if (!app) throw new Error('Application not found');

    const fromState = app.status;

    // State validation
    const validNextStates = validTransitions[fromState] || [];
    if (!validNextStates.includes(toState)) {
      throw new Error(`Invalid state machine transition: Cannot move from ${fromState} to ${toState}`);
    }

    // Atomic Mutate State - enforces WiredTiger lock using both ID and the expected baseline state
    const updatePayload = { status: toState };
    if (toState === 'ACTIVE') {
      updatePayload.promotedAt = new Date();
      updatePayload.acknowledged = false;
      const decayWindowMs = parseInt(process.env.DECAY_WINDOW_MS || '86400000', 10); // Default 24HR
      updatePayload.acknowledgementDeadline = new Date(Date.now() + decayWindowMs);
    }
    
    // Atomic Mutate State - enforces WiredTiger lock using ID, expected state, and strict custom payload filters!
    const queryLock = { _id: applicationId, status: fromState, ...extraConditions };
    const updatedApp = await Application.findOneAndUpdate(
      queryLock,
      { $set: updatePayload },
      { new: true, session }
    );

    if (!updatedApp) {
      throw new Error("Concurrency collision: Application state mutated before sequence could complete.");
    }

    // Mandatory Audit Record
    await StateTransition.create([{
      applicationId,
      fromState,
      toState,
      reason
    }], { session });

    logger.info(`State Machine Transitioned`, { applicationId, fromState, toState, reason });
    return updatedApp;
  }

  /**
   * Log Initial State (Used explicitly when the Application is first inserted)
   */
  static async initializeApplicationLog(applicationId, reason, session = null) {
    // Direct log mechanism exclusively for genesis creation where no prior state exists
    await StateTransition.create([{
      applicationId,
      fromState: null,
      toState: 'APPLIED',
      reason
    }], { session });
  }

  /**
   * Retrieval of purely chronological state shifts with protected session pass-through.
   */
  static async getApplicationHistory(applicationId, session = null) {
    return await StateTransition.find({ applicationId })
      .sort({ createdAt: 1, _id: 1 })
      .session(session);
  }

  /**
   * Advanced: Reconstruct the complete state derived completely from pure logs (Event Sourcing).
   */
  static async reconstructState(applicationId, session = null) {
    const events = await StateTransition.find({ applicationId })
      .sort({ createdAt: 1, _id: 1 })
      .session(session);

    if (!events.length) throw new Error('No history found');

    let currentState = null;
    for (const event of events) {
      // Replay transitions
      if (currentState !== event.fromState && event.fromState !== null) {
        throw new Error(`Corrupted event sourcing chain: expected ${currentState} but log dictates ${event.fromState}`);
      }
      currentState = event.toState;
    }

    return currentState;
  }
}

module.exports = StateService;
