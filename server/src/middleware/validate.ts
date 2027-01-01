import type { Request, RequestHandler } from "express";
import type { z } from "zod";
import AppError, { type FieldError } from "../utils/AppError.ts";

type Part = "params" | "body" | "query";
type Schemas = Partial<Record<Part, z.ZodType>>;
/** What the handler gets. Without a schema, nothing is known about that part. */
type Checked<S extends Schemas, P extends Part, Unchecked> = S[P] extends z.ZodType
  ? z.output<S[P]>
  : Unchecked;

/**
 * validate({ body, params, query }, handler) checks each part with a zod schema and keeps only the parsed values.
 * It takes the handler too, so TypeScript can check that the handler uses exactly what was checked.
 */
const validate =
  <const S extends Schemas, Params>(
    schemas: S,
    handler: RequestHandler<
      Checked<S, "params", Params>,
      unknown,
      Checked<S, "body", unknown>,
      Checked<S, "query", Request["query"]>
    >
  ): RequestHandler<Params, unknown, unknown> =>
  (req, res, next) => {
    const errors: FieldError[] = [];
    const parsed: Partial<Record<Part, unknown>> = {};

    for (const part of ["params", "body", "query"] as const) {
      const result = schemas[part]?.safeParse(req[part]);
      if (!result) continue;
      if (result.success) {
        parsed[part] = result.data;
      } else {
        errors.push(
          ...result.error.issues.map(({ path, message }) => ({ field: path.join(".") || part, message }))
        );
      }
    }

    if (errors.length) return next(new AppError(400, "Validation failed", errors));
    return handler(Object.assign(req, parsed) as unknown as Parameters<typeof handler>[0], res, next);
  };

export default validate;
