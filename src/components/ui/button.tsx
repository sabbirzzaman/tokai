import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center border border-transparent font-semibold whitespace-nowrap transition-[background-color,color] duration-150 outline-none select-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.1em]",
  {
    variants: {
      variant: {
        default:
          "cut cut-pop text-night [--edge:var(--color-neon)] [--fill:var(--color-pop)] hover:[--fill:#ff5ea5]",
        ink: "cut text-white [--edge:var(--color-line)] [--fill:var(--color-line)] hover:[--fill:#3b3b5e]",
        outline:
          "cut cut-line text-ink [--edge:#6f74a8] [--fill:var(--color-paper)] hover:text-night hover:[--edge:var(--color-neon)] hover:[--fill:var(--color-neon)]",
        secondary:
          "cut text-ink [--edge:var(--color-line)] [--fill:var(--color-line)] hover:[--fill:#3b3b5e]",
        ghost: "text-ink hover:bg-wash",
        light:
          "cut text-night [--edge:var(--color-neon)] [--fill:#fff] hover:[--fill:var(--color-neon)]",
        glass:
          "cut cut-line text-white [--edge:#6f74a8] [--fill:#12121f] hover:text-night hover:[--edge:var(--color-neon)] hover:[--fill:var(--color-neon)]",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "text-neon underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 gap-2 px-5 text-[15px]",
        sm: "h-9 gap-1.5 px-3.5 text-sm",
        lg: "h-13 gap-2 px-7 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
