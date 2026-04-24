const express = require('express');
const JobController = require('../controllers/JobController');

const router = express.Router();

/**
 * @route POST /jobs
 * @desc Create a new job listing with a static capacity
 * @payload { title: String, capacity: Number }
 */
router.post('/', JobController.createJob);

/**
 * @route POST /jobs/:jobId/apply
 * @desc Atomically apply to a job, receiving ACTIVE or WAITLISTED slot.
 * @payload { userId: ObjectId(String) }
 */
router.post('/:jobId/apply', JobController.apply);

/**
 * @route GET /jobs/:jobId/pipeline
 * @desc Detailed analytical overview compiling capacity blocks and Waitlist queue arrays.
 */
router.get('/:jobId/pipeline', JobController.getPipeline);

module.exports = router;
