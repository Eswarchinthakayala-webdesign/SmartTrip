import React from "react";

interface LogoProps {
  className?: string;
  size?: number;
  showText?: boolean;
  variant?: "full" | "icon" | "wordmark";
}

export const Logo: React.FC<LogoProps> = ({
  className = "",
  size = 40,
  showText = true,
  variant = "full",
}) => {
  const textSize = size * 0.58;
  const taglineSize = size * 0.28;

  if (variant === "wordmark") {
    return (
      <div className={`flex items-center ${className}`}>
        <span
          style={{ fontSize: textSize, fontFamily: "system-ui, -apple-system, sans-serif" }}
          className="font-bold tracking-tight text-foreground select-none"
        >
          Smart
          <span className="font-bold">Trip</span>
          <span
            className="font-extrabold"
            style={{ color: "var(--brand-coral, #D97757)" }}
          >
            AI
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* ── Globe mark ── */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Globe base */}
        <circle
          cx="40" cy="40" r="37"
          className="fill-[#FAF0EB] dark:fill-[#2C1A12] stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="1.2"
        />

        {/* Latitude bands */}
        <ellipse
          cx="40" cy="40" rx="37" ry="14.5"
          fill="none"
          className="stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="0.8"
          strokeDasharray="3 3"
          opacity="0.45"
        />
        <ellipse
          cx="40" cy="40" rx="37" ry="26"
          fill="none"
          className="stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="0.5"
          strokeDasharray="2 3"
          opacity="0.22"
        />

        {/* Meridian */}
        <ellipse
          cx="40" cy="40" rx="16" ry="37"
          fill="none"
          className="stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="0.8"
          opacity="0.28"
        />

        {/* Equator */}
        <line
          x1="3" y1="40" x2="77" y2="40"
          className="stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="0.8"
          opacity="0.28"
        />

        {/* Flight arc */}
        <path
          d="M15 57 Q40 8 65 24"
          fill="none"
          className="stroke-[#C4623E] dark:stroke-[#F0A882]"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="6 4"
        />

        {/* Plane silhouette */}
        <g transform="translate(61,20) rotate(-32)">
          <path
            d="M0 0 L8 -3.5 L10 0 L8 3.5 Z"
            className="fill-[#C4623E] dark:fill-[#F0A882]"
          />
          <path
            d="M4 -1.5 L2 -7 L5 -7 L7 -1.5 Z"
            className="fill-[#C4623E] dark:fill-[#F0A882]"
          />
          <path
            d="M7 1.5 L6 6.5 L9 6.5 L10 1.5 Z"
            className="fill-[#C4623E] dark:fill-[#F0A882]"
          />
        </g>

        {/* Origin dot + ring */}
        <circle cx="15" cy="57" r="3.5" className="fill-[#D97757] dark:fill-[#E8906E]" />
        <circle
          cx="15" cy="57" r="6.5"
          fill="none"
          className="stroke-[#D97757] dark:stroke-[#E8906E]"
          strokeWidth="0.8"
          opacity="0.35"
        />

        {/* Destination star */}
        <path
          d="M71 10 L73 15.5 L78.5 17.5 L73 19.5 L71 25 L69 19.5 L63.5 17.5 L69 15.5 Z"
          className="fill-[#D97757] dark:fill-[#E8906E]"
        />
      </svg>

      {/* ── Wordmark + tagline ── */}
      {showText && (
        <div className="flex flex-col leading-none select-none">
          <span
            style={{
              fontSize: textSize,
              fontFamily: "system-ui, -apple-system, sans-serif",
              letterSpacing: "-0.02em",
            }}
            className="font-bold text-foreground"
          >
            Smart
            <span className="font-bold">Trip</span>
            <span
              className="font-extrabold"
              style={{ color: "var(--brand-coral, #D97757)" }}
            >
              AI
            </span>
          </span>

          {variant === "full" && (
            <span
              style={{
                fontSize: taglineSize,
                fontFamily: "system-ui, -apple-system, sans-serif",
                marginTop: size * 0.08,
                letterSpacing: "0.04em",
              }}
              className="text-muted-foreground font-normal"
            >
              Your intelligent travel companion
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default Logo;

/*
──────────────────────────────────────────────
  USAGE
──────────────────────────────────────────────

  <Logo />                          // default, size=40, full lockup
  <Logo size={56} />                // larger
  <Logo variant="icon" />           // globe only, no text
  <Logo variant="wordmark" />       // text only, no globe
  <Logo showText={false} />         // same as "icon"

──────────────────────────────────────────────
  TAILWIND DARK MODE
──────────────────────────────────────────────
  Requires `darkMode: "class"` in tailwind.config.js
  Add class="dark" to <html> for dark theme.

──────────────────────────────────────────────
  OPTIONAL CSS VARIABLE (globals.css / :root)
──────────────────────────────────────────────
  :root           { --brand-coral: #D97757; }
  .dark           { --brand-coral: #E8906E; }

──────────────────────────────────────────────
  COLOR TOKENS  (Claude AI theme)
──────────────────────────────────────────────
  Coral   light #D97757  /  dark #E8906E
  Deep    light #C4623E  /  dark #F0A882
  Blush         #EABBA8
  Pale    light #FAF0EB  /  dark #2C1A12
  Sand          #F5ECD7
  Ink     light #1A1A18  /  dark #F0EDE6
──────────────────────────────────────────────
*/
