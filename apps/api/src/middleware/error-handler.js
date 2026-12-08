import { ZodError } from 'zod';
import { HttpError } from '../lib/http-error.js';

// DrizzleQueryError puts the bound params (emails, password hashes, journal text) in its message.
// Log the SQL and the driver's error instead, never the params.
function loggableError(err) {
  if (!err || !('params' in err) || !('query' in err)) return err;
  const cause = err.cause;
  return {
    name: err.name,
    query: err.query,
    cause: cause && { message: cause.message, code: cause.code, constraint: cause.constraint },
    // The stack starts with the message (which spans lines), so keep only the "at ..." frames.
    stack: err.stack
      ?.split('\n')
      .filter((line) => line.trimStart().startsWith('at '))
      .join('\n'),
  };
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Express recognises error middleware by its four parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Please check the highlighted fields',
      issues: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details && { details: err.details }),
      ...(err.issues && { issues: err.issues }),
    });
  }

  // body-parser errors (malformed JSON, payload too large) carry a safe status and message.
  if (err?.expose && err.status >= 400 && err.status < 500) {
    const error = err.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : err.message;
    return res.status(err.status).json({ error });
  }

  console.error(loggableError(err));
  res.status(500).json({ error: 'Something went wrong on our side' });
}
