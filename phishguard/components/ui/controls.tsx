"use client";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Copy,
  type LucideIcon,
} from "lucide-react";
import { type ComponentProps, type ReactNode, useState, useId } from "react";
import { toast } from "sonner";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("control", className)} {...props} />;
}
export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("control", className)} {...props} />;
}
export function Select({
  label,
  children,
  ...props
}: ComponentProps<"select"> & { label: string }) {
  return (
    <select aria-label={label} className="select" {...props}>
      {children}
    </select>
  );
}
export function SearchField({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <label className="control">
      <Search size={17} aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        autoFocus={autoFocus}
      />
    </label>
  );
}
export function Choice({
  label,
  note,
  kind = "switch",
  ...props
}: ComponentProps<"input"> & { label: string; note?: string; kind?: "switch" | "checkbox" }) {
  const id = useId();
  return (
    <label className={kind === "switch" ? "toggle" : "check"}>
      <span>
        {label}
        {note && <small id={id}>{note}</small>}
      </span>
      <input
        type="checkbox"
        role={kind}
        aria-label={label}
        aria-describedby={note ? id : undefined}
        {...props}
      />
    </label>
  );
}
export function Badge({ tone, children }: { tone?: string; children: ReactNode }) {
  return (
    <span className="badge" data-tone={tone}>
      {children}
    </span>
  );
}
export function Notice({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "success" | "error" | "warning" | "info";
}) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div role={tone === "error" ? "alert" : "status"} className="notice" data-tone={tone}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}
export function Empty({
  title,
  description,
  icon: Icon = Inbox,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon size={24} />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div role="status" className="skeleton">
      <span className="sr-only">Loading…</span>
    </div>
  );
}
export function Modal({
  open,
  onOpenChange,
  title,
  children,
  kind = "",
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  kind?: "drawer" | "wide" | "";
  trigger?: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={cn("modal", kind)}
          onOpenAutoFocus={(e) => {
            const input = (e.target as HTMLElement).querySelector("input[type=search]");
            if (input instanceof HTMLElement) {
              e.preventDefault();
              input.focus();
            }
          }}
          aria-describedby={undefined}
        >
          <div className="between modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close">
                <X size={20} />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Confirm({
  title,
  description,
  action,
  onConfirm,
  children,
}: {
  title: string;
  description: string;
  action: string;
  onConfirm: () => void | Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onOpenChange={(v) => !busy && setOpen(v)} title={title} trigger={children}>
      <p>{description}</p>
      <div className="actions mt-6 justify-end">
        <Button disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button
          busy={busy}
          variant="danger"
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              setOpen(false);
            } catch {
              toast.error("Could not complete this action. Please try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {action}
        </Button>
      </div>
    </Modal>
  );
}
export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} className="tip">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  return (
    <Button
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.success("Copied to clipboard");
        } catch {
          toast.error("Allow clipboard access or select the text to copy it.");
        }
      }}
    >
      <Copy size={15} />
      {label}
    </Button>
  );
}
export function usePages<T>(items: T[], size = 8) {
  const [requested, setPage] = useState(1);
  const total = Math.ceil(items.length / size);
  const page = Math.min(requested, total || 1);
  return {
    rows: items.slice((page - 1) * size, page * size),
    reset: () => setPage(1),
    pagination:
      total > 1 ? (
        <div className="between pagination">
          <small>
            Page {page} of {total}
          </small>
          <div className="row">
            <Button
              size="icon"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              size="icon"
              aria-label="Next page"
              disabled={page === total}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      ) : null,
  };
}
