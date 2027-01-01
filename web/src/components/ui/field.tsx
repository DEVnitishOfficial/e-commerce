import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type FrameProps = {
  label: string;
  /** Help shown under the input, before anything goes wrong. */
  hint?: string;
  error?: string;
  className?: string;
  required?: boolean;
};

type FieldProps = Omit<ComponentProps<"input">, "id"> &
  FrameProps & {
    /** A small control inside the input, at its end. */
    trailing?: ReactNode;
  };

export const control =
  "h-12 w-full rounded-sm border border-line-strong bg-white px-3.5 transition-colors hover:border-ink disabled:bg-mist disabled:text-ink-soft aria-invalid:border-2 aria-invalid:border-madder";

/** The label, hint and error around a control, connected for screen readers. */
export function useFrame({ label, hint, error, className, required }: FrameProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const frame = (children: ReactNode) => (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block type-small font-semibold">
        {label}
        {!required && <span className="font-normal text-ink-soft"> (optional)</span>}
      </label>
      {children}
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
  const connected = {
    id,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": cn(hint && hintId, error && errorId) || undefined,
  };
  return { frame, connected };
}

/** A text input. */
export function Field({ label, hint, error, className, required, trailing, ...props }: FieldProps) {
  const { frame, connected } = useFrame({ label, hint, error, className, required });
  return frame(
    <div className="relative">
      <input {...connected} className={cn(control, trailing && "pr-20")} {...props} />
      {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
    </div>,
  );
}

/** A text with several lines. */
export function TextAreaField({
  label,
  hint,
  error,
  className,
  required,
  ...props
}: Omit<ComponentProps<"textarea">, "id"> & FrameProps) {
  const { frame, connected } = useFrame({ label, hint, error, className, required });
  return frame(
    <textarea {...connected} className={cn(control, "block h-auto resize-y py-3")} {...props} />,
  );
}

/** A choice from a fixed list. The options are its children. */
export function SelectField({
  label,
  hint,
  error,
  className,
  required,
  ...props
}: Omit<ComponentProps<"select">, "id"> & FrameProps) {
  const { frame, connected } = useFrame({ label, hint, error, className, required });
  return frame(<select {...connected} className={cn(control, "cursor-pointer")} {...props} />);
}
