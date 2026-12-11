'use client';

import { X } from 'lucide-react';
import { forwardRef, useImperativeHandle, useRef } from 'react';

export interface DialogHandle {
  open: () => void;
  close: () => void;
}

/** Native <dialog>: focus trapping, Esc to close and inert background for free. */
export const Dialog = forwardRef<DialogHandle, { title: string; children: React.ReactNode; wide?: boolean }>(
  function Dialog({ title, children, wide }, ref) {
    const el = useRef<HTMLDialogElement>(null);
    useImperativeHandle(ref, () => ({
      open: () => el.current?.showModal(),
      close: () => el.current?.close(),
    }));

    return (
      <dialog
        ref={el}
        aria-label={title}
        // A click on the backdrop lands on the <dialog> element itself.
        onClick={(e) => e.target === el.current && el.current?.close()}
        className={`m-auto w-[calc(100%-1.5rem)] ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-xl border border-line bg-card p-0 text-ink shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={() => el.current?.close()}
            className="rounded-md p-1.5 text-steel hover:bg-line-soft hover:text-ink"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-5">{children}</div>
      </dialog>
    );
  },
);
