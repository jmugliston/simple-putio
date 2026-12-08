import '@fontsource/silkscreen/latin-700.css'

import logoDark from '@/assets/putio-logo-dark.svg'
import logoLight from '@/assets/putio-logo.svg'
import { cx } from '@/ui/cx'

/**
 * The put.io logo with a small pixel-font "simple" label above it. The label
 * is drawn in the logo's own horizontal coordinate space (376 wide) and
 * stretched to the logo's rendered width, so it scales with whatever height
 * the logo is given.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className="inline-flex flex-col items-start"
      role="img"
      aria-label="simple put.io"
    >
      {/* w-0 + min-w-full: take the logo's width without widening the wrapper */}
      <svg aria-hidden viewBox="0 0 376 48" className="block w-0 min-w-full">
        <text
          x="0"
          y="34"
          fontFamily="'Silkscreen', monospace"
          fontWeight="700"
          fontSize="36"
          letterSpacing="2"
          className="fill-fg-muted"
        >
          simple
        </text>
      </svg>
      <img src={logoLight} alt="" className={cx(className, 'dark:hidden')} />
      <img
        src={logoDark}
        alt=""
        className={cx(className, 'hidden dark:block')}
      />
    </span>
  )
}
