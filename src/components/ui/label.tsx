import * as React from "react";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }
>(({ className, required, children, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-xs font-semibold uppercase tracking-wide text-slate-600",
      className
    )}
    {...props}
  >
    {children}
    {required && <span className="ml-0.5 text-red-600">*</span>}
  </label>
));
Label.displayName = "Label";
