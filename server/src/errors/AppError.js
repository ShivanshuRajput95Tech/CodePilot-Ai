// Typed application errors with HTTP status codes for consistent API responses.
export class AppError extends Error {
  constructor(status, message, code = 'APP_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message, details) {
    super(400, message, 'BAD_REQUEST', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in to continue.') {
    super(401, message, 'UNAUTHORIZED');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') {
    super(404, message, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource already exists.') {
    super(409, message, 'CONFLICT');
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = 'Submitted content is too large.') {
    super(413, message, 'PAYLOAD_TOO_LARGE');
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'A required service is not configured.') {
    super(503, message, 'SERVICE_UNAVAILABLE');
  }
}

// Convert Zod validation errors into a readable 422 response.
export function fromZodError(error) {
  const details = error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message
  }));
  return new AppError(422, 'Invalid request payload.', 'VALIDATION_ERROR', details);
}
