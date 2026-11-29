import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton", className)} {...props} />;
}

function Separator({ className, orientation = "horizontal" }: { className?: string; orientation?: "horizontal" | "vertical" }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className
      )}
    />
  );
}

function Alert({
  className,
  variant = "info",
  children,
}: {
  className?: string;
  variant?: "info" | "warning" | "destructive" | "success";
  children: React.ReactNode;
}) {
  const styles = {
    info: "border-primary/30 bg-primary/5 text-foreground",
    warning: "border-warning/40 bg-warning/10 text-foreground",
    destructive: "border-destructive/40 bg-destructive/10 text-foreground",
    success: "border-success/40 bg-success/10 text-foreground",
  };
  return (
    <div role="alert" className={cn("rounded-md border px-4 py-3 text-sm", styles[variant], className)}>
      {children}
    </div>
  );
}

export { Skeleton, Separator, Alert };
