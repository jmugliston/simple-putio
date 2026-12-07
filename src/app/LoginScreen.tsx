import { useState } from 'react'
import { LogIn } from 'lucide-react'

import { login } from '@/lib/auth'
import { errorMessage } from '@/lib/putio/errors'
import { Button } from '@/ui/Button'
import { Logo } from './Logo'

export function LoginScreen() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <main className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
      <Logo className="h-10" />
      <div>
        <h1 className="text-lg font-semibold">Welcome to simple put.io</h1>
        <p className="mt-1 text-fg-muted">
          Log in to browse your files and send links to put.io.
        </p>
      </div>
      <Button
        variant="primary"
        icon={LogIn}
        loading={pending}
        className="h-10 px-5"
        onClick={async () => {
          setPending(true)
          setError(null)
          try {
            // On success the stored token changes and the app re-renders
            await login()
          } catch (err) {
            setError(errorMessage(err))
          } finally {
            setPending(false)
          }
        }}
      >
        Log in with put.io
      </Button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </main>
  )
}
