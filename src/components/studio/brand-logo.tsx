import { cn } from "@/lib/utils/cn";

interface BrandLogoProps {
  className?: string;
}

/**
 * Swiss/industrial geometric crop-frame mark:
 * crisp monochrome corners + inner shutter frame + single vermilion optical dot.
 */
export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0 rounded-[9px]", className)}
    >
      <rect
        width="40"
        height="40"
        rx="10"
        className="fill-zinc-900 dark:fill-zinc-100"
      />
      <path
        d="M10 17V11.5C10 10.67 10.67 10 11.5 10H17"
        strokeWidth="2.5"
        strokeLinecap="square"
        className="stroke-zinc-50 dark:stroke-zinc-950"
      />
      <path
        d="M30 23V28.5C30 29.33 29.33 30 28.5 30H23"
        strokeWidth="2.5"
        strokeLinecap="square"
        className="stroke-zinc-50 dark:stroke-zinc-950"
      />
      <path
        d="M23 10H28.5C29.33 10 30 10.67 30 11.5V17"
        strokeWidth="2"
        strokeLinecap="square"
        className="stroke-zinc-400 dark:stroke-zinc-500"
      />
      <path
        d="M17 30H11.5C10.67 30 10 29.33 10 28.5V23"
        strokeWidth="2"
        strokeLinecap="square"
        className="stroke-zinc-400 dark:stroke-zinc-500"
      />
      <rect
        x="15.5"
        y="15.5"
        width="9"
        height="9"
        rx="1.5"
        strokeWidth="2"
        className="stroke-zinc-50 dark:stroke-zinc-950"
      />
      <circle cx="29" cy="11" r="2.6" fill="#f97316" />
    </svg>
  );
}
