import { badgeVariants } from "./badge.constants";
import type { BadgeProps } from "./badge.types";
import { cn } from "@/lib/utils";

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge };
