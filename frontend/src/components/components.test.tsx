import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

import { DemoBanner } from '../layout/DemoBanner'
import { Input } from './form'
import { ConfirmDialog } from './Modal'
import { CheckBadge } from './StatusBadge'
import { Pagination } from './Table'
import { Button } from './ui'

test('a failed check during maintenance is not called a failure', () => {
  const { rerender } = render(<CheckBadge check={{ is_success: false, is_maintenance: true }} />)
  expect(screen.getByText('Maintenance, failed')).toBeInTheDocument()
  rerender(<CheckBadge check={{ is_success: false, is_maintenance: false }} />)
  expect(screen.getByText('Failure')).toBeInTheDocument()
})

test('a field links its label, hint and error to the control', () => {
  render(<Input label="Name" hint="Shown to everyone" error="Enter a name" />)
  const input = screen.getByLabelText('Name')
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('Shown to everyone Enter a name')
})

test('pagination stops at both ends and recovers from a page that is too high', async () => {
  const onChange = vi.fn()
  const { rerender } = render(<Pagination page={1} pageSize={20} total={45} onChange={onChange} />)
  expect(screen.getByText('1 to 20 of 45')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(onChange).toHaveBeenLastCalledWith(2)

  rerender(<Pagination page={3} pageSize={20} total={45} onChange={onChange} />)
  expect(screen.getByText('41 to 45 of 45')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()

  rerender(<Pagination page={9} pageSize={20} total={45} onChange={onChange} />)
  await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
  expect(onChange).toHaveBeenLastCalledWith(3)
})

test('a busy button cannot be pressed twice', async () => {
  const onClick = vi.fn()
  render(
    <Button busy onClick={onClick}>
      Save
    </Button>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onClick).not.toHaveBeenCalled()
})

test('a confirmation shows its error and can be cancelled', async () => {
  const onClose = vi.fn()
  render(
    <ConfirmDialog
      title="Deactivate?"
      confirmLabel="Deactivate"
      error="It failed"
      onConfirm={vi.fn()}
      onClose={onClose}
    >
      Checks will stop.
    </ConfirmDialog>,
  )
  expect(screen.getByRole('dialog', { name: 'Deactivate?' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('It failed')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalled()
})

test('demo data is labelled only when it is on', () => {
  const { rerender } = render(<DemoBanner show />)
  expect(screen.getByRole('complementary')).toHaveTextContent('not real monitoring results')
  rerender(<DemoBanner />)
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
})
