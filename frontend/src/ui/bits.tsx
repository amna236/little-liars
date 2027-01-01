import { Check, LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; busy?: boolean; look?: "main" | "plain" | "danger" };

export function Button({ icon: Icon, busy, look = "plain", children, disabled, className = "", ...rest }: ButtonProps) {
  return (
    <button type="button" className={`button button-${look} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Chips<T extends string | number>({ legend, options, value, onChange, hint, done }: { legend: string; options: { id: T; label: string; color?: string }[]; value: T | null; onChange: (v: T) => void; hint?: T; done?: (id: T) => boolean }) {
  return (
    <fieldset className="chips">
      <legend>{legend}</legend>
      <div className="chip-row">
        {options.map((o) => (
          <button key={o.id} type="button" className={`chip${o.id === hint ? " is-hinted" : ""}${done?.(o.id) ? " is-asked" : ""}`} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
            {o.color && <i className="dot" style={{ background: o.color }} />}{o.label}{done?.(o.id) && <Check size={15} aria-label="asked" />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const Problem = ({ error }: { error: Error | null }) => (error ? <p className="problem" role="alert">{error.message}</p> : null);
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;
export const Loading = ({ what }: { what: string }) => <p className="empty" role="status"><LoaderCircle className="spin" size={18} aria-hidden="true" /> {what}</p>;
