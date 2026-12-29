import { cn } from "@/lib/utils";

/** Official Giggi brand purple — always use this hex, never sampled export colours */
export const BRAND_PURPLE = "#2B08A2";

interface LogoProps {
  variant?: "full" | "mark" | "full-white" | "icon";
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { box: 28, text: "text-lg", gg: 14 },
  md: { box: 36, text: "text-xl", gg: 18 },
  lg: { box: 48, text: "text-2xl", gg: 24 },
};

/** Rounded square mark with "gg" — matches locked brand artwork */
function GgMark({
  size,
  ggSize,
  inverted,
}: {
  size: number;
  ggSize: number;
  inverted?: boolean;
}) {
  const bg = inverted ? "#FFFFFF" : BRAND_PURPLE;
  const fg = inverted ? BRAND_PURPLE : "#FFFFFF";
  const radius = Math.round(size * 0.22);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width={size} height={size} rx={radius} ry={radius} fill={bg} />
      <text
        x="50%"
        y="52%"
        dominantBaseline="middle"
        textAnchor="middle"
        fill={fg}
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight={700}
        fontSize={ggSize}
        letterSpacing="-0.04em"
      >
        gg
      </text>
    </svg>
  );
}

export function Logo({ variant = "full", className, size = "md" }: LogoProps) {
  const { box, text, gg } = sizeMap[size];

  if (variant === "icon") {
    return (
      <div className={cn("inline-flex shrink-0", className)}>
        <GgMark size={box} ggSize={gg} />
      </div>
    );
  }

  if (variant === "mark") {
    return (
      <div className={cn("inline-flex shrink-0", className)}>
        <GgMark size={box} ggSize={gg} />
      </div>
    );
  }

  const isWhite = variant === "full-white";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <GgMark size={box} ggSize={gg} inverted={isWhite} />
      <span
        className={cn(
          "font-semibold tracking-tight",
          text,
          isWhite ? "text-white" : "text-brand"
        )}
      >
        giggi
      </span>
    </div>
  );
}
