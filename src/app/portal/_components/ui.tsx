"use client";

import { forwardRef, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Clock, Eye, EyeOff, Info, Loader2, ShieldAlert, ShieldCheck, ShieldOff } from "lucide-react";
import type { LicenceState } from "../_lib/api";
import { licenceChip, type ChipTone } from "../_lib/format";

/*
 * The portal's primitives. Brand (brand-kit/README.md): emerald acts (buttons, icons, money), blue
 * informs (links, info, chips). Colours come from the site's CSS variables, each with its value as a
 * fallback. Every control is at least 44 px tall (WCAG 2.2 target size) and keeps the site's focus ring.
 */

const INPUT_CORE =
  "block min-h-11 w-full rounded-[var(--radius-sm,8px)] border bg-white px-3 py-2.5 text-[16px] text-[var(--ink,#17202a)] " +
  "placeholder:text-slate-400 outline-none transition-colors focus:border-[var(--blue,#1a63f4)] focus:ring-2 focus:ring-[var(--blue,#1a63f4)]/25";
const INPUT = `mt-1.5 ${INPUT_CORE}`;
const INPUT_OK = "border-[var(--line-strong,#c3cedd)]";
const INPUT_BAD = "border-[var(--red-ink,#b42318)]";

export const LINK =
  "font-semibold text-[var(--blue,#1a63f4)] underline-offset-4 hover:underline hover:text-[var(--blue-ink,#0e43d8)]";

// ── Buttons ──────────────────────────────────────────────────────────────────

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet";
  busy?: boolean;
  full?: boolean;
};

const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm,8px)] px-4 text-[15px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
export const BUTTON_STYLES = {
  primary: `${BUTTON_BASE} bg-[var(--emerald,#047857)] text-white hover:bg-[var(--emerald-ink,#065f46)]`,
  secondary: `${BUTTON_BASE} border border-[var(--line-strong,#c3cedd)] bg-white text-[var(--ink,#17202a)] hover:bg-[var(--wash,#f4f6f8)]`,
  quiet: `${BUTTON_BASE} text-[var(--blue,#1a63f4)] hover:bg-[var(--blue-tint,#e8f0ff)]`
} as const;

/**
 * A form's buttons: stacked full width on a phone (primary on top, easy to reach with a thumb),
 * side by side from tablet up. Buttons and button-styled links inside take the full row on a phone.
 */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap [&>*]:w-full sm:[&>*]:w-auto">{children}</div>;
}

export function Button({ variant = "primary", busy = false, full = false, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${BUTTON_STYLES[variant]} ${full ? "w-full" : ""} ${className}`}
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}
      {children}
    </button>
  );
}

// ── Fields ───────────────────────────────────────────────────────────────────

type FieldFrame = { label: string; hint?: ReactNode; error?: string; optional?: boolean };

function describedBy(hintId: string, errorId: string, hint?: ReactNode, error?: string): string | undefined {
  return [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
}

function FieldText({ id, hint, error, hintId, errorId }: { id: string; hint?: ReactNode; error?: string; hintId: string; errorId: string }) {
  return (
    <>
      {hint && (
        <p id={hintId} className="mt-1.5 text-[14px] text-[var(--muted,#475569)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-[14px] font-semibold text-[var(--red-ink,#b42318)]" data-field={id}>
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </>
  );
}

function Label({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="block text-[15px] font-semibold text-[var(--ink,#17202a)]">
      {label}
      {optional && <span className="font-normal text-[var(--muted,#475569)]"> (optional)</span>}
    </label>
  );
}

type TextFieldProps = FieldFrame & Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & { id?: string };

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, optional, id, className = "", ...input },
  ref
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  return (
    <div className={className}>
      <Label htmlFor={fieldId} label={label} optional={optional} />
      <input
        ref={ref}
        id={fieldId}
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hintId, errorId, hint, error)}
        className={`${INPUT} ${error ? INPUT_BAD : INPUT_OK}`}
      />
      <FieldText id={fieldId} hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </div>
  );
});

export function PasswordField({
  label,
  hint,
  error,
  id,
  value,
  onChange,
  autoComplete
}: FieldFrame & { id?: string; value: string; onChange: (value: string) => void; autoComplete: "current-password" | "new-password" }) {
  const auto = useId();
  const fieldId = id ?? auto;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const [shown, setShown] = useState(false);
  return (
    <div>
      <Label htmlFor={fieldId} label={label} />
      <div className="relative mt-1.5">
        <input
          id={fieldId}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(hintId, errorId, hint, error)}
          className={`${INPUT_CORE} ${error ? INPUT_BAD : INPUT_OK} pr-14`}
        />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          aria-controls={fieldId}
          className="absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm,8px)] text-[var(--muted,#475569)] hover:text-[var(--ink,#17202a)]"
        >
          {shown ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
        </button>
      </div>
      <FieldText id={fieldId} hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </div>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id,
  value,
  onChange,
  placeholder,
  options,
  className = "",
  autoComplete
}: FieldFrame & {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  options: readonly { value: string; label: string }[];
  className?: string;
  autoComplete?: string;
}) {
  const auto = useId();
  const fieldId = id ?? auto;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  return (
    <div className={className}>
      <Label htmlFor={fieldId} label={label} />
      <select
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hintId, errorId, hint, error)}
        className={`${INPUT} ${error ? INPUT_BAD : INPUT_OK} appearance-auto`}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldText id={fieldId} hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  optional,
  id,
  value,
  onChange,
  maxLength,
  rows = 4
}: FieldFrame & { id?: string; value: string; onChange: (value: string) => void; maxLength?: number; rows?: number }) {
  const auto = useId();
  const fieldId = id ?? auto;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  return (
    <div>
      <Label htmlFor={fieldId} label={label} optional={optional} />
      <textarea
        id={fieldId}
        value={value}
        rows={rows}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hintId, errorId, hint, error)}
        className={`${INPUT} ${error ? INPUT_BAD : INPUT_OK} resize-y`}
      />
      <FieldText id={fieldId} hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </div>
  );
}

/** One choice in a group of cards (radio). The whole card is the target. */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  body,
  icon
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: string;
  body?: string;
  icon?: ReactNode;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-md,14px)] border bg-white p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--blue,#1a63f4)] ${
        checked
          ? "border-[var(--emerald,#047857)] bg-[var(--emerald-tint,#e3f3ec)] ring-1 ring-[var(--emerald,#047857)]"
          : "border-[var(--line-strong,#c3cedd)] hover:border-[var(--muted,#475569)]"
      }`}
    >
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-1 h-5 w-5 shrink-0 accent-[var(--emerald,#047857)]"
      />
      {icon && <span className="mt-0.5 shrink-0 text-[var(--emerald,#047857)]" aria-hidden>{icon}</span>}
      <span className="min-w-0">
        <span className="block text-[15px] font-bold text-[var(--ink,#17202a)]">{title}</span>
        {body && <span className="mt-0.5 block text-[14px] text-[var(--muted,#475569)]">{body}</span>}
      </span>
    </label>
  );
}

// ── Messages ─────────────────────────────────────────────────────────────────

const ALERT_TONES = {
  error: { box: "border-[#f3c4bf] bg-[#fdf1f0] text-[var(--red-ink,#b42318)]", Icon: AlertCircle },
  info: { box: "border-[#c7d8fb] bg-[var(--blue-tint,#e8f0ff)] text-[var(--blue-ink,#0e43d8)]", Icon: Info },
  success: { box: "border-[#b9e0cf] bg-[var(--emerald-tint,#e3f3ec)] text-[var(--emerald-ink,#065f46)]", Icon: CheckCircle2 }
} as const;

/**
 * A message box. An error takes focus when it appears, so a keyboard or screen-reader user lands
 * on it after a failed submit; info and success are announced politely.
 */
export function Alert({ tone = "error", children, action }: { tone?: keyof typeof ALERT_TONES; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tone === "error") ref.current?.focus();
  }, [tone, children]);
  const { box, Icon } = ALERT_TONES[tone];
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-[var(--radius-sm,8px)] border px-3.5 py-3 text-[15px] outline-none ${box}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-6 text-[15px] text-[var(--muted,#475569)]">
      <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />
      {label}
    </div>
  );
}

// ── Licence chip ─────────────────────────────────────────────────────────────

const CHIP_TONES: Record<ChipTone, string> = {
  neutral: "border-[var(--line-strong,#c3cedd)] bg-[var(--wash,#f4f6f8)] text-[var(--muted,#475569)]",
  info: "border-[#c7d8fb] bg-[var(--blue-tint,#e8f0ff)] text-[var(--blue-ink,#0e43d8)]",
  warn: "border-[#f1d3a8] bg-[#fdf5e8] text-[var(--amber-ink,#8a4b06)]",
  bad: "border-[#f3c4bf] bg-[#fdf1f0] text-[var(--red-ink,#b42318)]"
};

const CHIP_ICONS: Record<LicenceState, typeof Clock> = {
  none: ShieldOff,
  requested: Clock,
  active: ShieldCheck,
  ending_soon: ShieldAlert,
  expired: ShieldOff,
  suspended: ShieldAlert
};

export function LicenceChip({ licence }: { licence: { state: LicenceState; endsAt?: string } }) {
  const { label, tone } = licenceChip(licence);
  const Icon = CHIP_ICONS[licence.state] ?? ShieldOff;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] font-bold ${CHIP_TONES[tone]}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </span>
  );
}

// ── Blocks ───────────────────────────────────────────────────────────────────

export function Section({
  title,
  icon,
  action,
  children,
  id
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  const auto = useId();
  const headingId = `${id ?? auto}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="rounded-[var(--radius-md,14px)] border border-[var(--line,#e1e6ec)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2 text-[19px] font-extrabold text-[var(--ink,#17202a)]">
          {icon && <span className="text-[var(--emerald,#047857)]" aria-hidden>{icon}</span>}
          {title}
        </h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A read-only list of facts: label above value on a phone, side by side from `sm`. */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-[var(--line,#e1e6ec)]">
      {items.map((item) => (
        <div key={item.label} className="grid gap-0.5 py-2.5 sm:grid-cols-[12rem_1fr] sm:gap-4">
          <dt className="text-[14px] font-semibold text-[var(--muted,#475569)]">{item.label}</dt>
          <dd className="text-[15px] text-[var(--ink,#17202a)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
