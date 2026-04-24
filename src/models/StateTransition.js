const mongoose = require('mongoose');

const stateTransitionSchema = new mongoose.Schema({
  applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
  fromState: { type: String, default: null },
  toState: { type: String, required: true },
  reason: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('StateTransition', stateTransitionSchema);
