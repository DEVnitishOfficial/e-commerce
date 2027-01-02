"use client";

import { Button } from "@/components/ui/button";
import { useFailedJoin } from "./use-bag";

/** When the items from before the login could not join the bag. They are still in the browser. */
export function FailedJoin() {
  const { hasFailed, tryAgain, leaveOut } = useFailedJoin();
  return (
    <div role="alert">
      {hasFailed && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 rounded-md bg-marigold-wash py-1.5 pr-2 pl-4">
          <p className="min-w-60 flex-1 py-2 type-small font-medium">
            We could not add the items you chose before you logged in. They are safe.
          </p>
          <div className="-ml-3 flex">
            <Button variant="quiet" className="px-3 enabled:hover:bg-white/60" onClick={tryAgain}>
              Try again
            </Button>
            <Button variant="quiet" className="px-3 enabled:hover:bg-white/60" onClick={leaveOut}>
              Leave them out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
