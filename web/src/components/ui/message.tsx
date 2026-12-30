import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type MessageProps = {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Use "h1" when the message is the whole page. */ heading?: "h1" | "h2";
};

/** Fills the space when there is nothing to show: an empty list, a missing page or an error. */
export function Message({
  title,
  children,
  action,
  className,
  heading: Heading = "h2",
}: MessageProps) {
  return (
    <div className={cn("rounded-md bg-mist px-6 py-12 text-center", className)}>
      <Heading className="type-h3">{title}</Heading>
      {children && <p className="mx-auto mt-2 max-w-prose text-ink-soft">{children}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
