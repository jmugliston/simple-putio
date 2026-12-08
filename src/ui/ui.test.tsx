import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Plus } from 'lucide-react'

import { Button, IconButton } from './Button'
import { CopyButton } from './CopyButton'
import { Dialog } from './Dialog'
import { ProgressBar } from './Feedback'
import { ToastProvider } from './Toast'
import { useToast } from './toast-context'

describe('Button', () => {
  it('is disabled and busy while loading', () => {
    render(
      <>
        <Button loading icon={Plus}>
          Save
        </Button>
        <IconButton label="Add" icon={Plus} loading />
      </>
    )
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add' })).toHaveAttribute(
      'aria-busy',
      'true'
    )
  })
})

describe('Dialog', () => {
  it('closes on Escape, backdrop click and the close button', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <Dialog open onClose={onClose} title="Hello" description="World">
        <p>Body</p>
      </Dialog>
    )
    const dialog = screen.getByRole('dialog', { name: 'Hello' })
    expect(dialog).toHaveAccessibleDescription('World')

    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    await user.click(dialog)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('renders nothing inside when closed', () => {
    render(
      <Dialog open={false} onClose={() => {}} title="Hidden">
        <p>Body</p>
      </Dialog>
    )
    expect(screen.queryByText('Body')).not.toBeInTheDocument()
  })
})

describe('CopyButton', () => {
  it('copies text and confirms', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="hello" />)
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(await navigator.clipboard.readText()).toBe('hello')
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('reports failures', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="hello" />)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied')
    )
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(
      screen.getByRole('button', { name: 'Copy failed' })
    ).toBeInTheDocument()
  })
})

describe('Toast', () => {
  function Trigger() {
    const toast = useToast()
    return (
      <>
        <button onClick={() => toast.show({ title: 'Saved', tone: 'success' })}>
          ok
        </button>
        <button
          onClick={() =>
            toast.show({ title: 'Broken', tone: 'error', duration: null })
          }
        >
          fail
        </button>
      </>
    )
  }

  it('shows and dismisses notifications', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    )
    await user.click(screen.getByRole('button', { name: 'ok' }))
    await user.click(screen.getByRole('button', { name: 'fail' }))
    expect(screen.getByRole('status')).toHaveTextContent('Saved')
    expect(screen.getByRole('alert')).toHaveTextContent('Broken')

    act(() => vi.advanceTimersByTime(5000))
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Dismiss notification' })
    )
    expect(screen.queryByText('Broken')).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('requires a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Trigger />)).toThrow('inside <ToastProvider>')
  })
})

describe('ProgressBar', () => {
  it('clamps values', () => {
    render(<ProgressBar label="p" value={150} tone="danger" />)
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100'
    )
  })
})
