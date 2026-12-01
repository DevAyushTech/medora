import { readFile } from 'node:fs/promises'

const cataloguePath = new URL(
  '../src/lib/data/chuvsuOfficialPlan2025.ts',
  import.meta.url,
)
const catalogue = await readFile(cataloguePath, 'utf8')
const sourceUrl = catalogue.match(/url:\s*'([^']+)'/)?.[1]
const officialNames = [...catalogue.matchAll(/officialName:\s*'([\s\S]*?)'/g)].map(
  (match) => match[1].replace(/\s+/g, ' ').trim(),
)
const rpdIds = [...catalogue.matchAll(/^\s*rpdId:\s*(\d+),?$/gm)].map(
  (match) => match[1],
)

if (!sourceUrl || officialNames.length !== 90 || rpdIds.length !== 79) {
  throw new Error(
    'Unexpected local catalogue shape: ' +
      officialNames.length +
      ' subjects, ' +
      rpdIds.length +
      ' RPD links.',
  )
}

const response = await fetch(sourceUrl, {
  headers: { 'user-agent': 'MEDORA-curriculum-source-watch/1.0' },
  signal: AbortSignal.timeout(60_000),
})
if (!response.ok) {
  throw new Error('ChuvSU official plan returned HTTP ' + response.status + '.')
}

const normalize = (value) =>
  value
    .normalize('NFC')
    .toLocaleLowerCase('ru')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const html = await response.text()
const visibleText = normalize(
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
    .replace(/&#x([0-9a-f]+);/gi, (_, value) =>
      String.fromCodePoint(Number.parseInt(value, 16)),
    ),
)

const missingSubjects = officialNames.filter(
  (name) => !visibleText.includes(normalize(name)),
)
const normalizedHtml = html.toLocaleLowerCase('en')
const missingRpdIds = rpdIds.filter(
  (id) => !normalizedHtml.includes('rpdprinter.aspx?id=' + id),
)

if (missingSubjects.length || missingRpdIds.length) {
  const details = [
    missingSubjects.length
      ? 'Subject titles no longer found: ' + missingSubjects.join('; ')
      : '',
    missingRpdIds.length
      ? 'Official RPD links no longer found: ' + missingRpdIds.join(', ')
      : '',
  ].filter(Boolean)
  throw new Error(details.join('\n'))
}

console.log(
  'Verified ' +
    officialNames.length +
    ' official subject titles and ' +
    rpdIds.length +
    ' direct RPD links against ' +
    sourceUrl +
    '.',
)
