// Express 4 ignores rejected promises. This passes them to the error handler instead.
const asyncHandler = (handler) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (error) {
    next(error);
  }
};

export default asyncHandler;
