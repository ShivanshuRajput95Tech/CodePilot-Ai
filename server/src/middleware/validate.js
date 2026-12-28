import { fromZodError } from '../errors/AppError.js';

// Express middleware that validates req.body against a Zod schema and replaces it with parsed data.
export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(fromZodError(result.error));
    req.body = result.data;
    next();
  };
}

// Express middleware that validates req.query against a Zod schema.
export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(fromZodError(result.error));
    req.validatedQuery = result.data;
    next();
  };
}
