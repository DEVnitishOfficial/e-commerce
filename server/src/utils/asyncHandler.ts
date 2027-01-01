import type { NextFunction, Request, RequestHandler, Response } from "express";

// Express 4 ignores rejected promises. This passes them to the error handler instead.
const asyncHandler =
  <Params, ResBody, Body, Query>(
    handler: (
      req: Request<Params, ResBody, Body, Query>,
      res: Response<ResBody>,
      next: NextFunction
    ) => Promise<unknown>
  ): RequestHandler<Params, ResBody, Body, Query> =>
  async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      next(error);
    }
  };

export default asyncHandler;
