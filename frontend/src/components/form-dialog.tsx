'use client';

import { AlertCircle } from 'lucide-react';
import { startTransition, useActionState, useRef } from 'react';
import type { ActionState } from '@/lib/action';
import { Dialog, type DialogHandle } from './dialog';
import { useToast } from './toaster';
import { buttonClass } from './ui';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * A button that opens a form in a dialog and submits it to a Server Action.
 * The dialog closes and a confirmation appears on success; on error the
 * message is shown and what was typed is kept.
 */
export function FormDialog({
  title,
  trigger,
  triggerVariant = 'secondary',
  triggerSize = 'md',
  triggerLabel,
  submitLabel,
  action,
  children,
  wide,
}: {
  title: string;
  trigger: React.ReactNode;
  triggerVariant?: Variant;
  triggerSize?: 'sm' | 'md';
  triggerLabel?: string;
  submitLabel: string;
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const dialog = useRef<DialogHandle>(null);
  const form = useRef<HTMLFormElement>(null);
  const toast = useToast();

  const [state, submit, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result?.ok) {
      dialog.current?.close();
      form.current?.reset();
      if (result.message) toast(result.message);
    }
    return result;
  }, null);

  return (
    <>
      <button
        type="button"
        className={buttonClass(triggerVariant, triggerSize)}
        onClick={() => dialog.current?.open()}
        aria-label={triggerLabel}
      >
        {trigger}
      </button>
      <Dialog ref={dialog} title={title} wide={wide}>
        <form
          ref={form}
          // Submit manually so React does not clear the form when saving fails.
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => submit(fd));
          }}
          className="space-y-4"
        >
          {children}
          {state && !state.ok && state.message && (
            <p role="alert" className="flex items-start gap-2 rounded-md bg-over-wash px-3 py-2 text-[15px] text-over">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {state.message}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className={buttonClass('ghost')} onClick={() => dialog.current?.close()}>
              Annuler
            </button>
            <button type="submit" className={buttonClass('primary')} disabled={pending}>
              {pending ? 'Enregistrement…' : submitLabel}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
