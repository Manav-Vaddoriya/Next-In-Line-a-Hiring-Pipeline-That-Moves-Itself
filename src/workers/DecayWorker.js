const mongoose = require('mongoose');
const DecayService = require('../services/DecayService');
const logger = require('../utils/logger');

class DecayWorker {
  // Static mutex flag intrinsically ensures no two intervals on the same Node cluster overlap
  // preventing database overload in cases where query executions slow down beyond the 10s gap.
  static isRunning = false;
  static _intervalId = null;

  /**
   * Initializes the Orchestration loop natively
   */
  static start(intervalMs = window_ms()) {
    if (this._intervalId) return;

    logger.info(`Orchestrator: Decay Worker Booting. Processing Interval: ${intervalMs}ms`);

    this._intervalId = setInterval(async () => {
      if (this.isRunning) {
        logger.warn(`Decay Worker: Previous cycle deeply iterating. Yielding current interval heartbeat.`);
        return;
      }
      
      this.isRunning = true;
      try {
         await this.runDecayChecks();
      } finally {
         this.isRunning = false; // Release strict lock
      }
    }, intervalMs);
  }

  static stop() {
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
      logger.info('Decay Worker Gracefully Terminated.');
    }
  }

  static async runDecayChecks() {
    // NATIVE DISTRIBUTED LOCK FOR HIGH-AVAILABILITY CLUSTERS
    // Eliminates the "Thundering Herd" where 50 scaled servers fire simultaneously.
    let lockAcquired = false;
    const lockKey = 'decay_worker_mutex';
    const lockExpiryTtlMs = 30000; // 30 seconds

    try {
      // 1. Attempt absolutely initial exact-lock assignment natively
      await mongoose.connection.collection('cluster_locks').insertOne({ 
          _id: lockKey, 
          lockedAt: new Date() 
      });
      lockAcquired = true;
    } catch (e) {
      if (e.code === 11000) {
        // 2. If it exists, gracefully check if the previous server crashed and dropped a stale lock
        const stolenLock = await mongoose.connection.collection('cluster_locks').findOneAndUpdate(
          { _id: lockKey, lockedAt: { $lt: new Date(Date.now() - lockExpiryTtlMs) } },
          { $set: { lockedAt: new Date() } }
        );
        if (stolenLock) {
            lockAcquired = true;
        }
      }
    }

    if (!lockAcquired) {
       // Silently bypass. A different server in our cluster is handling the load reliably.
       return; 
    }

    try {
       await DecayService.processDecay();
    } finally {
       // Free the synchronized lock
       await mongoose.connection.collection('cluster_locks').deleteOne({ _id: lockKey });
    }
  }
}

function window_ms() {
    return parseInt(process.env.DECAY_WORKER_INTERVAL_MS || '10000', 10);
}

module.exports = DecayWorker;
