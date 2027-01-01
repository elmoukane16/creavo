import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[color,background-color,border-color,box-shadow,filter] duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent bg-(image:--primary) text-on-accent hover:brightness-110",
        accent: "bg-accent bg-(image:--primary) text-on-accent hover:brightness-110",
        outline: "border border-field-line bg-transparent text-ink hover:border-ink hover:bg-cream",
        ghost: "text-ink hover:bg-cream",
        link: "text-ink underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3.5 pointer-coarse:h-11 pointer-coarse:min-w-11",
        md: "h-10 px-5 pointer-coarse:h-11",
        lg: "h-11 px-6",
        icon: "size-10 pointer-coarse:size-11",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };