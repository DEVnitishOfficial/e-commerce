/** What is wrong with one field of a request. */
type FieldError = { field: string; message: string };

// An error whose message is safe to show to the client.
class AppError extends Error {
  status: number;
  details: FieldError[] | undefined;

  constructor(status: number, message: string, details?: FieldError[]) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

export type { FieldError };
export default AppError;
