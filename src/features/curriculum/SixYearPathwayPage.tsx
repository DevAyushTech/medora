import { useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { PageHeading } from '../../components/ui/PageHeading'
import { Card, CardContent } from '../../components/ui/Card'
import { sixYearPathway, chuvsuPathwaySources } from '../../lib/data/sixYearPathway'

export function SixYearPathwayPage() {
  const [activeYear, setActiveYear] = useState(1)
  const year =
    sixYearPathway.find((item) => item.year === activeYear) ?? sixYearPathway[0]

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="General Medicine · six-year journey"
        title="Your medical pathway."
        description="A calm, year-by-year guide to what to learn next, with a clear distinction between official university sources and MEDORA's supplementary study sequence."
      />

      <section className="rounded-3xl bg-clinical-navy p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-soft-teal">
              The long view
            </p>
            <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
              Six years. One connected way to learn.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75">
              Start with the science, connect it to normal body function, then build
              clinical understanding through supervised teaching and practice.
            </p>
          </div>
          <GraduationCap className="size-10 text-soft-teal" strokeWidth={1.4} />
        </div>
        <div className="mt-7 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {sixYearPathway.map((item) => (
            <button
              key={item.year}
              type="button"
              aria-label={`Select year ${item.year}`}
              aria-pressed={activeYear === item.year}
              onClick={() => setActiveYear(item.year)}
              className={`min-h-16 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft-teal ${activeYear === item.year ? 'border-soft-teal bg-soft-teal text-clinical-navy' : 'border-white/20 bg-white/5 text-white hover:bg-white/10'}`}
            >
              <span className="block text-[0.65rem] font-semibold uppercase tracking-wider opacity-75">
                Year
              </span>
              <span className="mt-1 block text-xl font-semibold tabular-nums">
                {item.year}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)]">
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                Year {year.year} · supplementary pathway
              </p>
              <h2 className="mt-2 font-serif text-3xl text-clinical-navy">
                {year.title}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">{year.subtitle}</p>
            </div>
            <Link
              to="/app/curriculum"
              className="text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
            >
              Open official subject catalogue
            </Link>
          </div>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h3 className="font-semibold text-clinical-navy">
                What this year is about
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">{year.focus}</p>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Learning modules ? suggested semester sequence
            </h3>
            <p className="text-xs leading-relaxed text-ink-muted">
              Topics are split into two balanced study blocks for planning only. This is
              not ChuvSU?s official semester timetable; follow the current cohort
              schedule and course RPD.
            </p>
            {[1, 2].map((semester) => {
              const splitAt = Math.ceil(year.topics.length / 2)
              const semesterTopics =
                semester === 1
                  ? year.topics.slice(0, splitAt)
                  : year.topics.slice(splitAt)
              return (
                <div key={semester} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold text-clinical-navy">
                      Suggested semester {semester}
                    </h4>
                    <span className="rounded-full bg-warm-ivory px-3 py-1 text-xs font-medium text-ink-muted">
                      Supplementary sequence ? not official allocation
                    </span>
                  </div>
                  {semesterTopics.map((topic, index) => (
                    <article
                      key={topic.title}
                      className="rounded-2xl border border-border bg-white p-4 sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-soft-teal text-xs font-semibold text-clinical-navy">
                          {String((semester === 1 ? 0 : splitAt) + index + 1).padStart(
                            2,
                            '0',
                          )}
                        </span>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-clinical-navy">
                            {topic.title}
                          </h4>
                          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                            {topic.detail}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )
            })}
          </section>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/app/search?mode=books"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clinical-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-clinical-navy/90"
            >
              <BookOpen className="size-4" /> Find books & chapters
            </Link>
            <Link
              to="/app/study-plan"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-clinical-navy transition-colors hover:bg-warm-ivory"
            >
              <CalendarDays className="size-4" /> Plan my study
            </Link>
          </div>
        </section>

        <aside className="space-y-4">
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold text-clinical-navy">Subjects to explore</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                These subjects come from the published programme catalogue. Their exact
                year/semester placement must be checked against the current cohort
                timetable and each RPD.
              </p>
              <ul className="mt-4 space-y-2">
                {year.subjects.map((subject) => (
                  <li
                    key={subject}
                    className="flex items-start gap-2 text-sm text-ink-muted"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-muted-teal" />
                    <span>{subject}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h3 className="font-semibold text-clinical-navy">University sources</h3>
              {chuvsuPathwaySources.map((source) => (
                <div
                  key={source.url}
                  className="border-t border-border pt-3 first:border-0 first:pt-0"
                >
                  <a
                    className="inline-flex items-center gap-1 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {source.title} <ExternalLink className="size-3.5" />
                  </a>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {source.note}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>

      <div className="rounded-2xl border border-amber-700/20 bg-amber-50/60 p-4 text-sm leading-relaxed text-ink-muted">
        <strong className="text-clinical-navy">Important academic distinction.</strong>{' '}
        ChuvSU confirms a six-year full-time General Medicine programme. Its public 2025
        study-plan index lists programme disciplines and course documents, but does not
        show a complete cohort-specific year/semester allocation in the index. The
        six-year learning sequence above is therefore supplementary guidance, not an
        official ChuvSU timetable. Use the current cohort schedule, RPD and lecturer
        instructions for assessed requirements.
      </div>
    </div>
  )
}
