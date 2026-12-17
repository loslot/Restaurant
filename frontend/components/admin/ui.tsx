"use client";

import { forwardRef, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";

/* ----------------------------------------------------------------- buttons */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const btn: Record<BtnVariant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/85",
  secondary: "border border-ink/15 bg-white text-ink hover:border-ink/40",
  ghost: "text-ink/70 hover:bg-ink/5 hover:text-ink",
  danger: "bg-[#B3261E] text-white hover:bg-[#8f1f18]",
};
export const Button = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button"> & { variant?: BtnVariant; size?: "sm" | "md" }>(
  function Button({ variant = "secondary", size = "md", className = "", type = "button", ...rest }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-2 rounded-full font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:pointer-events-none disabled:opacity-50 ${
          size === "sm" ? "h-8 px-3" : "h-10 px-5"
        } ${btn[variant]} ${className}`}
        {...rest}
      />
    );
  },
);

/* ------------------------------------------------------------------ fields */
export const inputCls =
  "w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 font-body text-[15px] text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/30 aria-[invalid=true]:border-[#B3261E]";

export function Field({ label, error, hint, children, htmlFor, className = "" }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink/60">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-[#B3261E]">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-ink/50">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input">>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={`${inputCls} ${className}`} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, ComponentPropsWithoutRef<"textarea">>(function Textarea({ className = "", ...p }, ref) {
  return <textarea ref={ref} className={`${inputCls} ${className}`} {...p} />;
});
export const Select = forwardRef<HTMLSelectElement, ComponentPropsWithoutRef<"select">>(function Select({ className = "", ...p }, ref) {
  return <select ref={ref} className={`${inputCls} ${className}`} {...p} />;
});

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50 ${checked ? "bg-[#3d8b4f]" : "bg-ink/20"}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-ink/10 bg-white p-5 shadow-[0_1px_2px_rgba(26,20,15,0.04)] md:p-6 ${className}`}>{children}</div>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "gold" | "green" | "red"; children: ReactNode }) {
  const tones = { neutral: "bg-ink/8 text-ink/70", gold: "bg-gold/25 text-[#6b5210]", green: "bg-[#3d8b4f]/15 text-[#2a6639]", red: "bg-[#B3261E]/12 text-[#8f1f18]" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${tones[tone]}`}>{children}</span>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-ink/8 ${className}`} />;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-serif text-4xl tracking-tight">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/* ----------------------------------------------------------------- dialogs */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-sm ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      {open && (
        <div className="p-6">
          <h2 id={id} className="font-serif text-2xl">
            {title}
          </h2>
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-ink/30 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close details">
            ✕
          </Button>
        </div>
        <div className="mt-6">{open && children}</div>
      </aside>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = "Delete",
  requireText,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  /** User must type this exact text to enable the button. */
  requireText?: string;
  busy?: boolean;
}) {
  const [typed, setTyped] = useState("");
  const id = useId();
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  const ok = !requireText || typed.trim() === requireText;
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-[15px] text-ink/75">{body}</div>
      {requireText && (
        <Field label={`Type ${requireText} to confirm`} htmlFor={id} className="mt-4">
          <Input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={!ok || busy} onClick={onConfirm}>
          {busy && <Spinner />} {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

/* -------------------------------------------------------------------- tabs */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; disabled?: boolean }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="no-scrollbar -mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-ink/10 px-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          disabled={t.disabled}
          onClick={() => onChange(t.id)}
          className={`relative shrink-0 px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors disabled:opacity-40 ${
            value === t.id ? "text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:bg-gold" : "text-ink/50 hover:text-ink"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- dropzone */
export function DropZone({ onFiles, label, multiple = true, compact }: { onFiles: (files: File[]) => void; label: string; multiple?: boolean; compact?: boolean }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition-colors ${compact ? "p-3" : "p-6"} ${
        over ? "border-gold bg-gold/10" : "border-ink/15 bg-paper/60"
      }`}
    >
      <p className="text-sm text-ink/60">{label}</p>
      <Button size="sm" className="mt-2" onClick={() => input.current?.click()}>
        Choose file{multiple ? "s" : ""}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <p className="mt-2 text-xs text-ink/40">PNG, WebP or JPEG · max 8 MB</p>
    </div>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-ink/60">
        <span className="truncate">{label}</span>
        <span>{value}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${label}`}>
        <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Reject obviously bad files before they hit the network (the API validates again). */
export function precheck(file: File): string | null {
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type)) return `${file.name}: only PNG, WebP and JPEG are accepted.`;
  if (file.size > 8 * 1024 * 1024) return `${file.name} is larger than 8 MB.`;
  return null;
}
