import AppError from "../utils/AppError.ts";

// validate({ body, params, query }) checks each part with a zod schema and keeps only the parsed values.
const validate = (schemas) => (req, res, next) => {
  const errors = [];
  const parsed = {};

  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part]);
    if (result.success) {
      parsed[part] = result.data;
    } else {
      errors.push(
        ...result.error.issues.map(({ path, message }) => ({ field: path.join(".") || part, message }))
      );
    }
  }

  if (errors.length) return next(new AppError(400, "Validation failed", errors));
  Object.assign(req, parsed);
  return next();
};

export default validate;
