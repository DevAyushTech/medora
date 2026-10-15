interface PageHeadingProps {
  description: string
  eyebrow?: string
  title: string
  compact?: boolean
}

export function PageHeading({
  compact = false,
  description,
  eyebrow,
  title,
}: PageHeadingProps) {
  return (
    <header className={compact ? 'mb-6 max-w-2xl' : 'mb-8 max-w-2xl'}>
      {eyebrow ? (
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
          {eyebrow}
        </p>
      ) : null}
      <h1
        className={
          compact
            ? 'font-serif text-3xl leading-tight tracking-tight text-clinical-navy sm:text-4xl'
            : 'font-serif text-4xl leading-tight tracking-tight text-clinical-navy sm:text-5xl'
        }
      >
        {title}
      </h1>
      <p className="mt-3 max-w-prose text-base leading-relaxed text-ink-muted">
        {description}
      </p>
    </header>
  )
}
