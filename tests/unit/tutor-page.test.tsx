import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'

import { TutorPage } from '../../src/features/tutor/TutorPage'

const { requestTutor, searchPubMed, fetchPubMedAbstract } = vi.hoisted(() => ({
  requestTutor: vi.fn(),
  searchPubMed: vi.fn(),
  fetchPubMedAbstract: vi.fn(),
}))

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

vi.mock('../../src/lib/data/search', () => ({
  searchPubMed,
  fetchPubMedAbstract,
}))

function LocationSearchProbe() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

describe('tutor page', () => {
  beforeEach(() => {
    requestTutor.mockReset()
    searchPubMed.mockReset()
    fetchPubMedAbstract.mockReset()
    searchPubMed.mockResolvedValue([
      {
        id: 'pubmed:123456',
        pmid: '123456',
        title: 'Cardiac action potential',
        detail: 'Example author · Medical Journal',
        year: '2026',
        freeFullText: false,
        href: 'https://pubmed.ncbi.nlm.nih.gov/123456/',
      },
    ])
    fetchPubMedAbstract.mockResolvedValue({
      pmid: '123456',
      title: 'Cardiac action potential',
      text: 'The cardiac action potential differs between pacemaker and contractile cells.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/123456/',
    })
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

  it('receives a selected anatomy-library source and beginner prompt from the 3D atlas', async () => {
    const sourceText =
      'Origin: supraglenoid tubercle. Insertion: radial tuberosity. Action: elbow flexion and supination.'
    renderTutor(
      `/app/ai-tutor?sourceTitle=${encodeURIComponent('Biceps brachii muscle reference')}&sourceText=${encodeURIComponent(sourceText)}&sourceUrl=${encodeURIComponent('https://anatomyatlas3d.app/muscles/biceps-brachii/')}&prompt=${encodeURIComponent('Teach me biceps brachii from beginner level.')}`,
    )

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Tutor message' })).toHaveValue(
        'Teach me biceps brachii from beginner level.',
      )
    })
    expect(screen.getByLabelText('Optional supplied study material')).toHaveValue(
      sourceText,
    )
    expect(screen.getByText('Source attached as [S1]')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Biceps brachii muscle reference' }),
    ).toHaveAttribute('href', 'https://anatomyatlas3d.app/muscles/biceps-brachii/')
    expect(requestTutor).not.toHaveBeenCalled()
  })

  it('receives a private ebook chapter through router state without putting its text in the URL', async () => {
    const excerpt = 'The cardiac cycle includes systole and diastole.'
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/app/ai-tutor',
            state: {
              sourceTitle: 'Private ebook — Cardiac cycle',
              sourceText: excerpt,
              prompt: 'Explain the cardiac cycle simply.',
            },
          },
        ]}
      >
        <TutorPage />
        <LocationSearchProbe />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Tutor message' })).toHaveValue(
        'Explain the cardiac cycle simply.',
      )
    })
    expect(screen.getByLabelText('Optional supplied study material')).toHaveValue(
      excerpt,
    )
    expect(screen.getByText('Source attached as [S1]')).toBeInTheDocument()
    expect(screen.getByText(/private library excerpt/i)).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('')
    expect(requestTutor).not.toHaveBeenCalled()
  })

  it('searches the medical library and attaches a selected PubMed abstract to tutor context', async () => {
    const user = userEvent.setup()
    renderTutor()

    await user.type(
      screen.getByRole('textbox', { name: 'PubMed topic' }),
      'cardiac action potential',
    )
    await user.click(screen.getByRole('button', { name: /search pubmed/i }))

    expect(searchPubMed).toHaveBeenCalledWith('cardiac action potential')
    expect(await screen.findByText('Cardiac action potential')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /attach abstract/i }))

    expect(fetchPubMedAbstract).toHaveBeenCalledWith('123456')
    expect(screen.getByText('Source attached as [S1]')).toBeInTheDocument()
    expect(screen.getByLabelText('Optional supplied study material')).toHaveValue(
      'The cardiac action potential differs between pacemaker and contractile cells.',
    )
    expect(requestTutor).not.toHaveBeenCalled()
  })
})
