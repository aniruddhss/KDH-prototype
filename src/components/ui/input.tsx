import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      "flex h-9 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-1 text-sm text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all duration-150 placeholder:text-zinc-400 hover:border-zinc-300 focus-visible:border-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
