import {
  BookOpen,
  Bone,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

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

type MuscleReference = {
  id: string
  name: string
  latin: string
  region: string | null
  origin: string
  insertion: string
  action: string
  innervation: string
  bloodSupply: string
  sourceUrl: string
  sourceUpdated: string | null
  source: string
  license: string
  contentStatus: string
}

type MuscleReferenceManifest = {
  recordCount: number
  attribution: string
  records: MuscleReference[]
}

function normalizeAnatomyName(value: string | null | undefined) {
  return (value ?? '')
    .toLocaleLowerCase()
    .replaceAll('left', ' ')
    .replaceAll('right', ' ')
    .replaceAll('musculus', ' ')
    .replaceAll('muscle', ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function findMuscleReference(
  structure: AnatomyStructure | null,
  records: MuscleReference[],
) {
  if (!structure || structure.system !== 'muscular') return null
  const structureNames = [
    structure.latin,
    structure.displayName,
    structure.name,
    structure.modelName,
  ]
    .map(normalizeAnatomyName)
    .filter(Boolean)
  return (
    records.find((record) => {
      const referenceNames = [record.latin, record.name]
        .map(normalizeAnatomyName)
        .filter(Boolean)
      return referenceNames.some((referenceName) =>
        structureNames.some(
          (structureName) =>
            structureName === referenceName || structureName.includes(referenceName),
        ),
      )
    }) ?? null
  )
}

const defaultSystems = ['skeletal', 'visceral']

export function AnatomyPage() {
  const [manifest, setManifest] = useState<AnatomyManifest | null>(null)
  const [muscleReferences, setMuscleReferences] = useState<MuscleReference[]>([])
  const [muscleSearch, setMuscleSearch] = useState('')
  const [anatomyTab, setAnatomyTab] = useState<'atlas' | 'muscles'>('muscles')
  const [selectedMuscleId, setSelectedMuscleId] = useState<string | null>(null)
  const [referenceModel, setReferenceModel] = useState<'male' | 'female'>('male')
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

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/anatomy/muscle-reference.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok)
          throw new Error('Muscle reference is temporarily unavailable.')
        return response.json() as Promise<MuscleReferenceManifest>
      })
      .then((data) => {
        if (!controller.signal.aborted) setMuscleReferences(data.records)
      })
      .catch(() => {
        // The 3D anatomy catalogue remains usable if the supplementary muscle data is offline.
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
  const matchedMuscle = findMuscleReference(selected, muscleReferences)
  const activeMuscle =
    matchedMuscle ??
    (selected
      ? null
      : (muscleReferences.find((record) => record.id === selectedMuscleId) ?? null))
  const filteredMuscles = useMemo(() => {
    const terms = muscleSearch
      .trim()
      .toLocaleLowerCase()
      .replaceAll('  ', ' ')
      .split(' ')
      .filter(Boolean)
    if (!terms.length) return muscleReferences.slice(0, 8)
    return muscleReferences
      .filter((record) =>
        terms.every((term) =>
          [
            record.name,
            record.latin,
            record.region ?? '',
            record.origin,
            record.insertion,
            record.action,
            record.innervation,
          ]
            .join(' ')
            .toLocaleLowerCase()
            .includes(term),
        ),
      )
      .slice(0, 12)
  }, [muscleReferences, muscleSearch])

  function selectStructure(structureId: string) {
    const structure = manifest?.structures.find((item) => item.id === structureId)
    if (!structure) return
    setSelectedId(structureId)
    setSelectedMuscleId(null)
    setVisibleSystems((current) =>
      current.includes(structure.system) ? current : [...current, structure.system],
    )
    setIsolate(false)
  }

  function selectMuscleReference(record: MuscleReference) {
    setSelectedMuscleId(record.id)
    const structure = manifest?.structures.find((item) =>
      findMuscleReference(item, [record]),
    )
    if (structure) {
      setSelectedId(structure.id)
      setVisibleSystems((current) =>
        current.includes(structure.system) ? current : [...current, structure.system],
      )
    } else {
      setSelectedId(null)
    }
    setIsolate(false)
  }

  function toggleSystem(systemId: string) {
    if (visibleSystems.includes(systemId)) {
      if (selected?.system === systemId) {
        setSelectedId(null)
        setSelectedMuscleId(null)
        setIsolate(false)
      }
      if (systemId === 'muscular') setSelectedMuscleId(null)
      setVisibleSystems((current) => current.filter((item) => item !== systemId))
      return
    }
    setVisibleSystems((current) => [...current, systemId])
  }

  return (
    <div className="space-y-7">
      <PageHeading
        description="Explore adult reference anatomy, switch body systems on and off, and select a structure to see its name and anatomical description."
        eyebrow="Visual anatomy lab"
        title="3D Human Anatomy."
      />

      <div className="flex flex-wrap gap-2" aria-label="Reference model">
        <button
          type="button"
          aria-pressed={referenceModel === 'male'}
          onClick={() => setReferenceModel('male')}
          className={
            referenceModel === 'male'
              ? 'min-h-11 rounded-xl border border-muted-teal bg-soft-teal px-4 py-2 text-sm font-semibold text-clinical-navy'
              : 'min-h-11 rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-warm-ivory'
          }
        >
          Adult male · MEDORA atlas
        </button>
        <button
          type="button"
          aria-pressed={referenceModel === 'female'}
          onClick={() => {
            setReferenceModel('female')
            setSelectedId(null)
            setSelectedMuscleId(null)
            setIsolate(false)
          }}
          className={
            referenceModel === 'female'
              ? 'min-h-11 rounded-xl border border-muted-teal bg-soft-teal px-4 py-2 text-sm font-semibold text-clinical-navy'
              : 'min-h-11 rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-ink-muted hover:bg-warm-ivory'
          }
        >
          Adult female · reference atlas
        </button>
      </div>

      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Anatomy study sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={anatomyTab === 'atlas'}
          onClick={() => setAnatomyTab('atlas')}
          className={`min-h-10 rounded-xl border px-4 py-2 text-sm font-semibold ${anatomyTab === 'atlas' ? 'border-muted-teal bg-soft-teal text-clinical-navy' : 'border-border bg-white text-ink-muted'}`}
        >
          3D atlas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={anatomyTab === 'muscles'}
          onClick={() => setAnatomyTab('muscles')}
          className={`min-h-10 rounded-xl border px-4 py-2 text-sm font-semibold ${anatomyTab === 'muscles' ? 'border-muted-teal bg-soft-teal text-clinical-navy' : 'border-border bg-white text-ink-muted'}`}
        >
          Muscle study index
        </button>
      </div>

      {referenceModel === 'male' ? (
        <>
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
                    <h2 className="font-semibold text-clinical-navy">
                      Find a body part
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      Search common English names or Latin names, for example femur,
                      vagus nerve or musculus biceps brachii.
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
                    <div
                      aria-live="polite"
                      className="max-h-64 space-y-1 overflow-y-auto"
                    >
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
                      {['Femur', 'Heart', 'Vagus nerve', 'Brachial plexus'].map(
                        (term) => (
                          <button
                            className="rounded-full border border-border px-3 py-1.5 text-xs text-ink-muted hover:bg-warm-ivory"
                            key={term}
                            onClick={() => setQuery(term)}
                            type="button"
                          >
                            {term}
                          </button>
                        ),
                      )}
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

          {selected || activeMuscle ? (
            <Card>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                      {selected?.systemLabel ??
                        activeMuscle?.region ??
                        'Muscle reference'}
                    </p>
                    <h2 className="mt-1 font-serif text-2xl text-clinical-navy">
                      {selected?.displayName ?? activeMuscle?.name}
                    </h2>
                    {(selected?.latin ?? activeMuscle?.latin) ? (
                      <p className="mt-1 text-sm italic text-ink-muted">
                        {selected?.latin ?? activeMuscle?.latin}
                      </p>
                    ) : null}
                  </div>
                  <span className="rounded-full bg-warm-ivory px-3 py-1 text-xs text-ink-muted">
                    {selected?.side
                      ? `${selected.side} side`
                      : activeMuscle
                        ? 'Muscle study card'
                        : 'Anatomical structure'}
                  </span>
                </div>
                {selected?.definition ? (
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {selected.definition}
                  </p>
                ) : selected ? (
                  <p className="text-sm text-ink-muted">
                    A named structure from the anatomy model. A dedicated MEDORA
                    description for this structure has not been added yet.
                  </p>
                ) : null}

                {activeMuscle ? (
                  <section className="space-y-3 rounded-2xl border border-muted-teal/20 bg-soft-teal/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-clinical-navy">
                        Origin · insertion · action
                      </h3>
                      <span className="rounded-full border border-muted-teal/20 bg-white px-2.5 py-1 text-[0.68rem] font-semibold text-muted-teal">
                        Source-linked anatomy
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-white p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                          Origin
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-clinical-navy">
                          {activeMuscle.origin}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                          Insertion
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-clinical-navy">
                          {activeMuscle.insertion}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                          Action
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-clinical-navy">
                          {activeMuscle.action}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                          Innervation
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-clinical-navy">
                          {activeMuscle.innervation}
                        </p>
                      </div>
                      {activeMuscle.bloodSupply ? (
                        <div className="rounded-xl bg-white p-3 sm:col-span-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                            Blood supply
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-clinical-navy">
                            {activeMuscle.bloodSupply}
                          </p>
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-muted-teal/15 pt-3">
                      <p className="text-[0.7rem] leading-relaxed text-ink-muted">
                        Anatomy Atlas 3D team · Z-Anatomy · CC BY-SA 4.0. This
                        source-published card has not been independently clinically
                        verified by MEDORA.
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-semibold text-muted-teal underline-offset-4 hover:underline"
                          href={activeMuscle.sourceUrl}
                          rel="noreferrer"
                          target="_blank"
                        >
                          View source <BookOpen className="size-3.5" />
                        </a>
                        <Link
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-clinical-navy px-3 text-xs font-semibold text-white transition-colors hover:bg-clinical-navy/90"
                          to={`/app/tutor?sourceTitle=${encodeURIComponent(`${activeMuscle.name} muscle reference`)}&sourceText=${encodeURIComponent(`Origin: ${activeMuscle.origin}\nInsertion: ${activeMuscle.insertion}\nAction: ${activeMuscle.action}\nInnervation: ${activeMuscle.innervation}\nBlood supply: ${activeMuscle.bloodSupply}\nSource: Anatomy Atlas 3D / Z-Anatomy, CC BY-SA 4.0. This source-published card has not been independently clinically verified by MEDORA.`)}&sourceUrl=${encodeURIComponent(activeMuscle.sourceUrl)}&prompt=${encodeURIComponent(`Teach me ${activeMuscle.name} from beginner level, then explain its origin, insertion, action and innervation. Give me a short recall quiz.`)}`}
                        >
                          Study with AI Tutor <BookOpen className="size-3.5" />
                        </Link>
                      </div>
                    </div>
                  </section>
                ) : selected?.system === 'muscular' ? (
                  <p className="rounded-xl bg-warm-ivory p-3 text-sm text-ink-muted">
                    A dedicated muscle card is not available for this model structure
                    yet. Search the 136-card muscle index below for a related reference.
                  </p>
                ) : null}

                {selected?.sourceUrl ? (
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
                    Choose a result from the search list or click a visible structure in
                    the model. Muscle cards include their attachments, action and nerve
                    supply where a source record is available.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <div hidden={anatomyTab !== 'muscles'}>
            <Card>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-clinical-navy">
                      Muscle study index
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      {muscleReferences.length} source-linked muscle cards · English and
                      Latin
                    </p>
                  </div>
                  <span className="rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold text-clinical-navy">
                    CC BY-SA 4.0
                  </span>
                </div>
                <Input
                  autoComplete="off"
                  label="Search muscle cards"
                  onChange={(event) => setMuscleSearch(event.target.value)}
                  placeholder="e.g. deltoid, gluteus medius, musculus masseter…"
                  value={muscleSearch}
                />
                {filteredMuscles.length ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {filteredMuscles.map((record) => (
                      <button
                        aria-pressed={
                          selectedMuscleId === record.id ||
                          activeMuscle?.id === record.id
                        }
                        className={`rounded-xl border p-3 text-left transition-colors hover:bg-warm-ivory ${selectedMuscleId === record.id || activeMuscle?.id === record.id ? 'border-muted-teal bg-soft-teal/50' : 'border-border'}`}
                        key={record.id}
                        onClick={() => selectMuscleReference(record)}
                        type="button"
                      >
                        <span className="block text-sm font-semibold text-clinical-navy">
                          {record.name}
                        </span>
                        <span className="mt-1 block text-xs italic text-ink-muted">
                          {record.latin}
                        </span>
                        {record.region ? (
                          <span className="mt-1 block text-[0.68rem] text-muted-teal">
                            {record.region}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-warm-ivory p-3 text-sm text-ink-muted">
                    No muscle card matches that search. Try an English or Latin name.
                  </p>
                )}
                <p className="text-[0.7rem] leading-relaxed text-ink-muted">
                  The cards are attributed to their source and share the CC BY-SA 4.0
                  licence. They are educational references, not patient-care
                  instructions.
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                Adult female · external reference atlas
              </p>
              <h2 className="mt-1 font-serif text-2xl text-clinical-navy">
                Female anatomy reference.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                An interactive adult female reference body with selectable structures
                and system layers, embedded from the open Human Atlas project.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border bg-white">
              <iframe
                title="Human Atlas adult female reference model"
                src="https://atlas.taim.best"
                loading="lazy"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
                className="h-[72vh] min-h-[560px] w-full bg-white"
                allowFullScreen
              />
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              The female model uses the Human Reference Atlas and has different coverage
              from the male BodyParts3D model. Some bones and upper-limb muscles are
              absent or supplemented from other sources; it is not a complete
              representation of every female structure. Source:{' '}
              <a
                className="font-semibold text-muted-teal underline-offset-4 hover:underline"
                href="https://github.com/slorksmo/Human-Atlas"
                target="_blank"
                rel="noreferrer"
              >
                Human Atlas · CC BY 4.0
              </a>
              .
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
            Paediatric anatomy · research source
          </p>
          <h2 className="font-semibold text-clinical-navy">
            THALIA · 10-month infant computational anatomy model
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            IT’IS Foundation documents a high-resolution infant computational model with
            442 anatomical structures, developed with Harvard Medical School,
            Massachusetts General Hospital and Boston Children’s Hospital. It is a
            research computational model, not a ready-to-embed paediatric GLB atlas;
            access is subject to the model licence agreement and request process.
          </p>
          <a
            className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
            href="https://itis.swiss/virtual-population/virtual-population/hosted-models/thalia"
            target="_blank"
            rel="noreferrer"
          >
            Review THALIA model and access terms <BookOpen className="size-4" />
          </a>
        </CardContent>
      </Card>

      <div className="flex items-start gap-2 rounded-2xl border border-border bg-warm-ivory p-4 text-xs leading-relaxed text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-teal" />
        <div>
          <strong className="text-clinical-navy">Model scope and accuracy:</strong>{' '}
          MEDORA's native atlas uses an adult male reference model; the adult female
          option is an embedded open reference atlas with different and incomplete
          structure coverage. A paediatric 3D model is not yet included because a
          suitable full-body dataset with verified redistribution rights has not been
          established. Neither model represents every human variation. Use these
          resources for learning and cross-check assessed anatomy with your university
          textbook and lecturer.
        </div>
      </div>
    </div>
  )
}
