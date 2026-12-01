import { Bone, Eye, EyeOff, RotateCcw, Search, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { AnatomyCanvas } from './AnatomyCanvas'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'

type AnatomyStructure = {
  id: string
  name: string
  modelName: string
  displayName: string
  side: 'left' | 'right' | null
  system: string
  systemLabel: string
  latin: string | null
  definition: string | null
  sourceUrl: string | null
}

type AnatomySystem = {
  id: string
  label: string
}

type AnatomyManifest = {
  count: number
  modelScope: string
  systems: AnatomySystem[]
  structures: AnatomyStructure[]
}

const defaultSystems = ['skeletal', 'visceral']

export function AnatomyPage() {
  const [manifest, setManifest] = useState<AnatomyManifest | null>(null)
  const [visibleSystems, setVisibleSystems] = useState(defaultSystems)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [isolate, setIsolate] = useState(false)
  const [resetToken, setResetToken] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/anatomy/structures.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('The anatomy catalogue could not be loaded.')
        return response.json() as Promise<AnatomyManifest>
      })
      .then((data) => {
        setManifest(data)
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'The anatomy catalogue could not be loaded. Please refresh the page.',
        )
        setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const filteredStructures = useMemo(() => {
    if (!manifest) return []
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) return []
    return manifest.structures
      .filter((structure) => {
        const searchable = [
          structure.displayName,
          structure.name,
          structure.latin ?? '',
          structure.systemLabel,
        ]
          .join(' ')
          .toLocaleLowerCase()
        return terms.every((term) => searchable.includes(term))
      })
      .slice(0, 40)
  }, [manifest, query])

  const selected = manifest?.structures.find((item) => item.id === selectedId) ?? null

  function selectStructure(structureId: string) {
    const structure = manifest?.structures.find((item) => item.id === structureId)
    if (!structure) return
    setSelectedId(structureId)
    setVisibleSystems((current) =>
      current.includes(structure.system) ? current : [...current, structure.system],
    )
    setIsolate(false)
  }

  function toggleSystem(systemId: string) {
    if (visibleSystems.includes(systemId)) {
      if (selected?.system === systemId) {
        setSelectedId(null)
        setIsolate(false)
      }
      setVisibleSystems((current) => current.filter((item) => item !== systemId))
      return
    }
    setVisibleSystems((current) => [...current, systemId])
  }

  return (
    <div className="space-y-7">
      <PageHeading
        description="Explore named structures, switch body systems on and off, and select a structure to see its name and anatomical description."
        eyebrow="Visual anatomy lab"
        title="3D Human Anatomy."
      />

      {error ? <ErrorMessage>{error}</ErrorMessage> : null}

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-soft-teal p-2 text-muted-teal">
              <Bone className="size-5" />
            </div>
            <div>
              <h2 className="font-semibold text-clinical-navy">
                {loading
                  ? 'Preparing the anatomy atlas…'
                  : `${manifest?.count.toLocaleString() ?? '—'} named 3D structures`}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Seven selectable systems · English names · Latin terminology where
                available
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!selected}
              onClick={() => setIsolate(true)}
              variant={isolate ? 'primary' : 'secondary'}
            >
              <Eye className="size-4" /> Isolate selected
            </Button>
            <Button
              disabled={!isolate}
              onClick={() => setIsolate(false)}
              variant="secondary"
            >
              <EyeOff className="size-4" /> Show all
            </Button>
            <Button
              onClick={() => setResetToken((value) => value + 1)}
              variant="secondary"
            >
              <RotateCcw className="size-4" /> Reset view
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)]">
        <section className="min-w-0 space-y-3">
          <AnatomyCanvas
            isolate={isolate}
            onSelect={selectStructure}
            resetToken={resetToken}
            selectedId={selectedId}
            visibleSystems={visibleSystems}
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
            <span>Drag: rotate</span>
            <span>Scroll / pinch: zoom</span>
            <span>Right-drag: pan</span>
            <span>Tap a structure: select</span>
          </div>
        </section>

        <aside className="space-y-4">
          <Card>
            <CardContent className="space-y-3">
              <div>
                <h2 className="font-semibold text-clinical-navy">Find a body part</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Search common English names or Latin names, for example femur, vagus
                  nerve or musculus biceps brachii.
                </p>
              </div>
              <Input
                autoComplete="off"
                label="Structure search"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search anatomy…"
                value={query}
              />
              {query.trim().length > 0 ? (
                <div aria-live="polite" className="max-h-64 space-y-1 overflow-y-auto">
                  {filteredStructures.length === 0 ? (
                    <p className="rounded-xl bg-warm-ivory p-3 text-sm text-ink-muted">
                      No matching structure. Try a shorter or more general term.
                    </p>
                  ) : (
                    filteredStructures.map((structure) => (
                      <button
                        aria-pressed={selectedId === structure.id}
                        className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors ${selectedId === structure.id ? 'bg-soft-teal text-clinical-navy' : 'hover:bg-warm-ivory'}`}
                        key={structure.id}
                        onClick={() => selectStructure(structure.id)}
                        type="button"
                      >
                        <span className="block text-sm font-semibold">
                          {structure.displayName}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {structure.systemLabel}
                          {structure.latin ? ` · ${structure.latin}` : ''}
                        </span>
                      </button>
                    ))
                  )}
                  {filteredStructures.length === 40 ? (
                    <p className="px-2 py-1 text-xs text-ink-muted">
                      Showing the first 40 matches. Add more letters to narrow your
                      search.
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {['Femur', 'Heart', 'Vagus nerve', 'Brachial plexus'].map((term) => (
                    <button
                      className="rounded-full border border-border px-3 py-1.5 text-xs text-ink-muted hover:bg-warm-ivory"
                      key={term}
                      onClick={() => setQuery(term)}
                      type="button"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <div>
                <h2 className="font-semibold text-clinical-navy">Body systems</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Turn layers on or off. Extra layers load only when selected.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(manifest?.systems ?? []).map((system) => {
                  const active = visibleSystems.includes(system.id)
                  return (
                    <button
                      aria-pressed={active}
                      className={`min-h-11 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${active ? 'border-muted-teal bg-soft-teal text-clinical-navy' : 'border-border text-ink-muted hover:bg-warm-ivory'}`}
                      key={system.id}
                      onClick={() => toggleSystem(system.id)}
                      type="button"
                    >
                      {system.label}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {selected ? (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                  {selected.systemLabel}
                </p>
                <h2 className="mt-1 font-serif text-2xl text-clinical-navy">
                  {selected.displayName}
                </h2>
                {selected.latin ? (
                  <p className="mt-1 text-sm italic text-ink-muted">{selected.latin}</p>
                ) : null}
              </div>
              <span className="rounded-full bg-warm-ivory px-3 py-1 text-xs text-ink-muted">
                {selected.side ? `${selected.side} side` : 'Anatomical structure'}
              </span>
            </div>
            {selected.definition ? (
              <p className="text-sm leading-relaxed text-ink-muted">
                {selected.definition}
              </p>
            ) : (
              <p className="text-sm text-ink-muted">
                A named structure from the anatomy model. A reviewed MEDORA learning
                note for this structure has not been added yet.
              </p>
            )}
            {selected.sourceUrl ? (
              <a
                className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
                href={selected.sourceUrl}
                rel="noreferrer"
                target="_blank"
              >
                View definition source
              </a>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex items-start gap-3">
            <Search className="mt-0.5 size-5 shrink-0 text-muted-teal" />
            <div>
              <h2 className="font-semibold text-clinical-navy">
                Select a structure to study it
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                Choose a result from the search list or click a visible structure in the
                model. You can then isolate it and read its English and Latin name.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-start gap-2 rounded-2xl border border-border bg-warm-ivory p-4 text-xs leading-relaxed text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-teal" />
        <div>
          <strong className="text-clinical-navy">Model scope and accuracy:</strong> This
          first atlas uses one adult male reference model. It does not represent every
          human variation and does not yet provide a complete female or paediatric
          atlas. Use it for learning and orientation, and cross-check assessed anatomy
          with your university textbook and lecturer.
        </div>
      </div>
    </div>
  )
}
