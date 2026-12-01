import { BookOpen, ExternalLink, FileSearch, Search, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import {
  searchBookshelf,
  searchPubMed,
  searchMyWorkspace,
  type BookshelfSearchResult,
  type ResearchSearchResult,
  type WorkspaceSearchResult,
} from '../../lib/data/search'

type SearchMode = 'workspace' | 'research' | 'books'

const examples = ['Brachial plexus', 'Cardiac cycle', 'Cell membrane', 'Histology']

export function SearchPage() {
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [mode, setMode] = useState<SearchMode>(() => {
    const requested = searchParams.get('mode')
    return requested === 'books' || requested === 'research' ? requested : 'workspace'
  })
  const [workspaceResults, setWorkspaceResults] = useState<WorkspaceSearchResult[]>([])
  const [researchResults, setResearchResults] = useState<ResearchSearchResult[]>([])
  const [bookshelfResults, setBookshelfResults] = useState<BookshelfSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = query.trim()
    if (value.length < 2) {
      setError('Type at least two characters to search.')
      return
    }
    setError('')
    setLoading(true)
    setSearched(true)
    try {
      if (mode === 'workspace') {
        setWorkspaceResults(await searchMyWorkspace(value))
      } else if (mode === 'research') {
        setResearchResults(await searchPubMed(value))
      } else {
        setBookshelfResults(await searchBookshelf(value))
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Search could not be completed. Check your connection and try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-7">
      <PageHeading
        description="Find a topic, your saved study material, project writing, or medical research without losing your place in MEDORA."
        eyebrow="Your learning search"
        title="Find what you need."
      />

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Search source">
            <Button
              aria-pressed={mode === 'workspace'}
              disabled={loading}
              onClick={() => {
                setMode('workspace')
                setSearched(false)
                setError('')
              }}
              variant={mode === 'workspace' ? 'primary' : 'secondary'}
            >
              <Search className="size-4" /> My MEDORA
            </Button>
            <Button
              aria-pressed={mode === 'research'}
              disabled={loading}
              onClick={() => {
                setMode('research')
                setSearched(false)
                setError('')
              }}
              variant={mode === 'research' ? 'primary' : 'secondary'}
            >
              <BookOpen className="size-4" /> PubMed research
            </Button>
            <Button
              aria-pressed={mode === 'books'}
              disabled={loading}
              onClick={() => {
                setMode('books')
                setSearched(false)
                setError('')
              }}
              variant={mode === 'books' ? 'primary' : 'secondary'}
            >
              <BookOpen className="size-4" /> Books & chapters
            </Button>
          </div>

          <form
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
            onSubmit={submit}
          >
            <Input
              autoComplete="off"
              label="What do you want to learn?"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                mode === 'workspace'
                  ? 'Search subjects, notes, files, projects…'
                  : mode === 'research'
                    ? 'Search diseases, anatomy, mechanisms, medical topics…'
                    : 'Search medical books and textbook chapters…'
              }
              value={query}
            />
            <div className="flex items-end">
              <Button className="w-full sm:w-auto" disabled={loading} type="submit">
                <Search className="size-4" /> {loading ? 'Searching…' : 'Search'}
              </Button>
            </div>
          </form>

          {error ? <ErrorMessage>{error}</ErrorMessage> : null}

          {!searched ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Try a topic
              </p>
              <div className="flex flex-wrap gap-2">
                {examples.map((example) => (
                  <button
                    className="min-h-10 rounded-full border border-border px-3 py-2 text-sm text-ink-muted transition-colors hover:border-muted-teal hover:bg-soft-teal/40 hover:text-clinical-navy"
                    key={example}
                    onClick={() => setQuery(example)}
                    type="button"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {mode === 'workspace' ? (
            <div className="flex items-start gap-2 rounded-xl bg-soft-teal/40 p-3 text-xs leading-relaxed text-ink-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-teal" />
              Your private notes, projects and file names are searched inside your
              signed-in MEDORA workspace. Private content is not sent to an external
              search provider.
            </div>
          ) : mode === 'research' ? (
            <div className="flex items-start gap-2 rounded-xl bg-warm-ivory p-3 text-xs leading-relaxed text-ink-muted">
              <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted-teal" />
              This searches PubMed, a public biomedical literature service from the US
              National Library of Medicine. Your search words are sent to NCBI; your
              private notes and files are never included.
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl bg-warm-ivory p-3 text-xs leading-relaxed text-ink-muted">
              <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted-teal" />
              This searches NCBI Bookshelf books and chapters. Your search words are
              sent to NCBI; private notes and files are not included. Reuse rights vary
              by title.
            </div>
          )}
        </CardContent>
      </Card>

      {searched && mode === 'workspace' ? (
        <section aria-live="polite" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-clinical-navy">
              Your study workspace
            </h2>
            <span className="text-xs text-ink-muted">
              {workspaceResults.length} results
            </span>
          </div>
          {!loading && workspaceResults.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <FileSearch className="mx-auto size-8 text-muted-teal" />
                <p className="mt-3 font-semibold text-clinical-navy">
                  No matching material yet
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  Try another phrase, or search medical research for trusted external
                  literature.
                </p>
              </CardContent>
            </Card>
          ) : null}
          {workspaceResults.map((result) => (
            <WorkspaceResult key={result.id} result={result} />
          ))}
        </section>
      ) : null}

      {searched && mode === 'research' ? (
        <section aria-live="polite" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-clinical-navy">PubMed research</h2>
            <span className="text-xs text-ink-muted">
              {researchResults.length} results
            </span>
          </div>
          {!loading && researchResults.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <BookOpen className="mx-auto size-8 text-muted-teal" />
                <p className="mt-3 font-semibold text-clinical-navy">
                  No publications found
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  Try a broader medical term or a different spelling.
                </p>
              </CardContent>
            </Card>
          ) : null}
          {researchResults.map((result) => (
            <Card key={result.id}>
              <CardContent className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span>PubMed</span>
                  <span>·</span>
                  <span>{result.year}</span>
                  {result.freeFullText ? (
                    <span className="rounded-full bg-soft-teal px-2 py-1 font-semibold text-clinical-navy">
                      Free full text in PMC
                    </span>
                  ) : null}
                </div>
                <h3 className="font-semibold leading-snug text-clinical-navy">
                  {result.title}
                </h3>
                {result.detail ? (
                  <p className="text-sm text-ink-muted">{result.detail}</p>
                ) : null}
                <a
                  className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
                  href={result.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  Open publication <ExternalLink className="size-3.5" />
                </a>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}

      {searched && mode === 'books' ? (
        <section aria-live="polite" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-clinical-navy">NCBI Bookshelf</h2>
            <span className="text-xs text-ink-muted">
              {bookshelfResults.length} results
            </span>
          </div>
          {!loading && bookshelfResults.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <BookOpen className="mx-auto size-8 text-muted-teal" />
                <p className="mt-3 font-semibold text-clinical-navy">
                  No matching book sections found
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  Try a broader term such as anatomy, physiology or microbiology.
                </p>
              </CardContent>
            </Card>
          ) : null}
          {bookshelfResults.map((result) => (
            <Card key={result.id}>
              <CardContent className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span>NCBI Bookshelf</span>
                  <span>·</span>
                  <span>{result.year}</span>
                  <span className="rounded-full bg-soft-teal px-2 py-1 font-semibold text-clinical-navy">
                    Read online
                  </span>
                </div>
                <h3 className="font-semibold leading-snug text-clinical-navy">
                  {result.title}
                </h3>
                <p className="text-sm text-ink-muted">{result.detail}</p>
                <a
                  className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
                  href={result.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  Read book section <ExternalLink className="size-3.5" />
                </a>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}

      <p className="text-xs leading-relaxed text-ink-muted">
        Search is a discovery tool, not a substitute for checking the current university
        syllabus, the source publication, or your lecturer’s instructions. MEDORA
        prioritises learning material; it does not provide patient-specific diagnosis or
        treatment advice.
      </p>
    </div>
  )
}

function WorkspaceResult({ result }: { result: WorkspaceSearchResult }) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-2">
            <span className="rounded-full bg-warm-ivory px-2.5 py-1 text-xs font-semibold text-ink-muted">
              {result.kind}
            </span>
          </div>
          <h3 className="font-semibold text-clinical-navy">{result.title}</h3>
          <p className="mt-1 break-words text-sm leading-relaxed text-ink-muted">
            {result.detail}
          </p>
        </div>
        <Link
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-clinical-navy hover:bg-warm-ivory"
          to={result.href}
        >
          Open <ExternalLink className="size-3.5" />
        </Link>
      </CardContent>
    </Card>
  )
}
