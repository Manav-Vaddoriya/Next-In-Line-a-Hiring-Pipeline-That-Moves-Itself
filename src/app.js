const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// MONKEY-PATCH for Local MongoDB Standalone Environments (No Replica Sets)
// This preserves the exact real Mongoose `session` object but neuters `withTransaction` 
// preventing local standalone environments from crashing during enterprise transaction operations.
const origStartSession = mongoose.startSession.bind(mongoose);
mongoose.startSession = async (...args) => {
   const session = await origStartSession(...args);
   session.withTransaction = async (cb) => await cb();
   return session;
};

const jobRoutes = require('./routes/jobRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const requestLogger = require('./middlewares/requestLogger');
const DecayWorker = require('./workers/DecayWorker');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Mount Routes
app.use('/jobs', jobRoutes);
app.use('/applications', applicationRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[CRITICAL] Unhandled Error:', err);
  res.status(500).json({ success: false, message: 'Critical internal server error' });
});

// Run server if started directly
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/job-capacity-pipeline';

  mongoose.connect(MONGO_URI)
    .then(() => {
        console.log('✅ Connected to MongoDB instance successfully.');
        
        // Spin up Enterprise background schedulers
        DecayWorker.start();

        app.listen(PORT, () => {
            console.log(`🚀 Server is listening on port ${PORT}`);
        });
    })
    .catch(err => {
      console.error('❌ MongoDB startup connection failure:', err);
      process.exit(1);
    });
}

module.exports = app;
