/**
 * Application error hierarchy used by the global error handler.
 */
export class AppError extends Error {
  public readonly isOperational = true;

  constructor(
    public readonly message: string,
    public readonly statusCode = 400,
    public readonly code = "APP_ERROR",
    public readonly errors: unknown = null,
  ) {
    super(message);
    this.name = "AppError";
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationAppError extends AppError {
  constructor(message = "Validation failed", errors: unknown = null) {
    super(message, 422, "VALIDATION_ERROR", errors);
    this.name = "ValidationAppError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, 401, "UNAUTHORIZED");
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, 403, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict", code = "CONFLICT") {
    super(message, 409, code);
    this.name = "ConflictError";
  }
}

export class JwtError extends AppError {
  constructor(message = "Invalid token") {
    super(message, 401, "JWT_ERROR");
    this.name = "JwtError";
  }
}

export class CloudinaryError extends AppError {
  constructor(message = "Cloudinary operation failed", errors: unknown = null) {
    super(message, 502, "CLOUDINARY_ERROR", errors);
    this.name = "CloudinaryError";
  }
}

export class SmtpError extends AppError {
  constructor(message = "Email delivery failed", errors: unknown = null) {
    super(message, 502, "SMTP_ERROR", errors);
    this.name = "SmtpError";
  }
}
