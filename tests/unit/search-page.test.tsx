import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { searchBookshelf, searchPubMed, searchMyWorkspace } = vi.hoisted(() => ({
  searchBookshelf: vi.fn(),
  searchPubMed: vi.fn(),
  searchMyWorkspace: vi.fn(),
}))

vi.mock('../../src/lib/data/search', () => ({
  searchBookshelf,
  searchPubMed,
  searchMyWorkspace,
}))

import { SearchPage } from '../../src/features/search/SearchPage'

describe('MEDORA unified search page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    searchBookshelf.mockResolvedValue([
      {
        id: 'bookshelf:1',
        title: 'Introduction to Anatomy',
        detail: 'Anatomy & Physiology · Chapter',
        year: '2024',
        href: 'https://www.ncbi.nlm.nih.gov/books/NBK123/',
      },
    ])
    searchPubMed.mockResolvedValue([])
    searchMyWorkspace.mockResolvedValue([])
  })

  it('lets a beginner search the NCBI Bookshelf from inside MEDORA', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /books & chapters/i }))
    await user.type(screen.getByLabelText('What do you want to learn?'), 'anatomy')
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    expect(searchBookshelf).toHaveBeenCalledWith('anatomy')
    expect(
      await screen.findByRole('heading', { name: 'NCBI Bookshelf' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Introduction to Anatomy')).toBeInTheDocument()
    expect(screen.getByText('Anatomy & Physiology · Chapter')).toBeInTheDocument()
    expect(screen.getByText(/your search words are sent to NCBI/i)).toBeInTheDocument()
  })
})
