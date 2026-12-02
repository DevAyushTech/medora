import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  LoaderCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button } from '../../../components/ui/Button'
import {
  loadEpubArchive,
  readEpubChapter,
  searchEpubArchive,
  type EpubArchive,
  type EpubSearchHit,
} from '../../../lib/epub'

type EpubReaderProps = {
  fileName: string
  url: string
  onClose: () => void
}

export function EpubReader({ fileName, url, onClose }: EpubReaderProps) {
  const navigate = useNavigate()
  const [archive, setArchive] = useState<EpubArchive | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [srcDoc, setSrcDoc] = useState('')
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<EpubSearchHit[]>([])
  const [loading, setLoading] = useState(true)
  const [chapterLoading, setChapterLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      setLoading(true)
      setError('')
    })
    void loadEpubArchive(url, controller.signal)
      .then((book) => {
        if (controller.signal.aborted) return
        setArchive(book)
        setActiveIndex(0)
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(
          cause instanceof Error ? cause.message : 'This ebook could not be opened.',
        )
        setLoading(false)
      })
    return () => controller.abort()
  }, [url])

  useEffect(() => {
    if (!archive) return
    const chapter = archive.chapters[activeIndex]
    if (!chapter) return
    let active = true
    queueMicrotask(() => {
      if (active) setChapterLoading(true)
    })
    void readEpubChapter(archive, chapter)
      .then((html) => {
        if (!active) return
        setSrcDoc(html)
        setChapterLoading(false)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'This ebook chapter could not be read.',
        )
        setChapterLoading(false)
      })
    return () => {
      active = false
    }
  }, [archive, activeIndex])

  async function runSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!archive || query.trim().length < 2) return
    setSearching(true)
    setError('')
    try {
      setHits(await searchEpubArchive(archive, query))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The ebook search could not be completed.',
      )
    } finally {
      setSearching(false)
    }
  }

  const activeChapter = archive?.chapters[activeIndex]

  function studyChapterWithTutor() {
    if (!srcDoc || !activeChapter || !archive) return
    const document = new DOMParser().parseFromString(srcDoc, 'text/html')
    const chapterText = (document.body?.textContent ?? '')
      .replaceAll(String.fromCharCode(10), ' ')
      .replaceAll(String.fromCharCode(13), ' ')
      .replaceAll(String.fromCharCode(9), ' ')
      .split(' ')
      .filter(Boolean)
      .join(' ')
      .slice(0, 8000)
    if (!chapterText) return
    const sourceTitle = `${archive.title} — ${activeChapter.title}`
    navigate('/app/tutor', {
      state: {
        sourceTitle,
        sourceText: chapterText,
        prompt: `Teach me the key ideas in ${activeChapter.title} from beginner level. Explain important terms and mechanisms, then give me a short recall quiz.`,
      },
    })
  }

  return (
    <div
      aria-label={`EPUB reader: ${fileName}`}
      aria-modal="true"
      className="fixed inset-0 z-[70] flex flex-col bg-[#f5f4ef] text-clinical-navy"
      role="dialog"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-4 py-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft-teal text-muted-teal">
            <BookOpen className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {archive?.title ?? fileName}
            </p>
            <p className="truncate text-xs text-ink-muted">{fileName}</p>
          </div>
        </div>
        <Button onClick={onClose} variant="secondary">
          <X className="size-4" /> Close reader
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(15rem,21rem)_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b border-border bg-white lg:border-b-0 lg:border-r">
          <form className="space-y-2 border-b border-border p-4" onSubmit={runSearch}>
            <label
              className="block text-xs font-semibold uppercase tracking-wide text-ink-muted"
              htmlFor="epub-search"
            >
              Search this entire book
            </label>
            <div className="flex gap-2">
              <input
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-white px-3 text-sm outline-none transition focus:border-muted-teal focus:ring-2 focus:ring-muted-teal/15"
                id="epub-search"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a word or topic…"
                value={query}
              />
              <Button
                disabled={!archive || searching || query.trim().length < 2}
                type="submit"
              >
                {searching ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
                <span className="sr-only">Search book</span>
              </Button>
            </div>
            <p className="text-[0.7rem] leading-relaxed text-ink-muted">
              Search runs locally inside the ebook. Its text is not sent to an external
              search service. The Tutor receives only the current chapter excerpt (up to
              8,000 characters) if you choose Study with AI Tutor and then send a
              question.
            </p>
          </form>

          {hits.length ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <div className="mb-2 flex items-center justify-between px-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Search results
                </h2>
                <span className="text-xs text-ink-muted">{hits.length}</span>
              </div>
              <div className="space-y-1">
                {hits.map((hit) => (
                  <button
                    className={`w-full rounded-xl p-3 text-left transition-colors hover:bg-warm-ivory ${activeIndex === hit.chapterIndex ? 'bg-soft-teal' : ''}`}
                    key={`${hit.chapterIndex}-${hit.title}`}
                    onClick={() => setActiveIndex(hit.chapterIndex)}
                    type="button"
                  >
                    <span className="block text-sm font-semibold">{hit.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                      {hit.snippet}
                    </span>
                    <span className="mt-2 block text-[0.68rem] text-muted-teal">
                      {hit.matches} matches in this chapter
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Contents
              </h2>
              {loading ? (
                <p className="px-2 py-3 text-sm text-ink-muted">
                  Reading the ebook contents…
                </p>
              ) : (
                <div className="space-y-1">
                  {archive?.chapters.map((chapter) => (
                    <button
                      aria-current={activeIndex === chapter.index ? 'page' : undefined}
                      className={`w-full rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-warm-ivory ${activeIndex === chapter.index ? 'bg-soft-teal font-semibold' : 'text-ink-muted'}`}
                      key={chapter.id}
                      onClick={() => setActiveIndex(chapter.index)}
                      type="button"
                    >
                      {chapter.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>

        <main className="flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white/80 px-4 py-3 sm:px-7">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {activeChapter?.title ?? 'Preparing your book'}
              </p>
              <p className="text-xs text-ink-muted">
                {archive
                  ? `Chapter ${activeIndex + 1} of ${archive.chapters.length}`
                  : 'Private library'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!archive || !srcDoc || chapterLoading}
                onClick={studyChapterWithTutor}
                variant="primary"
              >
                <Sparkles className="size-4" /> Study with AI Tutor
              </Button>
              <Button
                disabled={!archive || activeIndex === 0 || chapterLoading}
                onClick={() => setActiveIndex((value) => Math.max(0, value - 1))}
                variant="secondary"
              >
                <ArrowLeft className="size-4" /> Previous
              </Button>
              <Button
                disabled={
                  !archive ||
                  activeIndex >= archive.chapters.length - 1 ||
                  chapterLoading
                }
                onClick={() => {
                  if (!archive) return
                  setActiveIndex((value) =>
                    Math.min(archive.chapters.length - 1, value + 1),
                  )
                }}
                variant="secondary"
              >
                Next <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>

          {error ? (
            <div
              className="m-4 rounded-xl border border-red-800/20 bg-red-50 p-3 text-sm text-red-900"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          {loading || chapterLoading ? (
            <div className="flex flex-1 items-center justify-center gap-3 text-sm text-ink-muted">
              <LoaderCircle className="size-5 animate-spin" />
              {loading ? 'Opening your ebook…' : 'Loading chapter…'}
            </div>
          ) : srcDoc ? (
            <iframe
              className="min-h-0 flex-1 border-0 bg-white"
              sandbox=""
              srcDoc={srcDoc}
              title={activeChapter?.title ?? 'Ebook chapter'}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-ink-muted">
              This ebook has no readable chapter to display.
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
