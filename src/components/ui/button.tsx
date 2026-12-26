import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-[background-color,color,border-color,transform,filter] duration-150 outline-none select-none active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.1em]",
  {
    variants: {
      variant: {
        default:
          "bg-linear-100 from-ultra to-grape text-white shadow-[0_8px_20px_-10px_rgb(76_60_220/0.9)] hover:brightness-110",
        ink: "bg-ink text-white hover:bg-ink/85",
        outline: "border-ink/15 bg-sheet text-ink hover:border-ink/40",
        secondary: "bg-wash text-ink hover:bg-line",
        ghost: "text-ink hover:bg-wash",
        light: "bg-white text-ink hover:bg-white/85",
        glass: "bg-white/15 text-white hover:bg-white/25",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "text-ultra underline-offset-4 hover:underline",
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
