import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Buttons

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-signal text-ink hover:bg-[#e3ab00] active:bg-signal-deep border border-signal-deep/40',
  secondary: 'bg-card text-ink border border-line hover:border-steel',
  ghost: 'text-steel hover:text-ink hover:bg-line-soft',
  danger: 'bg-over text-white hover:bg-[#ad2a25] border border-over',
};

export function buttonClass(variant: Variant = 'secondary', size: 'sm' | 'md' = 'md') {
  return [
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors',
    'disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
    size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4 text-[15px]',
    VARIANTS[variant],
  ].join(' ');
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return <button type="button" className={`${buttonClass(variant, size)} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return <Link className={`${buttonClass(variant, size)} ${className}`} {...props} />;
}

// ---------------------------------------------------------------------------
// Form fields

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13px] text-steel">{hint}</span>}
    </label>
  );
}

const INPUT =
  'block w-full h-10 rounded-md border border-line bg-white px-3 text-[15px] text-ink placeholder:text-mute ' +
  'focus:border-ink focus:outline-none focus:ring-2 focus:ring-signal/60 disabled:bg-line-soft';

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input className={`${INPUT} ${className}`} {...props} />;
}

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select className={`${INPUT} pr-8 ${className}`} {...props} />;
}

export function Textarea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea className={`${INPUT} h-auto min-h-20 py-2 ${className}`} {...props} />;
}

// ---------------------------------------------------------------------------
// Layout

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight sm:text-[38px]">{title}</h1>
        {intro && <p className="mt-1 max-w-[62ch] text-steel">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  actions,
  children,
  className = '',
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-line bg-card ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3 sm:px-5">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[46ch] text-steel">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
