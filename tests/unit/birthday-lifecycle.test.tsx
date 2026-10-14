// Scripted API responses and jsdom only; hosted Storage is not exercised here.
const mocks = vi.hoisted(() => ({
  auth: { getUser: vi.fn() },
  from: vi.fn(),
  rpc: vi.fn(),
  storage: { from: vi.fn() },
  upload: vi.fn(),
  remove: vi.fn(),
  sign: vi.fn(),
}))

vi.mock('../../src/lib/supabase/client', () => ({ supabase: mocks }))
vi.mock('../../src/hooks/useStudyWorkspace', () => ({
  useStudyWorkspace: () => ({ data: null, status: 'ready' }),
}))

import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { BirthdayPage } from '../../src/features/birthday/BirthdayPage'
import {
  createMemory,
  deleteMemory,
  loadBirthdayContent,
  replaceMemoryImage,
} from '../../src/lib/data/birthday'

const USER = '00000000-0000-4000-8000-000000000010'
const MEMORY = '00000000-0000-4000-8000-000000000020'
const ASSET = '00000000-0000-4000-8000-000000000030'
const OBJECT = '00000000-0000-4000-8000-000000000040'
const OLD = '00000000-0000-4000-8000-000000000050'
const PATH = `${USER}/${OBJECT}.jpg`
const input = { title: 'Fixture memory', body: '', occurredOn: '2030-01-02' }
const memory = {
  id: MEMORY,
  user_id: USER,
  title: input.title,
  body: '',
  occurred_on: input.occurredOn,
  media_asset_id: null,
}
const asset = {
  id: ASSET,
  user_id: USER,
  purpose: 'personal',
  extension: 'jpg',
  storage_path: PATH,
}
const release = {
  configured: true,
  reveal_at: '2030-01-02T00:00:05.000Z',
  timezone: 'UTC',
  released: true,
}
const image = () => new File(['fixture'], 'image.jpg', { type: 'image/jpeg' })

function response(data: unknown, error: unknown = null) {
  const result = Promise.resolve({ data, error })
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnValue(result),
    maybeSingle: vi.fn().mockReturnValue(result),
    then: result.then.bind(result),
  }
}

function query(table: string, data: unknown, error: unknown = null) {
  const result = response(data, error)
  mocks.from.mockImplementationOnce((actual) => {
    expect(actual).toBe(table)
    return result
  })
  return result
}

function prepareImage(previous: string | null = null) {
  vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(ASSET).mockReturnValueOnce(OBJECT)
  query('memories', { media_asset_id: previous })
  query('media_assets', asset)
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.from.mockImplementation(() => {
    throw new Error('Unexpected data request')
  })
  mocks.auth.getUser.mockResolvedValue({ data: { user: { id: USER } }, error: null })
  mocks.rpc.mockResolvedValue({ data: release, error: null })
  mocks.storage.from.mockReturnValue({
    upload: mocks.upload,
    remove: mocks.remove,
    createSignedUrl: mocks.sign,
  })
  mocks.upload.mockResolvedValue({ error: null })
  mocks.remove.mockResolvedValue({ data: [{ name: PATH }], error: null })
  mocks.sign.mockResolvedValue({
    data: { signedUrl: 'https://example.test/image' },
    error: null,
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('birthday API lifecycle', () => {
  it('recovers a lost create response with the same ID and preserves its attachment', async () => {
    const lost = query('memories', null, { message: 'response lost after commit' })
    const retry = query('memories', null)
    const committed = { ...memory, media_asset_id: ASSET }
    query('memories', committed)
    await expect(createMemory(input, MEMORY)).rejects.toThrow('could not be created')
    await expect(createMemory(input, MEMORY)).resolves.toEqual(committed)
    for (const request of [lost, retry]) {
      expect(request.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ id: MEMORY, user_id: USER }),
        { onConflict: 'id', ignoreDuplicates: true },
      )
      expect(request.upsert.mock.calls[0][0]).not.toHaveProperty('media_asset_id')
    }
  })

  it('rejects mismatched retry content rather than overwriting a committed memory', async () => {
    query('memories', null)
    query('memories', memory)
    await expect(createMemory({ ...input, title: 'Changed' }, MEMORY)).rejects.toThrow(
      'earlier save already created',
    )
  })

  it('does not request content rows or signed URLs before server release', async () => {
    mocks.rpc.mockResolvedValue({ data: { ...release, released: false }, error: null })
    await expect(loadBirthdayContent()).rejects.toThrow('not available before')
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.sign).not.toHaveBeenCalled()
  })

  it.each(['error', 'empty', 'lost response', 'wrong object'])(
    'retains upload cleanup metadata when Storage removal returns %s',
    async (outcome) => {
      prepareImage()
      mocks.upload.mockResolvedValue({ error: new Error('upload failed') })
      query('memories', [])
      const metadata = query('media_assets', { id: ASSET })
      if (outcome === 'lost response')
        mocks.remove.mockRejectedValue(new Error('offline'))
      else
        mocks.remove.mockResolvedValue({
          data: outcome === 'wrong object' ? [{ name: 'different/path.jpg' }] : [],
          error: outcome === 'error' ? new Error('denied') : null,
        })
      await expect(replaceMemoryImage(MEMORY, image())).rejects.toThrow(
        'cleanup could not be confirmed',
      )
      expect(mocks.remove).toHaveBeenCalledWith([PATH])
      expect(metadata.delete).not.toHaveBeenCalled()
    },
  )

  it('removes failed-upload metadata only after acknowledged matching object removal', async () => {
    prepareImage()
    mocks.upload.mockResolvedValue({ error: new Error('upload failed') })
    query('memories', [])
    const metadata = query('media_assets', { id: ASSET })
    await expect(replaceMemoryImage(MEMORY, image())).rejects.toThrow('upload failed')
    expect(metadata.delete).toHaveBeenCalledOnce()
    expect(mocks.remove.mock.invocationCallOrder[0]).toBeLessThan(
      metadata.delete.mock.invocationCallOrder[0],
    )
  })

  it('retains metadata if the upload throws with an unknown outcome', async () => {
    prepareImage()
    mocks.upload.mockRejectedValue(new Error('response lost'))
    await expect(replaceMemoryImage(MEMORY, image())).rejects.toThrow(
      'metadata has been kept',
    )
    expect(mocks.from).toHaveBeenCalledTimes(2)
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it.each(['returned', 'thrown'])(
    'keeps both images on a %s ambiguous link failure',
    async (kind) => {
      prepareImage(OLD)
      const link = query('memories', null, { code: 'transport_error' })
      if (kind === 'thrown') link.maybeSingle.mockRejectedValue(new Error('offline'))
      await expect(replaceMemoryImage(MEMORY, image())).rejects.toThrow(
        'Both images have been kept',
      )
      expect(link.eq).toHaveBeenCalledWith('media_asset_id', OLD)
      expect(mocks.from).toHaveBeenCalledTimes(3)
      expect(mocks.remove).not.toHaveBeenCalled()
    },
  )

  it('treats zero-row linking as failure and keeps metadata when cleanup is unconfirmed', async () => {
    prepareImage()
    const link = query('memories', null)
    query('memories', [])
    const metadata = query('media_assets', { id: ASSET })
    mocks.remove.mockResolvedValue({ data: [], error: null })
    await expect(replaceMemoryImage(MEMORY, image())).rejects.toThrow(
      'cleanup could not be confirmed',
    )
    expect(link.is).toHaveBeenCalledWith('media_asset_id', null)
    expect(metadata.delete).not.toHaveBeenCalled()
  })

  it('reports old-image cleanup failure separately from a successful replacement', async () => {
    prepareImage(OLD)
    query('memories', { id: MEMORY })
    const previous = query('media_assets', { storage_path: `${USER}/${OLD}.jpg` })
    query('memories', [])
    mocks.remove.mockRejectedValue(new Error('response lost'))
    await expect(replaceMemoryImage(MEMORY, image())).resolves.toMatchObject({
      cleanupPending: true,
    })
    expect(previous.eq).toHaveBeenCalledWith('id', OLD)
    expect(mocks.remove).toHaveBeenCalledWith([`${USER}/${OLD}.jpg`])
    expect(mocks.from).toHaveBeenCalledTimes(5)
  })

  it('preserves an old image still referenced by another memory', async () => {
    prepareImage(OLD)
    query('memories', { id: MEMORY })
    query('media_assets', { storage_path: `${USER}/${OLD}.jpg` })
    query('memories', [{ id: 'another-memory' }])
    await expect(replaceMemoryImage(MEMORY, image())).resolves.toMatchObject({
      cleanupPending: false,
    })
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('treats zero-row metadata deletion as failure after Storage removal', async () => {
    query('memories', { media_asset_id: ASSET })
    query('media_assets', asset)
    query('memories', [])
    const metadata = query('media_assets', null)
    await expect(deleteMemory(MEMORY)).rejects.toThrow('metadata could not be removed')
    expect(metadata.single).toHaveBeenCalledOnce()
    expect(mocks.from).toHaveBeenCalledTimes(4)
  })

  it('treats zero-row memory deletion as failure', async () => {
    query('memories', memory)
    query('memories', null)
    await expect(deleteMemory(MEMORY)).rejects.toThrow('could not be deleted')
  })
})

describe('birthday page boundaries and keyboard access', () => {
  it('updates seconds locally without unlocking or fetching content when the clock reaches zero', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-01-02T00:00:00Z'))
    mocks.rpc.mockResolvedValue({ data: { ...release, released: false }, error: null })
    await act(async () => {
      render(
        <MemoryRouter>
          <BirthdayPage />
        </MemoryRouter>,
      )
    })
    const timer = screen.getByRole('timer', { name: 'Birthday countdown' })
    const seconds = within(timer).getByText('Seconds').parentElement
    expect(seconds).toHaveTextContent('05')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(seconds).toHaveTextContent('04')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(seconds).toHaveTextContent('00')
    expect(screen.queryByRole('button', { name: /Open your letter/ })).toBeNull()
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.sign).not.toHaveBeenCalled()
  })

  it('waits for opening, traps lightbox tabs in both directions and restores focus on Escape', async () => {
    mocks.from.mockImplementation((table) =>
      response(
        table === 'letters'
          ? []
          : table === 'memories'
            ? [{ ...memory, media_asset_id: ASSET }]
            : [asset],
      ),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <BirthdayPage />
      </MemoryRouter>,
    )
    const open = await screen.findByRole('button', { name: /Open your letter/ })
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.sign).not.toHaveBeenCalled()
    await user.click(open)
    const trigger = await screen.findByRole('button', { name: input.title })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Full-size memory image' })
    const previous = within(dialog).getByRole('button', { name: 'Previous image' })
    const close = within(dialog).getByRole('button', { name: 'Close full-size image' })
    expect(dialog).toHaveFocus()
    await user.tab({ shift: true })
    expect(close).toHaveFocus()
    await user.tab()
    expect(previous).toHaveFocus()
    await user.tab({ shift: true })
    expect(close).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Full-size memory image' })).toBeNull()
    expect(trigger).toHaveFocus()
  })
})
