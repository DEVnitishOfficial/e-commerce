import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { TimelineStep } from "./progress";

const markers: Record<TimelineStep["state"], string> = {
  done: "bg-indigo text-white",
  cancelled: "bg-madder text-white",
  ahead: "border-2 border-line-strong bg-white",
};

/** The way of a parcel, sewn together with the shop's stitch. The marigold thread ends where the parcel is. */
export function Timeline({ steps }: { steps: TimelineStep[] }) {
  const current = steps.findLastIndex(({ state }) => state !== "ahead");
  return (
    <ol>
      {steps.map(({ title, at, state }, index) => (
        <li
          key={title}
          aria-current={index === current ? "step" : undefined}
          className="flex gap-4 not-last:min-h-17"
        >
          <div aria-hidden className="flex flex-col items-center gap-1">
            <span className={cn("grid size-6 place-items-center rounded-sm", markers[state])}>
              {state === "done" && <Check className="size-4" />}
              {state === "cancelled" && <X className="size-4" />}
            </span>
            {index < steps.length - 1 && (
              <span
                className={cn(
                  "mb-1 stitch-down flex-1",
                  index < current ? "text-marigold" : "text-line-strong",
                )}
              />
            )}
          </div>
          <div className="pb-4">
            <p className={state === "ahead" ? "text-ink-soft" : "font-semibold"}>{title}</p>
            <p className="type-small text-ink-soft">
              {at ? <time dateTime={at}>{formatDateTime(at)}</time> : null}
              {state === "ahead" && <span className="sr-only">Not yet</span>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
