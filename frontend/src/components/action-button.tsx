'use client';

import { useRef, useTransition } from 'react';
import type { ActionState } from '@/lib/action';
import { Dialog, type DialogHandle } from './dialog';
import { useToast } from './toaster';
import { buttonClass } from './ui';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * One-click action (e.g. "Terminer"). With `confirm`, asks first: used for
 * anything that deletes data.
 */
export function ActionButton({
  action,
  children,
  variant = 'secondary',
  size = 'sm',
  confirm,
  confirmLabel = 'Supprimer',
  label,
}: {
  action: () => Promise<ActionState>;
  children: React.ReactNode;
  variant?: Variant;
  size?: 'sm' | 'md';
  confirm?: { title: string; body: React.ReactNode };
  confirmLabel?: string;
  label?: string;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const dialog = useRef<DialogHandle>(null);
  const error = useRef<HTMLParagraphElement>(null);

  const run = () =>
    start(async () => {
      const result = await action();
      if (result?.ok) {
        dialog.current?.close();
        if (result.message) toast(result.message);
      } else if (result?.message) {
        if (confirm && error.current) {
          error.current.textContent = result.message;
          error.current.hidden = false;
        } else {
          toast(result.message, 'error');
        }
      }
    });

  return (
    <>
      <button
        type="button"
        className={buttonClass(variant, size)}
        disabled={pending}
        aria-label={label}
        onClick={() => (confirm ? dialog.current?.open() : run())}
      >
        {children}
      </button>
      {confirm && (
        <Dialog ref={dialog} title={confirm.title}>
          <div className="space-y-4">
            <div className="text-[15px] text-steel">{confirm.body}</div>
            <p ref={error} role="alert" hidden className="rounded-md bg-over-wash px-3 py-2 text-over" />
            <div className="flex justify-end gap-2">
              <button type="button" className={buttonClass('ghost')} onClick={() => dialog.current?.close()}>
                Annuler
              </button>
              <button type="button" className={buttonClass('danger')} disabled={pending} onClick={run}>
                {pending ? '…' : confirmLabel}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
