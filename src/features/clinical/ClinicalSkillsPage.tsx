import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  ClipboardCheck,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'

import { PageHeading } from '../../components/ui/PageHeading'
import { Card, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { clinicalSkillStations } from '../../lib/data/clinicalSkills'
import { useAuth } from '../auth/context'

export function ClinicalSkillsPage() {
  const { user } = useAuth()
  const storageKey = `medora:clinical-checklist:v1:${user?.id ?? 'unavailable'}`
  const [activeId, setActiveId] = useState(clinicalSkillStations[0].id)
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey)
      const parsed: unknown = saved ? JSON.parse(saved) : {}
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
      return Object.fromEntries(
        Object.entries(parsed).filter(
          ([key, value]) =>
            typeof value === 'boolean' &&
            clinicalSkillStations.some((station) => key.startsWith(`${station.id}:`)),
        ),
      )
    } catch {
      return {}
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(checked))
    } catch {
      // Browser storage may be unavailable or full; checklist remains usable in memory.
    }
  }, [checked, storageKey])
  const active =
    clinicalSkillStations.find((station) => station.id === activeId) ??
    clinicalSkillStations[0]
  const completed = useMemo(
    () => active.steps.filter((_, index) => checked[`${active.id}:${index}`]).length,
    [active, checked],
  )
  const overallCompleted = clinicalSkillStations.filter((station) =>
    station.steps.every((_, index) => checked[`${station.id}:${index}`]),
  ).length

  function resetStation() {
    setChecked((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !key.startsWith(`${active.id}:`)),
      ),
    )
  }

  function exportProgress() {
    const payload = {
      format: 'medora-clinical-checklist-v1',
      exportedAt: new Date().toISOString(),
      stations: clinicalSkillStations.map((station) => ({
        id: station.id,
        title: station.title,
        checkedSteps: station.steps.flatMap((step, index) =>
          checked[`${station.id}:${index}`] ? [{ index, step }] : [],
        ),
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'medora-clinical-practice-progress.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Clinical skills · self-practice"
        title="Clinical skills & OSCE."
        description="Work through a station one step at a time. Practise the sequence, safety checks and communication before supervised clinical teaching."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 bg-white p-3">
        <p className="text-sm text-ink-muted">
          Progress is saved in this browser for your signed-in account. It does not sync
          between devices; export a backup before changing browsers.
        </p>
        <Button onClick={exportProgress} variant="secondary">
          Export progress backup
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">Practice stations</p>
            <p className="mt-1 font-serif text-3xl text-clinical-navy">
              {clinicalSkillStations.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">Completed this session</p>
            <p className="mt-1 font-serif text-3xl text-clinical-navy">
              {overallCompleted}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-muted">Current station</p>
            <p className="mt-1 font-serif text-3xl text-clinical-navy">
              {completed}/{active.steps.length}
            </p>
          </CardContent>
        </Card>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(16rem,0.65fr)_minmax(0,1.35fr)]">
        <nav aria-label="OSCE practice stations" className="space-y-2">
          {clinicalSkillStations.map((station) => {
            const done = station.steps.every(
              (_, index) => checked[`${station.id}:${index}`],
            )
            return (
              <button
                key={station.id}
                type="button"
                aria-pressed={activeId === station.id}
                onClick={() => setActiveId(station.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${activeId === station.id ? 'border-muted-teal bg-soft-teal' : 'border-border bg-white hover:border-muted-teal/40'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-teal">
                    {station.category}
                  </span>
                  {done ? <Check className="size-4 text-muted-teal" /> : null}
                </span>
                <span className="mt-2 block text-sm font-semibold text-clinical-navy">
                  {station.title}
                </span>
                <span className="mt-1 block text-xs text-ink-muted">
                  {
                    station.steps.filter(
                      (_, index) => checked[`${station.id}:${index}`],
                    ).length
                  }{' '}
                  of {station.steps.length} steps checked
                </span>
              </button>
            )
          })}
        </nav>

        <section className="space-y-4">
          <Card>
            <CardContent className="space-y-5 p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                    {active.category} · practice station
                  </p>
                  <h2 className="mt-2 font-serif text-2xl text-clinical-navy">
                    {active.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {active.objective}
                  </p>
                </div>
                <Button onClick={resetStation} variant="secondary">
                  <RotateCcw className="size-4" /> Reset
                </Button>
              </div>

              <div className="rounded-xl bg-warm-ivory p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Equipment / preparation
                </p>
                <ul className="mt-2 space-y-1 text-sm text-ink-muted">
                  {active.equipment.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-clinical-navy">
                    Your practice sequence
                  </h3>
                  <span className="text-xs tabular-nums text-ink-muted">
                    {completed}/{active.steps.length}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className="h-full rounded-full bg-muted-teal transition-all"
                    style={{ width: `${(completed / active.steps.length) * 100}%` }}
                  />
                </div>
                <div className="mt-4 space-y-2">
                  {active.steps.map((step, index) => {
                    const id = `${active.id}:${index}`
                    return (
                      <label
                        key={id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${checked[id] ? 'border-muted-teal/40 bg-soft-teal/60' : 'border-border hover:bg-warm-ivory/70'}`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(checked[id])}
                          onChange={(event) =>
                            setChecked((current) => ({
                              ...current,
                              [id]: event.target.checked,
                            }))
                          }
                          className="mt-1 size-4 accent-[#477d78]"
                        />
                        <span
                          className={`text-sm leading-relaxed ${checked[id] ? 'text-ink-muted line-through' : 'text-clinical-navy'}`}
                        >
                          {step}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-muted-teal" />
                  <h3 className="font-semibold text-clinical-navy">Safety first</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-muted">
                  {active.safety.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <h3 className="font-semibold text-clinical-navy">Commonly missed</h3>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-muted">
                  {active.commonMisses.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h3 className="font-semibold text-clinical-navy">Viva self-check</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Answer aloud before opening each suggested discussion point. These are
                revision prompts, not official examiner questions or a marking scheme.
              </p>
              {[
                {
                  question: `What is the main learning objective of ${active.title}?`,
                  answer: active.objective,
                },
                {
                  question:
                    'Which safety checks must be considered before and during this station?',
                  answer: active.safety.join(' '),
                },
                {
                  question: 'What common omissions should you actively avoid?',
                  answer: active.commonMisses.join(' '),
                },
              ].map((item, index) => (
                <details
                  key={item.question}
                  className="rounded-xl border border-ink/10 p-3"
                >
                  <summary className="cursor-pointer text-sm font-medium text-clinical-navy">
                    Viva prompt {index + 1}: {item.question}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                    {item.answer}
                  </p>
                </details>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="size-4 text-muted-teal" />
                <span className="text-sm font-semibold text-clinical-navy">
                  Learning reference
                </span>
              </div>
              <a
                href={active.source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
              >
                {active.source.title} <ExternalLink className="size-3.5" />
              </a>
            </CardContent>
          </Card>
        </section>
      </div>

      <div className="rounded-2xl border border-amber-700/20 bg-amber-50/60 p-4 text-sm leading-relaxed text-ink-muted">
        <strong className="text-clinical-navy">
          Practice content — not an official OSCE marking scheme.
        </strong>{' '}
        These are general learning checklists, not ChuvSU-approved station instructions.
        Procedures must be taught and assessed by qualified clinical staff. Follow local
        infection-prevention, consent, chaperone and escalation policies. Never use this
        page to guide unsupervised patient care. Checklist progress is stored locally in
        this browser and can be exported; it is not uploaded or synced.
      </div>
    </div>
  )
}
