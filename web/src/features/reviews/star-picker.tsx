"use client";

import { Star } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useId, useState, type Ref } from "react";
import type { Stars } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { starChoices, starWords } from "./review";

const choices = starChoices.toReversed();

type StarPickerProps = {
  value: number | undefined;
  onChange: (stars: Stars) => void;
  error?: string;
  /** The first star, for moving the focus to it. */
  ref?: Ref<HTMLButtonElement>;
};

/** One to five stars. Works like any other choice with the arrow keys. */
export function StarPicker({ value = 0, onChange, error, ref }: StarPickerProps) {
  const id = useId();
  const [pointed, setPointed] = useState(0);
  const shown = choices.find((stars) => stars === (pointed || value));

  return (
    <div>
      <p id={id} className="type-small font-semibold">
        Your rating
      </p>
      <div className="-ml-2 flex flex-wrap items-center">
        <RadioGroup.Root
          aria-labelledby={id}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={error ? true : undefined}
          required
          value={String(value || "")}
          onValueChange={(next) => {
            const stars = choices.find((choice) => String(choice) === next);
            if (stars) onChange(stars);
          }}
          onPointerLeave={() => setPointed(0)}
          className="flex"
        >
          {choices.map((stars) => (
            <RadioGroup.Item
              key={stars}
              ref={stars === 1 ? ref : undefined}
              value={String(stars)}
              aria-label={`${stars} ${stars === 1 ? "star" : "stars"}, ${starWords[stars]}`}
              // A touch would leave the preview behind, because a finger never moves away.
              onPointerEnter={({ pointerType }) => pointerType === "mouse" && setPointed(stars)}
              className="grid size-11 place-items-center rounded-sm"
            >
              <Star
                aria-hidden
                strokeWidth={1.5}
                className={cn(
                  "size-7 transition-colors",
                  stars <= (pointed || value) ? "fill-marigold text-ink" : "text-line-strong",
                )}
              />
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <span aria-hidden className="pl-2 font-medium">
          {shown && starWords[shown]}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 type-small font-medium text-madder">
          {error}
        </p>
      )}
    </div>
  );
}
