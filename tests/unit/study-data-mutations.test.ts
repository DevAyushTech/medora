const mocks = vi.hoisted(() => ({
  auth: { getUser: vi.fn() },
  from: vi.fn(),
}))

vi.mock('../../src/lib/supabase/client', () => ({
  supabase: mocks,
}))

import { createSubject, updateSubject } from '../../src/lib/data/study'

const userId = '00000000-0000-4000-8000-000000000010'
const subjectId = '00000000-0000-4000-8000-000000000020'
const validSubject = {
  name: 'Anatomy',
  description: '',
  color: 'sage' as const,
  position: 0,
}

describe('study data mutations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.getUser.mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    })
  })

  it('gets ownership from the verified auth session instead of form input', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: subjectId }, error: null })
    const insert = vi.fn().mockReturnValue({ select: () => ({ single }) })
    mocks.from.mockReturnValue({ insert })

    await createSubject(validSubject)

    expect(insert).toHaveBeenCalledWith({
      user_id: userId,
      name: 'Anatomy',
      description: '',
      color: 'sage',
      position: 0,
    })
  })

  it('validates malformed subject input before a mutation can be attempted', async () => {
    await expect(
      createSubject({ name: '', description: '', color: 'sage', position: 0 }),
    ).rejects.toThrow('Enter a subject name.')
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('surfaces a safe update failure from the data layer', async () => {
    const single = vi
      .fn()
      .mockResolvedValue({ data: null, error: new Error('database detail') })
    const update = vi
      .fn()
      .mockReturnValue({ eq: () => ({ select: () => ({ single }) }) })
    mocks.from.mockReturnValue({ update })

    await expect(updateSubject(subjectId, validSubject)).rejects.toThrow(
      'Subject could not be updated.',
    )
  })
})
