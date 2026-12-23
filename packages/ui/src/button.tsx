import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55 [&_svg]:shrink-0 rtl:[&_svg.flip-rtl]:-scale-x-100",
  {
    variants: {
      variant: {
        primary: "bg-teal text-white hover:bg-teal-dark",
        navy: "bg-navy text-white hover:bg-navy-soft",
        outline: "border border-navy/30 bg-white text-navy hover:border-navy hover:bg-mint",
        subtle: "bg-mint text-navy hover:bg-mint-deep",
        ghost: "text-navy hover:bg-mint",
        danger: "bg-danger text-white hover:bg-danger/90",
        link: "text-teal underline-offset-4 hover:underline px-0",
      },
      size: { sm: "h-9 px-3 text-sm", md: "h-11 px-5 text-base", lg: "h-14 px-7 text-lg", icon: "size-11" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, loading, children, disabled, type, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? "button", disabled: disabled || loading })}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? children : (<>{loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}{children}</>)}
    </Comp>
  );
});
