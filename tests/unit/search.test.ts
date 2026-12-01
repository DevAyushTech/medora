import { beforeEach, describe, expect, it, vi } from 'vitest'

const { loadWorkspace, loadNotesWorkspace, loadProjectsWorkspace } = vi.hoisted(() => ({
  loadWorkspace: vi.fn(),
  loadNotesWorkspace: vi.fn(),
  loadProjectsWorkspace: vi.fn(),
}))

vi.mock('../../src/lib/data/study', () => ({ loadWorkspace }))
vi.mock('../../src/lib/data/notesProjects', () => ({
  loadNotesWorkspace,
  loadProjectsWorkspace,
}))

import {
  fetchPubMedAbstract,
  searchBookshelf,
  searchPubMed,
  searchMyWorkspace,
} from '../../src/lib/data/search'

const subjectId = '11111111-1111-4111-8111-111111111111'
const topicId = '22222222-2222-4222-8222-222222222222'

describe('MEDORA search', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    loadWorkspace.mockResolvedValue({
      subjects: [
        {
          id: subjectId,
          name: 'Anatomy',
          description: 'Human body structure',
          archived: false,
        },
      ],
      topics: [
        {
          id: topicId,
          subject_id: subjectId,
          title: 'Brachial plexus',
          archived: false,
        },
      ],
    })
    loadNotesWorkspace.mockResolvedValue({
      folders: [{ id: 'folder-1', name: 'Lecture Notes' }],
      notes: [
        {
          id: 'note-1',
          folder_id: 'folder-1',
          title: 'Upper limb nerves',
          body: 'The brachial plexus is formed by the anterior rami of spinal nerves C5 to T1.',
        },
      ],
      files: [
        {
          id: 'file-1',
          file_name: 'brachial-plexus-diagram.pdf',
          project_folder_id: null,
        },
      ],
    })
    loadProjectsWorkspace.mockResolvedValue({
      projects: [
        {
          id: 'project-1',
          title: 'Anatomy presentation',
          description: 'A study project about the brachial plexus',
          status: 'in_progress',
        },
      ],
      documents: [
        {
          id: 'document-1',
          project_id: 'project-1',
          title: 'Nerve roots',
          body: 'The brachial plexus receives contributions from C5, C6, C7, C8 and T1.',
        },
      ],
      files: [],
    })
  })

  it('searches the signed-in curriculum, notes, project writing and file names', async () => {
    const results = await searchMyWorkspace('brachial plexus')

    expect(
      results.some(
        (result) => result.kind === 'Topic' && result.title === 'Brachial plexus',
      ),
    ).toBe(true)
    expect(
      results.some(
        (result) => result.kind === 'Note' && result.title === 'Upper limb nerves',
      ),
    ).toBe(true)
    expect(
      results.some(
        (result) =>
          result.kind === 'Project' && result.title === 'Anatomy presentation',
      ),
    ).toBe(true)
    expect(
      results.some(
        (result) =>
          result.kind === 'Project document' && result.title === 'Nerve roots',
      ),
    ).toBe(true)
    expect(
      results.some(
        (result) =>
          result.kind === 'File' && result.title === 'brachial-plexus-diagram.pdf',
      ),
    ).toBe(true)
  })

  it('does not return unrelated private records for an all-terms query', async () => {
    const results = await searchMyWorkspace('brachial cardiology')

    expect(results).toHaveLength(0)
  })

  it('returns no records for an empty query without loading private data', async () => {
    await expect(searchMyWorkspace('   ')).resolves.toEqual([])
    expect(loadWorkspace).not.toHaveBeenCalled()
    expect(loadNotesWorkspace).not.toHaveBeenCalled()
    expect(loadProjectsWorkspace).not.toHaveBeenCalled()
  })

  it('searches PubMed and marks records with free full text in PMC', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ esearchresult: { idlist: ['123456'] } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          result: {
            uids: ['123456'],
            '123456': {
              title: 'Anatomy of the brachial plexus',
              authors: [{ name: 'Example A' }],
              fulljournalname: 'Medical Journal',
              pubdate: '2025 Jan',
              articleids: [{ idtype: 'pmc', value: 'PMC123456' }],
            },
          },
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const results = await searchPubMed('brachial plexus')

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(results[0]).toMatchObject({
      pmid: '123456',
      title: 'Anatomy of the brachial plexus',
      year: '2025',
      freeFullText: true,
      href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC123456/',
    })
    vi.unstubAllGlobals()
  })

  it('fetches a selected PubMed abstract for source-grounded tutor context', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () =>
        '<PubmedArticleSet><PubmedArticle><MedlineCitation><Article><ArticleTitle>Cardiac action potential</ArticleTitle><Abstract><AbstractText Label="BACKGROUND">The cardiac action potential differs between pacemaker and contractile cells.</AbstractText><AbstractText>Ion channels shape each phase.</AbstractText></Abstract></Article></MedlineCitation></PubmedArticle></PubmedArticleSet>',
    })
    vi.stubGlobal('fetch', fetchMock)

    const source = await fetchPubMedAbstract('123456')

    expect(source).toMatchObject({
      pmid: '123456',
      title: 'Cardiac action potential',
      text: 'BACKGROUND: The cardiac action potential differs between pacemaker and contractile cells.\n\nIon channels shape each phase.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/123456/',
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    await expect(fetchPubMedAbstract('not-a-pmid')).rejects.toThrow(
      /identifier is invalid/i,
    )
    vi.unstubAllGlobals()
  })

  it('searches NCBI Bookshelf and returns a chapter link with its parent book', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ esearchresult: { idlist: ['5938438'] } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          result: {
            uids: ['5938438'],
            '5938438': {
              title: 'Enhancing Healthcare Team Outcomes',
              pubdate: '2026/01/01 00:00',
              book: 'statpearls',
              bookaccessionid: 'NBK430685',
              chapteraccessionid: 'NBK535409',
              rtype: 'sec',
              bookinfo:
                '<Info><Path><Parent id="statpearls" role="source" type="book" uid="4403668"><Title>StatPearls</Title></Parent></Path></Info>',
            },
          },
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const results = await searchBookshelf('anatomy')

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(results[0]).toMatchObject({
      title: 'Enhancing Healthcare Team Outcomes',
      detail: 'StatPearls · Chapter / section',
      year: '2026',
      href: 'https://www.ncbi.nlm.nih.gov/books/NBK535409/',
    })
    vi.unstubAllGlobals()
  })

  it('does not call NCBI for a one-character query', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchPubMed('x')).resolves.toEqual([])
    await expect(searchBookshelf('x')).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
