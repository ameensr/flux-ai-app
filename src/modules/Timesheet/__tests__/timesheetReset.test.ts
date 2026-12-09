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

describe('saved TASK ID mappings', () => {
  it('does not reuse an incompatible legacy mapping in a new timesheet', () => {
    useTimesheetStore.setState({
      taskMappings: [],
      savedTaskIdMappings: new Map([['legacy', 'BUG_2255'], ['valid', 'CR_0022']]),
    })
    expect(useTimesheetStore.getState().getTaskIdMap()).toEqual(new Map([['valid', 'CR_0022']]))
    expect(useTimesheetStore.getState().savedTaskIdMappings.get('legacy')).toBe('BUG_2255')
  })

  it('keeps an invalid edit in the current draft state without saving it for reuse', () => {
    useTimesheetStore.setState({
      taskMappings: [{ mappingKey: 'ticket', userTaskId: '' } as any],
      entries: [{ mappingKey: 'ticket', taskId: '' } as any],
      savedTaskIdMappings: new Map(),
    })
    useTimesheetStore.getState().updateTaskMapping('ticket', 'CR-2255')
    const state = useTimesheetStore.getState()
    expect(state.taskMappings[0].userTaskId).toBe('CR-2255')
    expect(state.entries[0].taskId).toBe('CR-2255')
    expect(state.savedTaskIdMappings.has('ticket')).toBe(false)
  })
})
