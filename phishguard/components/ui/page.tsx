import type { ReactNode, ComponentProps } from "react";
import { cn } from "@/lib/utils";
export function Page({
  title,
  subtitle,
  action,
  children,
  narrow = false,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div className={cn("page", narrow && "narrow")}>
      <header className="page-head between">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("panel", className)} {...props} />;
}
