/**
 * Parse req.params / req.query / req.body with Zod schemas and expose the results on req.valid.
 * (Express 5 makes req.query read-only, so parsed values live on req.valid instead of replacing it.)
 * A ZodError is thrown on failure and turned into a 400 by the error handler.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid ??= {};
    for (const key of ['params', 'query', 'body']) {
      if (schemas[key]) req.valid[key] = schemas[key].parse(req[key] ?? {});
    }
    next();
  };
}
