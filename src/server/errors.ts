/**
 * Typed errors thrown by services. Route handlers turn them into HTTP
 * responses (see withAdmin); anything else is a 500.
 */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 413,
    readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The signed-in admin's role does not allow this action. */
export class ForbiddenError extends ServiceError {
  constructor(message = "You do not have permission to do that.") {
    super(message, 403);
  }
}

export class NotFoundError extends ServiceError {
  constructor(message = "Not found.") {
    super(message, 404);
  }
}

/** The action conflicts with the current state (duplicate, last Owner, ...). */
export class ConflictError extends ServiceError {
  constructor(message: string) {
    super(message, 409);
  }
}

export class ValidationError extends ServiceError {
  constructor(fieldErrors: Record<string, string>, message = "Please fix the highlighted fields.") {
    super(message, 400, fieldErrors);
  }
}
