import { beforeEach, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ReportDialog from './ReportDialog'
import { scoutRequest } from '../../services/scoutApi'
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: { _id: 'reader' } }),
}))
vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(async () => ({ status: 'success' })),
}))
vi.mock('../../utils/notifyMedia', () => ({ notifyMedia: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
it('submits a private-message report through the shared category and review steps', async () => {
  const close = vi.fn()
  render(
    <ReportDialog
      kind="messages"
      targetId="message-one"
      targetLabel="@reader"
      ar={false}
      onClose={close}
    />
  )
  expect(
    screen.getByRole('heading', { name: 'Report message' })
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'Harassment or abuse' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  fireEvent.click(screen.getByRole('button', { name: 'Review' }))
  expect(
    screen.getByText(/reported message will be shared with moderators/)
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
  await waitFor(() =>
    expect(scoutRequest).toHaveBeenCalledWith(
      '/community/reports/messages/message-one',
      { method: 'POST', body: { category: 'harassment', details: '' } }
    )
  )
  expect(close).toHaveBeenCalled()
})
