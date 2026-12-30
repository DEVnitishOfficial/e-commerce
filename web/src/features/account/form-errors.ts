import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ApiError } from "@/lib/api/client";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Puts the API's messages next to the inputs they are about, and any other message above the form. */
export function showApiError<Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
  error: unknown,
) {
  if (!(error instanceof ApiError)) {
    form.setError("root", { message: "Something went wrong. Please try again." });
    return;
  }
  const known = error.fields.filter(({ field }) => field in form.getValues());
  for (const [index, { field, message }] of known.entries()) {
    form.setError(field as Path<Input>, { message: sentence(message) }, { shouldFocus: !index });
  }
  if (!known.length) form.setError("root", { message: sentence(error.message) });
}
