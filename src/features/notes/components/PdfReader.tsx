import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  LoaderCircle,
  Search,
  X,
} from 'lucide-react'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

import { Button } from '../../../components/ui/Button'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type PdfDocument = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>

type SearchHit = {
  page: number
  snippet: string
  matches: number
}

export function PdfReader({
  fileName,
  url,
  onClose,
}: {
  fileName: string
  url: string
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [document, setDocument] = useState<PdfDocument | null>(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageCount, setPageCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [rendering, setRendering] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchHits, setSearchHits] = useState<SearchHit[]>([])
  const [searchError, setSearchError] = useState('')

  useEffect(() => {
    let active = true
    const loadingTask = pdfjs.getDocument({ url, withCredentials: false })
    void loadingTask.promise
      .then((pdf) => {
        if (!active) return
        setDocument(pdf)
        setPageCount(pdf.numPages)
        setPageNumber(1)
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(
          cause instanceof Error ? cause.message : 'This PDF could not be opened.',
        )
        setLoading(false)
      })
    return () => {
      active = false
      void loadingTask.destroy()
    }
  }, [url])

  useEffect(() => {
    if (!document || !canvasRef.current) return
    let active = true
    setRendering(true)
    void document
      .getPage(pageNumber)
      .then(async (page) => {
        if (!active || !canvasRef.current) return
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
        const viewport = page.getViewport({ scale: 1.2 })
        const canvas = canvasRef.current
        const context = canvas.getContext('2d')
        if (!context)
          throw new Error('Your browser could not create a PDF drawing surface.')
        canvas.width = Math.floor(viewport.width * pixelRatio)
        canvas.height = Math.floor(viewport.height * pixelRatio)
        canvas.style.width = `${viewport.width}px`
        canvas.style.maxWidth = '100%'
        canvas.style.height = 'auto'
        await page.render({
          canvas,
          canvasContext: context,
          viewport: page.getViewport({ scale: 1.2 * pixelRatio }),
        }).promise
        if (active) setRendering(false)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'This PDF page could not be rendered.',
        )
        setRendering(false)
      })
    return () => {
      active = false
    }
  }, [document, pageNumber])

  async function searchDocument() {
    if (!document || query.trim().length < 2) {
      setSearchError('Enter at least two characters to search the document.')
      setSearchHits([])
      return
    }
    setSearching(true)
    setSearchError('')
    setSearchHits([])
    const needle = query.trim().toLocaleLowerCase()
    const hits: SearchHit[] = []
    try {
      for (let page = 1; page <= document.numPages; page += 1) {
        const content = await (await document.getPage(page)).getTextContent()
        const text = (content.items as Array<{ str?: string }>)
          .map((item) => item.str ?? '')
          .join(' ')
        const normalized = text.toLocaleLowerCase()
        const first = normalized.indexOf(needle)
        if (first < 0) continue
        let matches = 0
        let offset = first
        while (offset >= 0) {
          matches += 1
          offset = normalized.indexOf(needle, offset + needle.length)
        }
        const start = Math.max(0, first - 90)
        const end = Math.min(text.length, first + needle.length + 120)
        hits.push({
          page,
          snippet: `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${end < text.length ? '…' : ''}`,
          matches,
        })
      }
      setSearchHits(hits)
      if (hits.length === 0)
        setSearchError(
          'No matching text was found. This may be a scanned PDF without a text layer.',
        )
    } catch (cause) {
      setSearchError(
        cause instanceof Error ? cause.message : 'The PDF could not be searched.',
      )
    } finally {
      setSearching(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#192c32]/95 p-2 text-white backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`PDF reader: ${fileName}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-2 py-3 sm:px-4">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-soft-teal">
            MEDORA document reader
          </p>
          <h2 className="mt-1 truncate text-sm font-semibold sm:text-base">
            {fileName}
          </h2>
        </div>
        <Button onClick={onClose} variant="secondary">
          <X className="size-4" /> Close reader
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 gap-3 overflow-hidden pt-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-[#31474d]">
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-white/10 px-3 py-2">
            <Button
              disabled={pageNumber <= 1 || loading}
              onClick={() => setPageNumber((page) => Math.max(1, page - 1))}
              variant="secondary"
            >
              <ChevronLeft className="size-4" /> Previous
            </Button>
            <span className="min-w-24 text-center text-xs tabular-nums text-white/80">
              {pageCount ? `Page ${pageNumber} of ${pageCount}` : 'Loading pages'}
            </span>
            <Button
              disabled={pageNumber >= pageCount || loading}
              onClick={() => setPageNumber((page) => Math.min(pageCount, page + 1))}
              variant="secondary"
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto p-3 sm:p-5">
            {loading ? (
              <div className="flex items-center gap-2 py-16 text-sm text-white/75">
                <LoaderCircle className="size-4 animate-spin" /> Opening your PDF…
              </div>
            ) : null}
            {error ? (
              <p
                role="alert"
                className="max-w-xl rounded-xl bg-red-950/50 p-4 text-sm text-red-100"
              >
                {error}
              </p>
            ) : null}
            <div className="relative min-h-24 max-w-full rounded bg-white shadow-2xl">
              {rendering ? (
                <div className="absolute inset-0 z-10 grid place-items-center bg-white/75 text-xs text-clinical-navy">
                  <LoaderCircle className="size-5 animate-spin" />
                </div>
              ) : null}
              <canvas
                ref={canvasRef}
                aria-label={`PDF page ${pageNumber}`}
                className="block max-w-full"
              />
            </div>
          </div>
        </section>

        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 text-ink">
          <div>
            <h3 className="font-semibold text-clinical-navy">Find text in this PDF</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Search runs in your browser against the document text. Your search words
              and private file are not sent to a search provider.
            </p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              void searchDocument()
            }}
          >
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search this document…"
              aria-label="Search PDF text"
              className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-muted-teal focus:ring-2 focus:ring-muted-teal/15"
            />
            <Button
              aria-label="Search within PDF"
              disabled={searching || loading}
              type="submit"
            >
              <Search className="size-4" />
            </Button>
          </form>
          {searching ? (
            <p className="flex items-center gap-2 text-xs text-ink-muted">
              <LoaderCircle className="size-4 animate-spin" /> Searching {pageCount}{' '}
              pages…
            </p>
          ) : null}
          {searchError ? (
            <p
              role="status"
              className="rounded-xl bg-warm-ivory p-3 text-xs leading-relaxed text-ink-muted"
            >
              {searchError}
            </p>
          ) : null}
          {searchHits.length ? (
            <div className="min-h-0 space-y-2 overflow-y-auto">
              <p className="text-xs font-semibold text-clinical-navy">
                {searchHits.length} matching pages
              </p>
              {searchHits.map((hit) => (
                <button
                  key={hit.page}
                  type="button"
                  onClick={() => setPageNumber(hit.page)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${pageNumber === hit.page ? 'border-muted-teal bg-soft-teal/60' : 'border-border hover:bg-warm-ivory'}`}
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-semibold text-clinical-navy">
                    <span>Page {hit.page}</span>
                    <span>
                      {hit.matches} match{hit.matches === 1 ? '' : 'es'}
                    </span>
                  </span>
                  <span className="mt-2 block text-xs leading-relaxed text-ink-muted">
                    {hit.snippet}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="mt-auto flex items-start gap-2 border-t border-border pt-3 text-[0.7rem] leading-relaxed text-ink-muted">
            <FileSearch className="mt-0.5 size-4 shrink-0 text-muted-teal" />
            <p>
              Scanned pages without embedded text need OCR before they can be searched.
              Use the document’s original publisher/source for citation and rights
              information.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
