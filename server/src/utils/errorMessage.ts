// JavaScript can throw anything, not only errors.
const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default errorMessage;
