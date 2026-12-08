import { ORDER_STATUS, PAYMENT_STATUS } from '../lib/format';

export function Logo({ className = 'h-9' }) {
  // Official logo – rendered as-is (never stretched: width follows height).
  return <img src="/logo.png" alt="ICE BOY – EST. 2024" className={`${className} w-auto select-none object-contain`} draggable="false" />;
}

// Static by design – busy buttons are simply disabled; no spinning indicators.
export const Spinner = () => null;

export function PageLoader() {
  return <div className="min-h-[50vh]" role="status" aria-label="Loading" />;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-24 text-center">
      <p className="text-sm text-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-outline btn-sm">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, children }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <h3 className="font-display text-lg uppercase tracking-luxe">{title}</h3>
      {text && <p className="text-sm text-muted">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="mt-1.5 block text-xs text-red-600">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function StatusBadge({ status, type = 'order' }) {
  const map = type === 'payment' ? PAYMENT_STATUS : ORDER_STATUS;
  const s = map[status] || { label: status, cls: 'bg-frost text-muted' };
  return <span className={`chip ${s.cls}`}>{s.label}</span>;
}

export function SectionHeading({ title, action, className = '' }) {
  return (
    <div className={`mb-10 flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <h2 className="h-section">{title}</h2>
      {action}
    </div>
  );
}

export function QuantityStepper({ value, onChange, max = 99, size = 'md' }) {
  const btn = size === 'sm' ? 'h-8 w-8' : 'h-12 w-12';
  return (
    <div className="inline-flex items-center rounded-full border border-line">
      <button type="button" className={`${btn} text-lg text-ink disabled:opacity-25`} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity">
        −
      </button>
      <span className={`${size === 'sm' ? 'w-6 text-xs' : 'w-8 text-sm'} text-center tabular-nums`} aria-live="polite">
        {value}
      </span>
      <button type="button" className={`${btn} text-lg text-ink disabled:opacity-25`} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        +
      </button>
    </div>
  );
}

export function ColorDots({ colors = [], max = 5 }) {
  return (
    <div className="flex items-center gap-1.5">
      {colors.slice(0, max).map((c) => (
        <span key={c.name} title={c.name} className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15" style={{ background: c.hex }} />
      ))}
      {colors.length > max && <span className="text-[11px] text-muted">+{colors.length - max}</span>}
    </div>
  );
}
