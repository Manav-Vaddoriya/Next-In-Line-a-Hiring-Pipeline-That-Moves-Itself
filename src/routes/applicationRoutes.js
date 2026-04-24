const express = require('express');
const ApplicationController = require('../controllers/ApplicationController');

const router = express.Router();

/**
 * @route GET /applications/:applicationId/status
 * @desc Fetches immediate applicant snapshot and queue status natively
 */
router.get('/:applicationId/status', ApplicationController.getStatus);

/**
 * @route GET /applications/:applicationId/history
 * @desc Explores the detailed Event Sourced trajectory timeline
 */
router.get('/:applicationId/history', ApplicationController.getHistory);

module.exports = router;
