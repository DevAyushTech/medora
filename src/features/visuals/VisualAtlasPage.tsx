import { useState } from 'react'
import { ExternalLink, Microscope, ScanEye, ShieldCheck } from 'lucide-react'

import { PageHeading } from '../../components/ui/PageHeading'
import { Card, CardContent } from '../../components/ui/Card'

type VisualResource = {
  id: string
  title: string
  category: string
  description: string
  url: string
  rights: string
}

const resources: VisualResource[] = [
  {
    id: 'histology',
    title: 'Histology Guide · Virtual Microscopy Laboratory',
    category: 'Normal histology',
    description:
      'Browser-based virtual microscope with labelled human tissue slides, organ-system chapters and ultrastructure resources. Use the slide box and chapter navigation inside the viewer.',
    url: 'https://histologyguide.com/',
    rights:
      'Free educational viewing; content remains the creators’ copyrighted work. MEDORA embeds the website and does not copy its images.',
  },
  {
    id: 'pathology',
    title: 'NUS Pathweb · Virtual Pathology Museum',
    category: 'Pathology',
    description:
      'Virtual pathology pots, gross specimens, normal histology and systemic pathology learning material. Some teaching slide collections require NUS registration.',
    url: 'https://medicine.nus.edu.sg/pathweb/virtual-pathology-museum/',
    rights:
      'Access and reuse conditions vary by collection. Viewing in MEDORA does not grant redistribution rights.',
  },
  {
    id: 'physiology',
    title: 'OpenStax · Anatomy & Physiology 2e',
    category: 'Physiology',
    description:
      'A body-system textbook with physiology explanations, diagrams, feedback loops, illustrations and learning checkpoints. Use the chapter navigation to move between systems.',
    url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/1-introduction',
    rights:
      'OpenStax Anatomy & Physiology 2e is CC BY-NC-SA 4.0. MEDORA embeds the publisher edition and does not copy the book. Commercial reuse is not permitted under this licence.',
  },
  {
    id: 'microbiology',
    title: 'OpenStax · Microbiology',
    category: 'Microbiology',
    description:
      'Open textbook with labelled diagrams and visual explanations of microbial structure, genetics, metabolism, host defence and infectious disease.',
    url: 'https://openstax.org/books/microbiology/pages/preface',
    rights:
      'OpenStax Microbiology is CC BY-NC-SA 4.0. MEDORA embeds the publisher edition and does not copy the book. Commercial reuse is not permitted under this licence.',
  },
]

export function VisualAtlasPage() {
  const [activeId, setActiveId] = useState('histology')
  const active = resources.find((item) => item.id === activeId) ?? resources[0]

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Visual learning · microscopy and body systems"
        title="Medical visual library."
        description="Explore normal histology, pathology specimens, physiology diagrams and microbiology illustrations through established teaching collections, presented inside the MEDORA workspace."
      />

      <div className="flex flex-wrap gap-2">
        {resources.map((resource) => (
          <button
            key={resource.id}
            type="button"
            aria-pressed={activeId === resource.id}
            onClick={() => setActiveId(resource.id)}
            className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${activeId === resource.id ? 'border-muted-teal bg-soft-teal text-clinical-navy' : 'border-border bg-white text-ink-muted hover:bg-warm-ivory'}`}
          >
            {resource.category}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-soft-teal text-muted-teal">
                <Microscope className="size-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                  {active.category}
                </p>
                <h2 className="mt-1 font-serif text-2xl text-clinical-navy">
                  {active.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted">
                  {active.description}
                </p>
              </div>
            </div>
            <a
              href={active.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
            >
              Open separately <ExternalLink className="size-3.5" />
            </a>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-white">
            <iframe
              key={active.id}
              title={active.title}
              src={active.url}
              loading="lazy"
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
              className="h-[68vh] min-h-[520px] w-full bg-white"
              allowFullScreen
            />
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">{active.rights}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2">
              <ScanEye className="size-5 text-muted-teal" />
              <h3 className="font-semibold text-clinical-navy">
                Age anatomy at ChuvSU
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              The university's Human Anatomy Centre documents embryology, age-related
              anatomy, anatomical variation and malformations in its specimen collection
              and digital twin. This is an official university reference, not a complete
              interactive paediatric 3D body model.
            </p>
            <a
              href="https://anat.chuvsu.ru/en/center.html"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
            >
              Open ChuvSU Human Anatomy Centre <ExternalLink className="size-3.5" />
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2">
              <ScanEye className="size-5 text-muted-teal" />
              <h3 className="font-semibold text-clinical-navy">
                More visual resources
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              The Open University Histology & Histopathology collection describes 320
              annotated slides. Its site restricts cross-origin framing, so use the
              official viewer in a separate tab.
            </p>
            <a
              href="https://learn5.open.ac.uk/course/format/sciencelab/section.php?name=histology_microscope"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted-teal underline-offset-4 hover:underline"
            >
              Open Open University virtual microscope{' '}
              <ExternalLink className="size-3.5" />
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-muted-teal" />
              <h3 className="font-semibold text-clinical-navy">
                Use images responsibly
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Every image collection has its own licence, access rules and attribution
              requirements. MEDORA embeds these external teaching tools; it does not
              download or redistribute their slides.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-2xl border border-amber-700/20 bg-amber-50/60 p-4 text-sm leading-relaxed text-ink-muted">
        <strong className="text-clinical-navy">Educational use only.</strong> Histology
        and pathology images are for learning and examination preparation, not
        independent diagnosis. Some embedded resources may be unavailable on restricted
        networks or may require institutional access.
      </div>
    </div>
  )
}
