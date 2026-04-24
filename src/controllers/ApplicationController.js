const Application = require('../models/Application');
const StateService = require('../services/StateService');

class ApplicationController {
  
  /**
   * GET /applications/:applicationId/status
   */
  static async getStatus(req, res, next) {
    try {
      const { applicationId } = req.params;

      const app = await Application.findById(applicationId).lean();
      if (!app) {
        return res.status(404).json({ success: false, message: 'Application not found' });
      }

      // Hide sensitive backend-only identifiers, return clean structure
      const payload = {
        success: true,
        data: {
          status: app.status,
          queuePosition: app.status === 'WAITLISTED' ? app.queuePosition : null,
          lastUpdatedAt: app.updatedAt
        }
      };

      res.status(200).json(payload);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /applications/:applicationId/history
   */
  static async getHistory(req, res, next) {
    try {
      const { applicationId } = req.params;

      // Leverage StateService audit function
      const historyLog = await StateService.getApplicationHistory(applicationId);

      const mappedHistory = historyLog.map(event => ({
        fromState: event.fromState,
        toState: event.toState,
        timestamp: event.createdAt,
        reason: event.reason
      }));

      res.status(200).json({ success: true, data: mappedHistory });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = ApplicationController;
