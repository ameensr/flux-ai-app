import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const state = { deleteError: null as Error | null }
  const query = {
    eq: vi.fn(),
    then: (resolve: (value: { error: Error | null }) => void) => resolve({ error: state.deleteError }),
  }
  query.eq.mockReturnValue(query)
  return {
    state,
    query,
    delete: vi.fn(() => query),
    from: vi.fn(),
    getUser: vi.fn(async () => ({ data: { user: { id: 'user-1' } } })),
  }
})

mocks.from.mockReturnValue({ delete: mocks.delete })

vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getUser: mocks.getUser }, from: mocks.from },
}))
vi.mock('zustand/middleware', () => ({ persist: (initializer: unknown) => initializer }))

import { useTimesheetStore } from '../store'

describe('Timesheet Reset All Data', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.state.deleteError = null
    useTimesheetStore.setState({
      drafts: [{ id: 'draft-1' } as any],
      employeeId: 'EMP-1',
      savedTaskIdMappings: new Map([['ticket-1', 'task-1']]),
    })
  })

  it('deletes the signed-in user’s database drafts before clearing local data', async () => {
    await useTimesheetStore.getState().resetAllData()

    expect(mocks.from).toHaveBeenCalledWith('timesheet_drafts')
    expect(mocks.query.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(useTimesheetStore.getState()).toMatchObject({ drafts: [], employeeId: '' })
    expect(useTimesheetStore.getState().savedTaskIdMappings.size).toBe(0)
  })

  it('keeps local drafts when database deletion fails', async () => {
    mocks.state.deleteError = new Error('Database unavailable')

    await expect(useTimesheetStore.getState().resetAllData()).rejects.toThrow('Database unavailable')
    expect(useTimesheetStore.getState().drafts).toHaveLength(1)
    expect(useTimesheetStore.getState().employeeId).toBe('EMP-1')
  })
})
