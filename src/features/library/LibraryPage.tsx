import { BookOpen, ExternalLink, Globe2, Microscope } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { PageHeading } from '../../components/ui/PageHeading'

const resources = [
  {
    category: 'Open textbook',
    title: 'Anatomy & Physiology 2e',
    description:
      'A free, openly licensed textbook organised by body systems, with diagrams and learning resources. A strong foundation companion for anatomy and physiology.',
    provider: 'OpenStax',
    href: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/1-introduction',
    license: 'CC BY 4.0',
  },
  {
    category: 'Open textbook',
    title: 'Biology 2e',
    description:
      'Cell biology, genetics, evolution, organismal biology and ecology for building the foundations behind medical biology.',
    provider: 'OpenStax',
    href: 'https://openstax.org/details/books/biology-2e',
    license: 'Open textbook',
  },
  {
    category: 'Open textbook',
    title: 'Microbiology',
    description:
      'An introductory microbiology textbook covering microorganisms, infection, immunity and laboratory foundations.',
    provider: 'OpenStax',
    href: 'https://openstax.org/books/microbiology/pages/preface',
    license: 'CC BY-NC-SA 4.0 · non-commercial',
  },
  {
    category: 'Biomedical reference',
    title: 'NCBI Bookshelf',
    description:
      'Search free biomedical and life-sciences books and documents hosted by the US National Library of Medicine. Availability and reuse rights vary by title.',
    provider: 'NLM · NCBI',
    href: 'https://www.ncbi.nlm.nih.gov/books/',
    license: 'Check each title',
  },
  {
    category: 'Research database',
    title: 'Europe PMC',
    description:
      'Search biomedical publications, preprints, abstracts and open-access full text. MEDORA Search can find articles here.',
    provider: 'EMBL-EBI',
    href: 'https://europepmc.org/',
    license: 'Article-specific',
  },
  {
    category: 'Research database',
    title: 'PubMed',
    description:
      'Search biomedical literature citations and abstracts from the National Library of Medicine.',
    provider: 'NLM · NCBI',
    href: 'https://pubmed.ncbi.nlm.nih.gov/',
    license: 'Article-specific',
  },
  {
    category: 'Public health reference',
    title: 'WHO Health Topics',
    description:
      'Reliable public-health topic pages and fact sheets for disease, prevention and health-system context.',
    provider: 'World Health Organization',
    href: 'https://www.who.int/health-topics/',
    license: 'Check page terms',
  },
  {
    category: 'University source',
    title: 'Chuvash State University · General Medicine plan',
    description:
      'The official programme plan and course documents. Use the relevant RPD and current cohort instructions for assessed requirements.',
    provider: 'Chuvash State University',
    href: 'https://up.chuvsu.ru/Plans/Plan.aspx?id=2615',
    license: 'University source',
  },
]

export function LibraryPage() {
  return (
    <div className="space-y-7">
      <PageHeading
        description="A curated starting point for textbooks, biomedical references and official course documents. Open materials are linked with their source and reuse status."
        eyebrow="Books · references · research"
        title="Medical library."
      />

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-clinical-navy">
              Looking for a specific topic?
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Search your own notes and the biomedical literature from one place.
            </p>
          </div>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-clinical-navy px-4 py-2 text-sm font-semibold text-white hover:bg-clinical-navy/90"
            to="/app/search"
          >
            Open MEDORA Search
          </Link>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {resources.map((resource) => (
          <Card key={resource.title}>
            <CardHeader className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-teal">
                  {resource.category}
                </p>
                <h2 className="mt-2 font-serif text-xl text-clinical-navy">
                  {resource.title}
                </h2>
              </div>
              {resource.category === 'Research database' ? (
                <Microscope className="size-5 shrink-0 text-muted-teal" />
              ) : resource.category === 'Public health reference' ? (
                <Globe2 className="size-5 shrink-0 text-muted-teal" />
              ) : (
                <BookOpen className="size-5 shrink-0 text-muted-teal" />
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm leading-relaxed text-ink-muted">
                {resource.description}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div>
                  <p className="text-xs font-semibold text-clinical-navy">
                    {resource.provider}
                  </p>
                  <p className="text-xs text-ink-muted">Rights: {resource.license}</p>
                </div>
                <a
                  className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
                  href={resource.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  Open resource <ExternalLink className="size-3.5" />
                </a>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="rounded-2xl border border-amber-700/20 bg-amber-50/60 p-4 text-sm leading-relaxed text-ink-muted">
        MEDORA links to books and articles according to their publishers’ access and
        licence terms. It will not redistribute copyrighted textbooks or promise that
        every publication is free to download. OpenStax Anatomy & Physiology 2e is
        listed as CC BY 4.0; always retain attribution when reusing its content.
      </div>
    </div>
  )
}
