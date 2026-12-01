import { firstYearCurriculum } from './firstYearCurriculum'
import { chuvsu2025Subjects } from './chuvsuOfficialPlan2025'
import { loadProjectsWorkspace, loadNotesWorkspace } from './notesProjects'
import { loadWorkspace } from './study'

export type WorkspaceSearchKind =
  | 'Subject'
  | 'Topic'
  | 'Course catalogue'
  | 'Study guide'
  | 'Note'
  | 'Project'
  | 'Project document'
  | 'File'

export type WorkspaceSearchResult = {
  id: string
  title: string
  detail: string
  kind: WorkspaceSearchKind
  href: string
}

export type ResearchSearchResult = {
  id: string
  pmid: string
  title: string
  detail: string
  year: string
  freeFullText: boolean
  href: string
}

export type PubMedSource = {
  pmid: string
  title: string
  text: string
  url: string
}

function normalize(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase().trim()
}

function matchesQuery(value: string, terms: string[]) {
  const haystack = normalize(value)
  return terms.every((term) => haystack.includes(term))
}

function excerpt(value: string, terms: string[], limit = 190) {
  const plain = value
    .replace(/[#>*_`()]/g, ' ')
    .replaceAll('[', ' ')
    .replaceAll(']', ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const haystack = normalize(plain)
  const positions = terms
    .map((term) => haystack.indexOf(term))
    .filter((position) => position >= 0)
  const index = positions.length ? Math.min(...positions) : 0
  const start = Math.max(0, index - 55)
  const text = plain.slice(start, start + limit)
  return `${start > 0 ? '…' : ''}${text}${start + limit < plain.length ? '…' : ''}`
}

export async function searchMyWorkspace(
  query: string,
): Promise<WorkspaceSearchResult[]> {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (!terms.length) return []

  const [workspace, notes, projects] = await Promise.all([
    loadWorkspace(),
    loadNotesWorkspace(),
    loadProjectsWorkspace(),
  ])
  const results: WorkspaceSearchResult[] = []
  const subjectNames = new Map(
    workspace.subjects.map((subject) => [subject.id, subject.name]),
  )

  for (const subject of workspace.subjects) {
    if (
      !subject.archived &&
      matchesQuery(`${subject.name} ${subject.description}`, terms)
    ) {
      results.push({
        id: `subject:${subject.id}`,
        title: subject.name,
        detail: subject.description || 'Your personal curriculum subject',
        kind: 'Subject',
        href: `/app/curriculum?subjectId=${encodeURIComponent(subject.id)}`,
      })
    }
  }

  for (const topic of workspace.topics) {
    if (topic.archived) continue
    const subject = subjectNames.get(topic.subject_id) ?? 'Curriculum'
    if (matchesQuery(`${topic.title} ${subject}`, terms)) {
      results.push({
        id: `topic:${topic.id}`,
        title: topic.title,
        detail: subject,
        kind: 'Topic',
        href: `/app/curriculum?subjectId=${encodeURIComponent(topic.subject_id)}&topicId=${encodeURIComponent(topic.id)}`,
      })
    }
  }

  for (const subject of chuvsu2025Subjects) {
    if (
      matchesQuery(
        `${subject.name} ${subject.officialName} ${subject.block} ${subject.group}`,
        terms,
      )
    ) {
      results.push({
        id: `catalogue:${subject.block}:${subject.name}`,
        title: subject.name,
        detail: `${subject.officialName} · ${subject.block} · Official programme index`,
        kind: 'Course catalogue',
        href: `/app/notes?subject=${encodeURIComponent(subject.name)}`,
      })
    }
  }

  for (const subject of firstYearCurriculum) {
    for (const topic of subject.topics) {
      if (!matchesQuery(`${topic} ${subject.name} ${subject.description}`, terms))
        continue
      const subjectRecord = workspace.subjects.find(
        (item) => normalize(item.name) === normalize(subject.name),
      )
      const topicRecord = workspace.topics.find(
        (item) =>
          item.subject_id === subjectRecord?.id &&
          normalize(item.title) === normalize(topic),
      )
      if (topicRecord) continue
      results.push({
        id: `guide:${subject.name}:${topic}`,
        title: topic,
        detail: `${subject.name} · Preloaded Year 1 foundation guide`,
        kind: 'Study guide',
        href: `/app/notes?subject=${encodeURIComponent(subject.name)}`,
      })
    }
  }

  const folderNames = new Map(notes.folders.map((folder) => [folder.id, folder.name]))
  for (const note of notes.notes) {
    const folder = note.folder_id ? folderNames.get(note.folder_id) : undefined
    if (!matchesQuery(`${note.title} ${note.body} ${folder ?? ''}`, terms)) continue
    results.push({
      id: `note:${note.id}`,
      title: note.title,
      detail: excerpt(note.body, terms) || folder || 'Private note',
      kind: 'Note',
      href: '/app/notes',
    })
  }

  for (const project of projects.projects) {
    if (
      !matchesQuery(`${project.title} ${project.description} ${project.status}`, terms)
    )
      continue
    results.push({
      id: `project:${project.id}`,
      title: project.title,
      detail: project.description || `Project · ${project.status.replaceAll('_', ' ')}`,
      kind: 'Project',
      href: '/app/projects',
    })
  }

  for (const document of projects.documents) {
    const project = projects.projects.find((item) => item.id === document.project_id)
    if (
      !matchesQuery(`${document.title} ${document.body} ${project?.title ?? ''}`, terms)
    )
      continue
    results.push({
      id: `project-document:${document.id}`,
      title: document.title,
      detail: `${project?.title ?? 'Project'} · ${excerpt(document.body, terms)}`,
      kind: 'Project document',
      href: '/app/projects',
    })
  }

  for (const file of [...notes.files, ...projects.files]) {
    if (!matchesQuery(file.file_name, terms)) continue
    const inProject = Boolean(file.project_folder_id)
    results.push({
      id: `file:${file.id}`,
      title: file.file_name,
      detail: inProject
        ? 'Private project attachment · filename search'
        : 'Private notes attachment · filename search',
      kind: 'File',
      href: inProject ? '/app/projects' : '/app/notes',
    })
  }

  const phrase = normalize(query)
  const relevance = (result: WorkspaceSearchResult) => {
    const title = normalize(result.title)
    const titleMatches = terms.filter((term) => title.includes(term)).length
    return (
      (title === phrase ? 100 : 0) +
      (title.startsWith(phrase) ? 45 : 0) +
      (title.includes(phrase) ? 25 : 0) +
      titleMatches * 8 +
      (result.kind === 'Note' || result.kind === 'Project document' ? 4 : 0)
    )
  }
  return results.sort((a, b) => relevance(b) - relevance(a)).slice(0, 100)
}

type PubMedSearchResponse = {
  esearchresult?: {
    idlist?: string[]
  }
}

type PubMedSummary = {
  title?: string
  authors?: Array<{ name?: string }>
  fulljournalname?: string
  pubdate?: string
  articleids?: Array<{ idtype?: string; value?: string }>
}

type PubMedSummaryResponse = {
  result?: Record<string, PubMedSummary | string[]>
}

export async function searchPubMed(
  query: string,
  signal?: AbortSignal,
): Promise<ResearchSearchResult[]> {
  const cleaned = query.trim()
  if (cleaned.length < 2) return []
  const requestSignal = signal ?? AbortSignal.timeout(15000)
  const searchParams = new URLSearchParams({
    db: 'pubmed',
    term: cleaned,
    retmode: 'json',
    retmax: '12',
    sort: 'date',
  })
  const searchResponse = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams.toString()}`,
    { headers: { Accept: 'application/json' }, signal: requestSignal },
  )
  if (!searchResponse.ok) {
    throw new Error('PubMed search is temporarily unavailable. Please try again.')
  }
  const searchPayload = (await searchResponse.json()) as PubMedSearchResponse
  const ids = searchPayload.esearchresult?.idlist ?? []
  if (!ids.length) return []

  const summaryParams = new URLSearchParams({
    db: 'pubmed',
    id: ids.join(','),
    retmode: 'json',
  })
  const summaryResponse = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams.toString()}`,
    { headers: { Accept: 'application/json' }, signal: requestSignal },
  )
  if (!summaryResponse.ok) {
    throw new Error('PubMed found results, but their details could not be loaded.')
  }
  const summaryPayload = (await summaryResponse.json()) as PubMedSummaryResponse
  const summaries = summaryPayload.result ?? {}

  return ids.flatMap((id) => {
    const summary = summaries[id]
    if (!summary || Array.isArray(summary)) return []
    const articleIds = summary.articleids ?? []
    const pmcId = articleIds.find((item) => item.idtype === 'pmc')?.value
    const doi = articleIds.find((item) => item.idtype === 'doi')?.value
    const href = pmcId
      ? `https://pmc.ncbi.nlm.nih.gov/articles/${encodeURIComponent(pmcId)}/`
      : `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(id)}/`
    const year = summary.pubdate?.match(/\d{4}/)?.[0] ?? 'Year not listed'
    const authors = (summary.authors ?? [])
      .map((author) => author.name)
      .filter(Boolean)
      .slice(0, 4)
      .join(', ')
    return [
      {
        id: `pubmed:${id}`,
        pmid: id,
        title: summary.title?.replace(/<[^>]*>/g, '') || 'Untitled publication',
        detail: [authors, summary.fulljournalname, doi ? `DOI: ${doi}` : '']
          .filter(Boolean)
          .join(' · '),
        year,
        freeFullText: Boolean(pmcId),
        href,
      },
    ]
  })
}

export async function fetchPubMedAbstract(
  pmid: string,
  signal?: AbortSignal,
): Promise<PubMedSource> {
  if (!/^\d+$/.test(pmid)) throw new Error('This PubMed record identifier is invalid.')
  const params = new URLSearchParams({
    db: 'pubmed',
    id: pmid,
    retmode: 'xml',
  })
  const response = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${params.toString()}`,
    {
      headers: { Accept: 'application/xml' },
      signal: signal ?? AbortSignal.timeout(15000),
    },
  )
  if (!response.ok) throw new Error('The PubMed abstract could not be loaded.')
  const xml = await response.text()
  const parsed = new DOMParser().parseFromString(xml, 'application/xml')
  if (parsed.querySelector('parsererror')) {
    throw new Error('PubMed returned an unreadable abstract.')
  }
  const article = parsed.querySelector('PubmedArticle')
  if (!article) throw new Error('No PubMed article was found for this record.')
  const title = article.querySelector('ArticleTitle')?.textContent?.trim()
  const abstract = Array.from(article.getElementsByTagName('AbstractText'))
    .map((node) => {
      const label = node.getAttribute('Label')
      const text = node.textContent?.replace(/\s+/g, ' ').trim() ?? ''
      return text ? `${label ? `${label}: ` : ''}${text}` : ''
    })
    .filter(Boolean)
    .join('\n\n')
  if (!abstract) throw new Error('This PubMed record does not provide an abstract.')
  return {
    pmid,
    title: title || `PubMed record ${pmid}`,
    text: abstract.slice(0, 12000),
    url: `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(pmid)}/`,
  }
}

type BookshelfSearchResponse = {
  esearchresult?: {
    idlist?: string[]
  }
}

type BookshelfSummary = {
  title?: string
  pubdate?: string
  bookinfo?: string
  book?: string
  bookaccessionid?: string
  chapteraccessionid?: string
  accessionid?: string
  rtype?: string
}

type BookshelfSummaryResponse = {
  result?: Record<string, BookshelfSummary | string[]>
}

export type BookshelfSearchResult = {
  id: string
  title: string
  detail: string
  year: string
  href: string
}

export async function searchBookshelf(
  query: string,
  signal?: AbortSignal,
): Promise<BookshelfSearchResult[]> {
  const cleaned = query.trim()
  if (cleaned.length < 2) return []
  const requestSignal = signal ?? AbortSignal.timeout(15000)
  const searchParams = new URLSearchParams({
    db: 'books',
    term: cleaned,
    retmode: 'json',
    retmax: '12',
  })
  const searchResponse = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams.toString()}`,
    { headers: { Accept: 'application/json' }, signal: requestSignal },
  )
  if (!searchResponse.ok) {
    throw new Error(
      'NCBI Bookshelf search is temporarily unavailable. Please try again.',
    )
  }
  const searchPayload = (await searchResponse.json()) as BookshelfSearchResponse
  const ids = searchPayload.esearchresult?.idlist ?? []
  if (!ids.length) return []

  const summaryParams = new URLSearchParams({
    db: 'books',
    id: ids.join(','),
    retmode: 'json',
  })
  const summaryResponse = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams.toString()}`,
    { headers: { Accept: 'application/json' }, signal: requestSignal },
  )
  if (!summaryResponse.ok) {
    throw new Error(
      'NCBI Bookshelf found results, but their details could not be loaded.',
    )
  }
  const summaryPayload = (await summaryResponse.json()) as BookshelfSummaryResponse
  const summaries = summaryPayload.result ?? {}

  return ids.flatMap((id) => {
    const summary = summaries[id]
    if (!summary || Array.isArray(summary)) return []
    const bookTitle = summary.bookinfo
      ?.match(/<Parent\b[^>]*type="book"[^>]*>\s*<Title>([\s\S]*?)<\/Title>/i)?.[1]
      ?.replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
    const accession =
      summary.chapteraccessionid ?? summary.accessionid ?? summary.bookaccessionid
    if (!accession) return []
    const year = summary.pubdate?.match(/\d{4}/)?.[0] ?? 'Year not listed'
    return [
      {
        id: `bookshelf:${id}`,
        title: summary.title?.replace(/<[^>]*>/g, '') || 'Untitled book section',
        detail: `${bookTitle || summary.book || 'NCBI Bookshelf'} · ${summary.rtype === 'book' ? 'Book' : 'Chapter / section'}`,
        year,
        href: `https://www.ncbi.nlm.nih.gov/books/${encodeURIComponent(accession)}/`,
      },
    ]
  })
}
