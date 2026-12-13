import * as React from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const typographyVariants = cva("text-foreground", {
  variants: {
    variant: {
      h1: "scroll-m-20 font-heading text-3xl font-extrabold tracking-tight text-balance leading-[1.2] sm:text-4xl",
      h2: "scroll-m-20 font-heading text-2xl font-bold tracking-tight text-balance leading-tight first:mt-0 sm:text-3xl",
      h3: "scroll-m-20 font-heading text-xl font-semibold tracking-tight leading-snug sm:text-2xl",
      h4: "scroll-m-20 font-heading text-lg font-semibold tracking-tight leading-snug",
      p: "font-sans text-base leading-relaxed tracking-normal [&:not(:first-child)]:mt-4",
      lead: "font-sans text-lg font-normal leading-relaxed tracking-normal text-balance text-muted-foreground sm:text-xl",
      large: "font-sans text-lg font-semibold tracking-normal",
      small: "font-sans text-sm font-medium leading-none tracking-normal",
      muted: "font-sans text-sm leading-normal tracking-normal text-muted-foreground",
      blockquote:
        "mt-6 border-l-2 border-primary pl-6 font-serif italic tracking-normal text-muted-foreground",
      code: "relative rounded-md bg-muted px-[0.35rem] py-[0.2rem] font-mono text-sm font-semibold tracking-normal text-foreground",
      unstyled: "",
    },
    font: {
      sans: "font-sans",
      serif: "font-serif",
      mono: "font-mono",
      heading: "font-heading",
    },
  },
  defaultVariants: {
    variant: "p",
  },
});

type ElementTag =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "blockquote"
  | "code"
  | "small"
  | "span"
  | "div";

const defaultElementMap: Record<
  NonNullable<VariantProps<typeof typographyVariants>["variant"]>,
  ElementTag
> = {
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  p: "p",
  lead: "p",
  large: "div",
  small: "small",
  muted: "p",
  blockquote: "blockquote",
  code: "code",
  unstyled: "p",
};

export interface TypographyProps
  extends
    React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof typographyVariants> {
  as?: ElementTag;
}

/**
 * Theme-aware typography primitive bound to Tweakcn font and tracking tokens.
 */
export const Typography = React.forwardRef<HTMLElement, TypographyProps>(
  ({ className, variant = "p", font, as, children, ...props }, ref) => {
    const Component = (as ||
      defaultElementMap[variant ?? "p"] ||
      "p") as React.ElementType;

    return (
      <Component
        ref={ref}
        className={cn(typographyVariants({ variant, font, className }))}
        {...props}
      >
        {children}
      </Component>
    );
  },
);

Typography.displayName = "Typography";
