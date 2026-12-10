const { ApiError } = require('../utils/http');

const notFound = (req, res, next) => next(new ApiError(404, 'API route not found.'));

// Express recognises error handlers by their four arguments.
function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let { status, message, details } = error;

  if (error.type === 'entity.parse.failed') [status, message] = [400, 'The request body is not valid JSON.'];
  else if (error.type === 'entity.too.large') [status, message] = [413, 'That upload is too large.'];
  else if (error.code === '23505') [status, message] = [409, 'That record already exists.'];
  else if (error.code === '23503') [status, message] = [400, 'The selected category or record does not exist.'];
  else if (error.code === 'ECONNREFUSED' || /^(08|28|3D|57P)/.test(error.code || '')) {
    console.error('Database unavailable:', error.message);
    [status, message] = [503, 'The database is unavailable. Check that PostgreSQL is running.'];
  } else if (!(error instanceof ApiError) && !(status >= 400 && status < 500)) {
    console.error(error);
    [status, message, details] = [500, 'Something went wrong on the server.', undefined];
  }

  res.status(status).json({ success: false, error: { message, details } });
}

module.exports = { notFound, errorHandler };
