import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

type FieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string;
  /** Help shown under the input, before anything goes wrong. */
  hint?: string;
  error?: string;
};

/** A text input with its label, hint and error already connected for screen readers. */
export function Field({ label, hint, error, className, required, ...props }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block type-small font-semibold">
        {label}
        {!required && <span className="font-normal text-ink-soft"> (optional)</span>}
      </label>
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={cn(hint && hintId, error && errorId) || undefined}
        className="h-12 w-full rounded-sm border border-line-strong bg-white px-3.5 transition-colors hover:border-ink disabled:bg-mist disabled:text-ink-soft aria-invalid:border-2 aria-invalid:border-madder"
        {...props}
      />
      {hint && (
        <p id={hintId} className="mt-1.5 type-caption text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 type-small font-medium text-madder">
          {error}
        </p>
      )}
    </div>
  );
}
