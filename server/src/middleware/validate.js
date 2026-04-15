import { ZodError } from 'zod';

/**
 * Middleware de validation Zod.
 * Usage : validate(schema) où schema = z.object({ body, params, query })
 */
export function validate(schema) {
  return (req, res, next) => {
    try {
      const parsed = schema.parse({
        body: req.body,
        params: req.params,
        query: req.query,
      });
      // Remplacer par les valeurs parsées (coercion, defaults...)
      if (parsed.body) req.body = parsed.body;
      if (parsed.params) req.params = parsed.params;
      if (parsed.query) req.query = parsed.query;
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          error: 'ValidationError',
          message: 'Données invalides',
          issues: err.errors.map((e) => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      return next(err);
    }
  };
}
