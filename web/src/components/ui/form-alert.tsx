import type { ReactNode } from "react";

/** A problem with the whole form. A problem with one input belongs under that input. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert">
      {children && (
        <p className="rounded-sm border-l-4 border-madder bg-madder-wash px-4 py-3 type-small font-medium text-madder">
          {children}
        </p>
      )}
    </div>
  );
}
