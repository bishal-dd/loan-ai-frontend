"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { IconButton } from "./button";

/**
 * A confirmation or form dialog on the native <dialog>: focus moves in and is trapped, Esc closes,
 * focus returns to the button that opened it.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The browser focuses the first focusable element (the close button); a form's first field is more useful.
      d.querySelector<HTMLElement>("textarea, input:not([type=hidden])")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(480px,calc(100vw-2rem))] rounded-panel border border-line bg-panel p-0 text-ink shadow-modal backdrop:bg-ink/40"
    >
      {open && (
        <div className="flex flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
            <h2 id={titleId} className="text-title font-semibold">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
              <X className="h-4 w-4" />
            </IconButton>
          </div>
          <div className="space-y-3 px-5 py-4 text-body text-ink-2">{children}</div>
          <div className="flex justify-end gap-2 border-t border-line bg-page px-5 py-3">{footer}</div>
        </div>
      )}
    </dialog>
  );
}
