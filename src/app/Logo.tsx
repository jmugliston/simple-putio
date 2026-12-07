import '@fontsource/permanent-marker/latin-400.css'

import logoDark from '@/assets/putio-logo-dark.svg'
import logoLight from '@/assets/putio-logo.svg'

/**
 * The put.io logo with a "simple" tape label over its top-left corner. The
 * label is drawn in the logo's own coordinate space (376×96), so it scales with
 * whatever height the logo is given.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className="relative inline-flex"
      role="img"
      aria-label="simple put.io"
    >
      <picture>
        <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
        <img src={logoLight} alt="" className={className} />
      </picture>
      <svg
        aria-hidden
        viewBox="0 0 376 96"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        {/* A strip of tape with the word scrawled on it */}
        <g transform="rotate(-10 -10 20)">
          <rect
            x="-16"
            y="-28"
            width="196"
            height="58"
            rx="3"
            className="fill-fg"
          />
          <text
            x="-10"
            y="20"
            fontFamily="'Permanent Marker', cursive"
            fontSize="62"
            className="fill-accent dark:fill-accent-fg"
          >
            simple
          </text>
        </g>
      </svg>
    </span>
  )
}
