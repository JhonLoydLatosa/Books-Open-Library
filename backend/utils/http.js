class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const ok = (res, data, message, status = 200) => res.status(status).json({ success: true, data, message });

module.exports = { ApiError, ok };
