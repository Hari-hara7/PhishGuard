import { Slot } from "@radix-ui/react-slot";
import { LoaderCircle } from "lucide-react";
import { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Props = ComponentProps<"button"> & {
  variant?: "primary" | "light" | "ghost" | "link" | "danger";
  size?: "sm" | "icon";
  busy?: boolean;
  asChild?: boolean;
};
export function Button({
  asChild,
  variant,
  size,
  busy,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: Props) {
  const styles = cn("btn", variant, size, className);
  if (asChild)
    return (
      <Slot className={styles} {...props}>
        {children}
      </Slot>
    );
  return (
    <button type={type} className={styles} disabled={disabled || busy} aria-busy={busy} {...props}>
      {busy && <LoaderCircle className="spin" size={16} aria-hidden />}
      {children}
    </button>
  );
}
