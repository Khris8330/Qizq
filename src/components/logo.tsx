import { cn } from "@/lib/utils";

interface LogoProps {
  variant?: "full" | "mark" | "full-white" | "icon";
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { mark: 28, text: "text-lg" },
  md: { mark: 36, text: "text-xl" },
  lg: { mark: 48, text: "text-2xl" },
};

/** Concentric-ring Q mark matching the locked-in brand logo */
function QMark({ fill, size }: { fill: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer ring */}
      <path
        d="M50 6C25.7 6 6 25.7 6 50c0 24.3 19.7 44 44 44 9.2 0 17.7-2.8 24.8-7.6L85 97l9-5.5-10.5-17.2C90.5 67.5 94 59.1 94 50 94 25.7 74.3 6 50 6zm0 10c18.8 0 34 15.2 34 34 0 7.1-2.2 13.7-6 19.2L69 54.5 57.5 61.5 68.5 80c-5.3 3.5-11.6 5.5-18.5 5.5-18.8 0-34-15.2-34-34S31.2 16 50 16z"
        fill={fill}
      />
      {/* Middle ring */}
      <path
        d="M50 22c-15.5 0-28 12.5-28 28s12.5 28 28 28c5.9 0 11.3-1.8 15.8-4.9L58 61l-7.5 4.5L60 81.5c-3.1 1.6-6.5 2.5-10 2.5-15.5 0-28-12.5-28-28S34.5 22 50 22zm0 8c11 0 20 9 20 20s-9 20-20 20-20-9-20-20 9-20 20-20z"
        fill={fill}
      />
      {/* Inner disc */}
      <circle cx="50" cy="50" r="12" fill={fill} />
    </svg>
  );
}

export function Logo({ variant = "full", className, size = "md" }: LogoProps) {
  const { mark, text } = sizeMap[size];

  if (variant === "icon") {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-2xl bg-brand shadow-sm",
          className
        )}
        style={{ width: mark + 16, height: mark + 16 }}
      >
        <QMark fill="white" size={mark} />
      </div>
    );
  }

  const isWhite = variant === "full-white";
  const fill = isWhite ? "white" : "#4A1C8C";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <QMark fill={fill} size={mark} />
      {(variant === "full" || variant === "full-white") && (
        <span
          className={cn(
            "font-semibold tracking-tight",
            text,
            isWhite ? "text-white" : "text-brand"
          )}
        >
          qizq
        </span>
      )}
    </div>
  );
}