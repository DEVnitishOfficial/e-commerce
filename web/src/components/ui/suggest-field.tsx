"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { cn } from "@/lib/cn";
import { control, useFrame, type FrameProps } from "./field";

type SuggestFieldProps = FrameProps & {
  /** The usual answers. Any other text can be typed too. */
  suggestions: readonly string[];
  /** Names the list for screen readers, such as "Usual couriers". */
  listLabel: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  ref?: Ref<HTMLInputElement>;
};

/** A text input that offers the usual answers in a list of our own, so it looks the same in every browser. */
export function SuggestField({
  suggestions,
  listLabel,
  value,
  onChange,
  onBlur,
  ...props
}: SuggestFieldProps) {
  const { label, hint, error, className, required, ...inputProps } = props;
  const { frame, connected } = useFrame({ label, hint, error, className, required });
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const [isOpen, setOpen] = useState(false);
  // Opening shows everything, also when something is already chosen. Typing then narrows it down.
  const [isTyping, setTyping] = useState(false);
  const [active, setActive] = useState(-1);

  const typed = value.trim().toLowerCase();
  const found = isTyping
    ? suggestions.filter((text) => text.toLowerCase().includes(typed))
    : suggestions;
  const isComplete = isTyping && found.length === 1 && found[0]?.toLowerCase() === typed;
  const isShown = isOpen && found.length > 0 && !isComplete;

  // The list can open below the edge of the screen.
  useEffect(() => {
    if (isShown) list.current?.scrollIntoView({ block: "nearest" });
  }, [isShown]);
  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const open = () => {
    setTyping(false);
    setActive(-1);
    setOpen(true);
  };
  const choose = (text: string) => {
    onChange(text);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      if (!isShown) return open();
      const step = key === "ArrowDown" ? 1 : -1;
      // From nothing, "up" goes to the last one.
      setActive(
        active < 0 && step < 0 ? found.length - 1 : (active + step + found.length) % found.length,
      );
    } else if (key === "Enter" && isShown && found[active] !== undefined) {
      // Chooses, and does not send the form yet.
      event.preventDefault();
      choose(found[active]);
    } else if (key === "Escape" && isShown) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return frame(
    <div className="relative">
      <input
        {...connected}
        {...inputProps}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isShown}
        aria-controls={isShown ? listId : undefined}
        aria-activedescendant={isShown && active >= 0 ? `${listId}-${active}` : undefined}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setTyping(true);
          setActive(-1);
          setOpen(true);
        }}
        onClick={() => !isShown && open()}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setOpen(false);
          onBlur?.();
        }}
        className={cn(control, "pr-11")}
      />
      {/* Only a sign. Pressing it reaches the input below it. */}
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-3.5 right-3.5 size-5 text-ink-soft transition-transform",
          isShown && "rotate-180",
        )}
      />
      {isShown && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={listLabel}
          // The cursor stays in the input, also while the list is scrolled with the mouse.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-72 animate-fade-in scroll-my-3 overflow-y-auto rounded-md border border-line bg-white p-1.5 shadow-float"
        >
          {found.map((text, index) => (
            <li
              key={text}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={text === value}
              onClick={() => choose(text)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 hover:bg-mist",
                index === active && "bg-indigo-wash hover:bg-indigo-wash",
                text === value && "font-semibold",
              )}
            >
              {text}
              {text === value && <Check aria-hidden className="size-4.5 text-indigo" />}
            </li>
          ))}
        </ul>
      )}
    </div>,
  );
}
