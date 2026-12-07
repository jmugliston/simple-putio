import logoDark from '@/assets/putio-logo-dark.svg'
import logoLight from '@/assets/putio-logo.svg'

export function Logo({ className }: { className?: string }) {
  return (
    <picture>
      <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
      <img src={logoLight} alt="put.io" className={className} />
    </picture>
  )
}
