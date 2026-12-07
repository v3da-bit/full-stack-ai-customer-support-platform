/**
 * @module utils/errors
 * @description Custom error hierarchy for the application.
 *
 * WHY CUSTOM ERRORS?
 * - throw new NotFoundError("User not found") is readable and intent-clear
 * - The error handler maps these to the correct HTTP status codes
 * - errorCode is a machine-readable string for frontend error handling
 *
 * USAGE:
 *   throw new NotFoundError("Document not found");
 *   throw new AuthenticationError("Invalid credentials");
 *   throw new AppError("Custom error", 418, "IM_A_TEAPOT");
 */

// ─────────────────────────────────────────────────────────────────────────────
// Base Error
// ─────────────────────────────────────────────────────────────────────────────

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 500,
    errorCode = "INTERNAL_SERVER_ERROR",
    isOperational = true,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;

    // Capture stack trace (V8 engine)
    Error.captureStackTrace(this, this.constructor);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// HTTP Error Subclasses
// ─────────────────────────────────────────────────────────────────────────────

export class ValidationError extends AppError {
  public readonly details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message, 400, "VALIDATION_ERROR");
    this.details = details;
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(`${resource} not found`, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(message: string) {
    super(message, 422, "UNPROCESSABLE_ENTITY");
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests") {
    super(message, 429, "RATE_LIMIT_EXCEEDED");
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Service temporarily unavailable") {
    super(message, 503, "SERVICE_UNAVAILABLE");
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Domain-specific Errors
// ─────────────────────────────────────────────────────────────────────────────

export class InvalidCredentialsError extends AuthenticationError {
  constructor() {
    super("Invalid email or password");
    this.name = "InvalidCredentialsError";
  }
}

export class EmailNotVerifiedError extends AuthenticationError {
  constructor() {
    super("Please verify your email address before logging in");
    this.name = "EmailNotVerifiedError";
  }
}

export class AccountSuspendedError extends AuthenticationError {
  constructor() {
    super("Your account has been suspended. Please contact support.");
    this.name = "AccountSuspendedError";
  }
}

export class TokenExpiredError extends AuthenticationError {
  constructor() {
    super("Token has expired");
    this.name = "TokenExpiredError";
  }
}

export class DocumentProcessingError extends AppError {
  constructor(message: string) {
    super(message, 500, "DOCUMENT_PROCESSING_ERROR");
    this.name = "DocumentProcessingError";
  }
}

export class EmbeddingError extends AppError {
  constructor(message: string) {
    super(message, 500, "EMBEDDING_ERROR");
    this.name = "EmbeddingError";
  }
}
