const crypto = require('crypto');
const logger = require('../utils/logger');

const requestLogger = (req, res, next) => {
  // Attach unique trace ID to request
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  
  // Log incoming request
  logger.info('Incoming Request', { 
    method: req.method, 
    path: req.originalUrl, 
    requestId: req.id 
  });
  
  next();
};

module.exports = requestLogger;
