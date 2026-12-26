import { expect, test, vi } from 'vitest'

test('a request without a mock is blocked, not sent to the network', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const error: Error = await fetch('http://127.0.0.1:59999/unmocked').then(
    () => expect.fail('The request was answered'),
    (reason) => reason,
  )
  expect(String(error.cause ?? error)).toContain('[MSW]')
  log.mockRestore()
})
