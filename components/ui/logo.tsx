import { cn } from "@/lib/utils";
import appConfig from "@/app.config";

/**
 * Solenne logomark — a bespoke inline-SVG mark: an elegant "S" drawn as one
 * continuous champagne-gold stroke inside a fine ring, flanked by two short
 * voice bars — the brand initial and a voice in motion. No image files needed;
 * public/logo.svg + app/icon.svg mirror this for OG/favicon/setup.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("h-8 w-8 shrink-0", className)}
      fill="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="solenne-mark" x1="5" y1="4" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E3C98F" />
          <stop offset="0.55" stopColor="#C9A96E" />
          <stop offset="1" stopColor="#9C7B45" />
        </linearGradient>
      </defs>
      {/* fine ring */}
      <circle cx="16" cy="16" r="14" stroke="url(#solenne-mark)" strokeWidth="1.2" fill="rgb(201 169 110 / 0.06)" />
      {/* the "S" — one continuous stroke */}
      <path
        d="M20.4 10.6C19.5 9.3 17.9 8.6 16 8.6c-2.6 0-4.4 1.4-4.4 3.5 0 2.3 2.2 3 4.4 3.6 2.4.6 4.5 1.4 4.5 3.9 0 2.2-1.9 3.8-4.5 3.8-2.1 0-3.7-.8-4.6-2.3"
        stroke="url(#solenne-mark)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* voice bars */}
      <g stroke="url(#solenne-mark)" strokeWidth="1.6" strokeLinecap="round">
        <line x1="6.8" y1="14.4" x2="6.8" y2="17.6" />
        <line x1="25.2" y1="14.4" x2="25.2" y2="17.6" />
      </g>
    </svg>
  );
}

/**
 * Brand mark + wordmark. `onDark` keeps the API compatible with the base kit,
 * but Solenne is dark-first either way.
 */
export function Logo({
  className,
  withWordmark = true,
}: {
  className?: string;
  withWordmark?: boolean;
  onDark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {withWordmark && (
        <span className="font-display text-[17px] font-bold tracking-tight text-foreground">
          {appConfig.name}
        </span>
      )}
    </span>
  );
}
