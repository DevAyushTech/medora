interface PageHeadingProps {
  description: string
  eyebrow?: string
  title: string
}

export function PageHeading({ description, eyebrow, title }: PageHeadingProps) {
  return (
    <header className="mb-8 max-w-2xl">
      {eyebrow ? (
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-serif text-4xl leading-tight tracking-tight text-clinical-navy sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink/65">{description}</p>
    </header>
  )
}
