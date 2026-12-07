import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from './Button'

export function CopyButton({
  text,
  label = 'Copy',
}: {
  text: string
  label?: string
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timeout = setTimeout(() => setState('idle'), 1500)
    return () => clearTimeout(timeout)
  }, [state])

  return (
    <Button
      icon={state === 'copied' ? Check : Copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setState('copied')
        } catch {
          setState('failed')
        }
      }}
    >
      <span aria-live="polite">
        {state === 'copied'
          ? 'Copied'
          : state === 'failed'
            ? 'Copy failed'
            : label}
      </span>
    </Button>
  )
}
