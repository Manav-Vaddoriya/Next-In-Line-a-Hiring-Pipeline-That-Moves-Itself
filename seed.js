const mongoose = require('mongoose');
const Job = require('./src/models/Job');
const Application = require('./src/models/Application');
const JobService = require('./src/services/JobService');
// NATIVE MONKEY-PATCH for Local MongoDB Standalone Environments (No Replica Sets)
// This preserves the exact real Mongoose `session` object so downstream functions accept it,
// but neuters the `withTransaction` method which inherently crashes on Standalone installations.
const origStartSession = mongoose.startSession.bind(mongoose);
mongoose.startSession = async (...args) => {
   const session = await origStartSession(...args);
   session.withTransaction = async (cb) => await cb();
   return session;
};

const MONGO_URI = 'mongodb://localhost:27017/job-capacity-pipeline';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB.');

    // Clear previous
    await Job.deleteMany({});
    await Application.deleteMany({});
    console.log('🧹 Purged existing data.');

    // Create a job with capacity 3
    const job = await Job.create({
      title: 'Senior Backend Engineer',
      capacity: 3,
      activeCount: 0
    });
    console.log(`🏭 Created Job: ${job.title} (ID: ${job._id}) with capacity 3`);

    // Simulate 5 users applying concurrently
    const users = [
      new mongoose.Types.ObjectId(), // #1
      new mongoose.Types.ObjectId(), // #2
      new mongoose.Types.ObjectId(), // #3
      new mongoose.Types.ObjectId(), // #4 (Waitlist 1)
      new mongoose.Types.ObjectId()  // #5 (Waitlist 2)
    ];

    console.log(`Simulating 5 immediate applications...`);
    for (const userId of users) {
      await JobService.applyToJob(job._id, userId, 'seed-script');
    }

    // Verify Output
    const active = await Application.countDocuments({ jobId: job._id, status: 'ACTIVE' });
    const waitlisted = await Application.countDocuments({ jobId: job._id, status: 'WAITLISTED' });
    
    console.log(`\nSEED RESULTS:`);
    console.log(`Active Applicants: ${active} (Expected 3)`);
    console.log(`Waitlisted Applicants: ${waitlisted} (Expected 2)`);
    
    console.log(`\nSeed complete! You can open the React Dashboard using Job ID:`);
    console.log(`http://localhost:5173/dashboard/${job._id}`);

  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
