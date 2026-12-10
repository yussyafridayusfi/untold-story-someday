export class HttpError extends Error {
  /** `issues` uses the same { path, message } shape as validation errors, so forms can show them per field. */
  constructor(status, message, details, issues) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
    this.issues = issues;
  }
}

// Other users' records are reported as missing, never as forbidden, so ids can't be probed.
export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const unauthorized = (message = 'Please sign in') => new HttpError(401, message);
export const conflict = (message) => new HttpError(409, message);
export const usernameTaken = () =>
  new HttpError(409, 'That username is taken', undefined, [{ path: 'username', message: 'That username is taken' }]);
export const badRequest = (message, details) => new HttpError(400, message, details);
