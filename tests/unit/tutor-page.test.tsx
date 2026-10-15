import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { TutorPage } from '../../src/features/tutor/TutorPage'

const { requestTutor } = vi.hoisted(() => ({ requestTutor: vi.fn() }))

vi.mock('../../src/hooks/useStudyWorkspace', () => ({
  useStudyWorkspace: () => ({
    data: {
      profile: { id: '11111111-1111-4111-8111-111111111111', display_name: '' },
      preferences: {
        timezone: 'UTC',
        date_format: 'long',
        week_start: 1,
      },
      subjects: [],
      topics: [],
      tasks: [],
    },
    error: '',
    reload: vi.fn(),
    status: 'ready',
  }),
}))

vi.mock('../../src/lib/data/tutor', () => ({
  requestTutor,
  tutorErrorMessage: (cause: unknown) =>
    cause instanceof Error ? cause.message : 'Tutor error',
  TutorRequestError: class TutorRequestError extends Error {
    code = 'TUTOR_UNAVAILABLE'
    retryable = false
  },
}))

vi.mock('../../src/lib/data/revision', () => ({
  createFlashcard: vi.fn(),
}))

describe('tutor page', () => {
  beforeEach(() => {
    requestTutor.mockReset()
  })

  function renderTutor(initialEntry = '/app/ai-tutor') {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <TutorPage />
      </MemoryRouter>,
    )
  }

  it('starts with an accessible session-only composer and safety guidance', async () => {
    renderTutor()
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Study it until it makes sense.' }),
      ).toBeInTheDocument(),
    )
    expect(screen.getByRole('textbox', { name: 'Tutor message' })).toBeInTheDocument()
    expect(
      screen.getByText('Session-only history · not stored by MEDORA'),
    ).toBeInTheDocument()
    expect(screen.getByText(/Do not share patient names/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('fills a starter prompt without submitting it', async () => {
    const user = userEvent.setup()
    renderTutor()
    await user.click(
      screen.getByRole('button', { name: /Explain a difficult concept/ }),
    )
    expect(screen.getByRole('textbox', { name: 'Tutor message' })).toHaveValue(
      'Explain this concept from first principles and connect the mechanism to the key terms I should remember.',
    )
    expect(requestTutor).not.toHaveBeenCalled()
  })
})
