import { cn } from "@/lib/utils";

export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <div data-scroll-reveal className={cn(className)}>
      {children}
    </div>
  );
}
