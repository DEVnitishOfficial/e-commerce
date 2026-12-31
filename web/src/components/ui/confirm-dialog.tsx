"use client";

import { AlertDialog } from "radix-ui";
import { createContext, useContext, useState, type ReactNode } from "react";
import { errorMessage } from "@/lib/api/client";
import { Button } from "./button";

/** True takes open questions off the screen for a moment. They come back with everything in them. */
export const DialogsHidden = createContext(false);

type ConfirmDialogProps = {
  trigger: ReactNode;
  /** A question, such as "Delete this address?" */
  title: string;
  /** What happens then. */
  children: ReactNode;
  /** Questions to answer before confirming. */
  fields?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** "primary" for an answer that finishes something well. */
  variant?: "danger" | "primary";
  /** The dialog closes when it has worked, and shows the error when it has not. */
  onConfirm: () => Promise<unknown>;
  /** For a page that has to know whether the question is on the screen. */
  onOpenChange?: (open: boolean) => void;
};

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
  trigger,
  title,
  children,
  fields,
  confirmLabel,
  cancelLabel = "Cancel",
  variant = "danger",
  onConfirm,
  onOpenChange,
}: ConfirmDialogProps) {
  const isHidden = useContext(DialogsHidden);
  const [open, setOpenState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    setBusy(true);
    setProblem("");
    try {
      await onConfirm();
      setOpen(false);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog.Root
      open={open && !isHidden}
      onOpenChange={(next) => {
        if (busy) return;
        setProblem("");
        setOpen(next);
      }}
    >
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-1/2 animate-fade-in rounded-md bg-white p-6 shadow-float">
          <AlertDialog.Title className="type-h3">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-ink-soft">
            {children}
          </AlertDialog.Description>
          {fields && <div className="mt-5">{fields}</div>}
          <p role="alert" className="type-small font-medium text-madder not-empty:mt-3">
            {problem}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={busy}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button variant={variant} loading={busy} onClick={() => void confirm()}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
