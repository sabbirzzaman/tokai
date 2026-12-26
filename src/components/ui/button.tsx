import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center border border-transparent font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 outline-none select-none active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.1em]",
  {
    variants: {
      variant: {
        default:
          "notch bg-pop text-night [--edge:var(--color-pop)] hover:bg-[#ff66a8] hover:[--edge:#ff66a8]",
        ink: "notch bg-wash text-white [--edge:var(--color-wash)] hover:bg-line hover:[--edge:var(--color-line)]",
        outline: "notch bg-sheet text-ink [--edge:#7a68c4] hover:[--edge:var(--color-neon)]",
        secondary:
          "notch bg-wash text-ink [--edge:var(--color-wash)] hover:bg-line hover:[--edge:var(--color-line)]",
        ghost: "text-ink hover:bg-wash",
        light: "notch bg-white text-night [--edge:#fff] hover:bg-[#dff9ff] hover:[--edge:#dff9ff]",
        glass:
          "notch bg-[#33275f] text-white [--edge:#33275f] hover:bg-[#46377e] hover:[--edge:#46377e]",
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
