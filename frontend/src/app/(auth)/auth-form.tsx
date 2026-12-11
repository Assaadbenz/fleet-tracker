'use client';

import { AlertCircle } from 'lucide-react';
import { startTransition, useActionState } from 'react';
import type { ActionState } from '@/lib/action';
import { buttonClass } from '@/components/ui';

export function AuthForm({
  action,
  submitLabel,
  children,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, null);
  return (
    <form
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
      <button type="submit" className={`${buttonClass('primary')} w-full`} disabled={pending}>
        {pending ? 'Un instant…' : submitLabel}
      </button>
    </form>
  );
}
