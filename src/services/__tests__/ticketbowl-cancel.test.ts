import { expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  resolveFields: vi.fn(),
  fetchPackages: vi.fn(),
  upsert: vi.fn(async () => ({ error: null })),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => ({ upsert: mocks.upsert })) },
}))
vi.mock('../openproject', () => ({
  resolveAllCustomFieldIds: mocks.resolveFields,
  fetchAllWorkPackages: mocks.fetchPackages,
}))

import { syncTicketBowlData } from '../ticketbowl-service'

it('stops a direct sync when its work package request is aborted', async () => {
  const controller = new AbortController()
  mocks.resolveFields.mockResolvedValue({ testingStatus: 14 })
  mocks.fetchPackages.mockImplementation((_config, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
  }))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})

  try {
    const resultPromise = syncTicketBowlData(
      { openproject_url: 'https://example.test', openproject_api_key: 'key' },
      'project-1', null, null, undefined, { abortSignal: controller.signal }
    )
    await vi.waitFor(() => expect(mocks.fetchPackages).toHaveBeenCalledOnce())
    expect(mocks.fetchPackages.mock.calls[0][1].signal).toBe(controller.signal)

    controller.abort()
    const result = await resultPromise
    expect(result).toMatchObject({ success: false, message: 'Synchronization was cancelled', totalSynced: 0 })
    expect(mocks.upsert).toHaveBeenCalledOnce()
  } finally {
    log.mockRestore()
  }
})
