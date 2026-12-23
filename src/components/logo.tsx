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

export function Logo({ variant = "full", className, size = "md" }: LogoProps) {
  const { mark, text } = sizeMap[size];

  if (variant === "icon") {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-2xl bg-brand",
          className
        )}
        style={{ width: mark + 16, height: mark + 16 }}
      >
        <svg
          width={mark}
          height={mark}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M50 12C29.01 12 12 29.01 12 50C12 70.99 29.01 88 50 88C58.5 88 66.3 85.2 72.4 80.5L78 92L88 86L82 72C87.5 65.5 90.5 57.5 90.5 48.5C90.5 27.01 72.99 12 50 12ZM50 22C67.12 22 80.5 35.38 80.5 52.5C80.5 59.2 78.4 65.4 74.8 70.4L68 58L56 64L64 78C60 80.5 55.2 82 50 82C32.88 82 19.5 68.62 19.5 51.5C19.5 34.38 32.88 22 50 22Z"
            fill="white"
          />
        </svg>
      </div>
    );
  }

  const isWhite = variant === "full-white";
  const fill = isWhite ? "white" : "#4A1C8C";

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <svg
        width={mark}
        height={mark}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M50 8C26.8 8 8 26.8 8 50C8 73.2 26.8 92 50 92C59.5 92 68.2 88.8 75 83.2L82 96L94 90L86 74C92.5 66.5 96 58.5 96 50C96 26.8 77.2 8 50 8ZM50 20C70.4 20 86 35.6 86 56C86 63.5 83.5 70.5 79.2 76L71 60L57 67L66 84C61.5 86.5 56 88 50 88C29.6 88 14 72.4 14 52C14 31.6 29.6 20 50 20Z"
          fill={fill}
        />
      </svg>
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