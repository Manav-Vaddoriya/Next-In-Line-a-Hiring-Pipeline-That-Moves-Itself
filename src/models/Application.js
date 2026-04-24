const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  status: { 
    type: String, 
    enum: ['APPLIED', 'WAITLISTED', 'ACTIVE', 'REJECTED', 'DECAYED', 'HIRED', 'WITHDRAWN', 'EXPIRED', 'SYSTEM_QUARANTINED'], 
    required: true, 
    default: 'APPLIED' 
  },
  queuePosition: { type: Number, default: null },
  decayCount: { type: Number, default: 0 },
  promotedAt: { type: Date, default: null },
  acknowledged: { type: Boolean, default: false },
  acknowledgementDeadline: { type: Date, default: null }
}, { timestamps: true });

// 1. Enforce single application per user per job
applicationSchema.index({ jobId: 1, userId: 1 }, { unique: true });

// 2. Queue Engine Indexes: Optimize fetching the next in line
// This index perfectly supports `.find({ jobId: X, status: 'WAITLISTED' }).sort({ queuePosition: 1 })`
applicationSchema.index({ jobId: 1, status: 1, queuePosition: 1 });

// 3. Queue Edge Cases Index: Optimize finding gaps or last position specifically
applicationSchema.index({ jobId: 1, queuePosition: 1 });

// 4. Decay Scanner Index: Critical path for background workers to execute instantly
applicationSchema.index({ status: 1, acknowledged: 1, acknowledgementDeadline: 1 });

module.exports = mongoose.model('Application', applicationSchema);
