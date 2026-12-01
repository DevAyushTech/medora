import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { mockGetDocument, mockPdf, mockPage } = vi.hoisted(() => {
  const mockPage = {
    getViewport: vi.fn(() => ({ width: 600, height: 800 })),
    render: vi.fn(() => ({ promise: Promise.resolve() })),
    getTextContent: vi.fn(async () => ({
      items: [{ str: 'The myocardium is the muscular tissue of the heart.' }],
    })),
  }
  const mockPdf = {
    numPages: 1,
    getPage: vi.fn(async () => mockPage),
  }
  return { mockGetDocument: vi.fn(), mockPdf, mockPage }
})

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: mockGetDocument,
}))

import { PdfReader } from '../../src/features/notes/components/PdfReader'

describe('MEDORA private PDF reader', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a PDF page and searches its embedded text locally', async () => {
    const user = userEvent.setup()
    mockGetDocument.mockReturnValue({
      promise: Promise.resolve(mockPdf),
      destroy: vi.fn(),
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      {} as CanvasRenderingContext2D,
    )

    render(
      <PdfReader
        fileName="cardiology-notes.pdf"
        onClose={vi.fn()}
        url="https://example.supabase.co/storage/v1/object/sign/private-media/file.pdf?token=test"
      />,
    )

    expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument()
    await user.type(
      screen.getByRole('textbox', { name: 'Search PDF text' }),
      'myocardium',
    )
    await user.click(screen.getByRole('button', { name: 'Search within PDF' }))

    expect(await screen.findByText('1 matching pages')).toBeInTheDocument()
    expect(screen.getByText(/muscular tissue of the heart/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /page 1/i })).toBeInTheDocument()
    expect(mockPage.getTextContent).toHaveBeenCalledOnce()
  })
})
