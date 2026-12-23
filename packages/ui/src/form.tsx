import * as React from "react";
import { cn } from "./cn";

const control =
  "block w-full rounded-md border border-navy/25 bg-white px-3 text-base text-navy placeholder:text-muted/80 transition-colors hover:border-teal disabled:bg-surface-alt disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-soft/40";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(control, "h-11", className)} {...p} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 4, ...p }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(control, "py-2", className)} {...p} />;
});

/** Native <select>: best accessibility, keyboard and mobile behaviour. */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return (
    <select ref={ref} className={cn(control, "h-11 appearance-auto pe-8", className)} {...p}>
      {children}
    </select>
  );
});

export const Checkbox = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">>(function Checkbox({ className, ...p }, ref) {
  return <input ref={ref} type="checkbox" className={cn("size-5 shrink-0 rounded border-navy/40 accent-teal", className)} {...p} />;
});

export type FormFieldProps = {
  id: string;
  label: React.ReactNode;
  error?: string | undefined;
  hint?: React.ReactNode;
  required?: boolean;
  optionalLabel?: string;
  requiredLabel?: string;
  className?: string;
  /** Render-prop supplies the ids/aria attributes the control must receive. */
  children: (aria: { id: string; "aria-describedby": string | undefined; "aria-invalid": boolean; "aria-required": boolean | undefined }) => React.ReactNode;
};

/** Label + control + hint + error wired together with ids, aria-describedby and aria-invalid. */
export function FormField({ id, label, error, hint, required, optionalLabel, requiredLabel, className, children }: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-navy">
        {label}
        {required && requiredLabel ? <span className="ms-1 text-danger" aria-hidden="true">*</span> : null}
        {!required && optionalLabel ? <span className="ms-2 text-xs font-normal text-muted">{optionalLabel}</span> : null}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": !!error, "aria-required": required || undefined })}
      {hint ? <p id={hintId} className="text-sm text-muted">{hint}</p> : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
