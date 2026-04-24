const JobService = require('../services/JobService');
const Job = require('../models/Job');
const Application = require('../models/Application');
const logger = require('../utils/logger');

class JobController {
  
  static async createJob(req, res) {
    try {
      const { title, capacity } = req.body;
      const job = await JobService.createJob({ title, capacity });
      
      return res.status(201).json({ 
        success: true, 
        data: job 
      });
    } catch (err) {
      logger.warn('Failed to create job', { error: err.message, requestId: req.id });
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  static async apply(req, res) {
    try {
      const { jobId } = req.params;
      const { userId } = req.body;

      if (!userId) {
        return res.status(400).json({ success: false, message: "userId is required in payload" });
      }

      // Execute concurrency-safe service logic
      const application = await JobService.applyToJob(jobId, userId, req.id);
      
      return res.status(200).json({ 
        success: true, 
        data: application 
      });
      
    } catch (err) {
      logger.error('Apply to job route failed', { error: err.message, stack: err.stack, requestId: req.id });
      
      if (err.message === 'Job not found') {
        return res.status(404).json({ success: false, message: 'Job not found' });
      }
      
      return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
  }


  /**
   * GET /jobs/:jobId/pipeline
   * Provides aggregate snapshot of Job parameters and its structured applicant arrays
   */
  static async getPipeline(req, res, next) {
    try {
      const { jobId } = req.params;

      const job = await Job.findById(jobId).lean();
      if (!job) {
        return res.status(404).json({ success: false, message: 'Job profile not found' });
      }

      // Execute targeted concurrent queries relying on our high-speed Compound Indexes
      const [activeApplicants, waitlistApplicants] = await Promise.all([
        Application.find({ jobId, status: 'ACTIVE' }).select('userId status createdAt').lean(),
        Application.find({ jobId, status: 'WAITLISTED' })
                   .select('userId status queuePosition createdAt')
                   .sort({ queuePosition: 1, _id: 1 })
                   .lean()
      ]);

      res.status(200).json({
        success: true,
        data: {
          job: {
            id: job._id,
            title: job.title,
            capacity: job.capacity,
            activeCount: job.activeCount
          },
          counts: {
             activeCount: activeApplicants.length,
             waitlistCount: waitlistApplicants.length
          },
          active: activeApplicants,
          waitlisted: waitlistApplicants
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = JobController;
