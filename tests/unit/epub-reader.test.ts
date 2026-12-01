import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadEpubArchive, readEpubChapter, searchEpubArchive } from '../../src/lib/epub'

async function makeEpub() {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })
  zip.file(
    'META-INF/container.xml',
    '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  )
  zip.file(
    'OPS/package.opf',
    '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>MEDORA Test Anatomy</dc:title></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="chapter1" href="chapter1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter1"/></spine></package>',
  )
  zip.file(
    'OPS/nav.xhtml',
    '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><nav epub:type="toc" xmlns:epub="http://www.idpf.org/2007/ops"><ol><li><a href="chapter1.xhtml">Foundations of Anatomy</a></li></ol></nav></body></html>',
  )
  zip.file(
    'OPS/chapter1.xhtml',
    '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Foundations</title><script>window.hacked = true</script></head><body><h1>Foundations of Anatomy</h1><p>The femur is the longest bone in the human body.</p><img src="https://attacker.example/track.png" onerror="window.hacked=true"/><a href="javascript:alert(1)">unsafe link</a></body></html>',
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

describe('private EPUB reader', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens a private EPUB, resolves its contents and searches all chapter text locally', async () => {
    const buffer = await makeEpub()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => buffer,
    })
    vi.stubGlobal('fetch', fetchMock)

    const archive = await loadEpubArchive('https://private.example/signed-epub')

    expect(archive.title).toBe('MEDORA Test Anatomy')
    expect(archive.chapters).toMatchObject([
      { title: 'Foundations of Anatomy', index: 0, href: 'OPS/chapter1.xhtml' },
    ])
    expect(fetchMock).toHaveBeenCalledWith(
      'https://private.example/signed-epub',
      expect.objectContaining({ credentials: 'omit' }),
    )

    const hits = await searchEpubArchive(archive, 'femur longest')
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({
      chapterIndex: 0,
      title: 'Foundations of Anatomy',
      matches: 2,
    })
    expect(hits[0]?.snippet).toContain('femur')
  })

  it('renders chapter content in a sandbox-safe document and removes scripts and remote tracking', async () => {
    const buffer = await makeEpub()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => buffer,
      }),
    )

    const archive = await loadEpubArchive('https://private.example/book.epub')
    const html = await readEpubChapter(archive, archive.chapters[0]!)

    expect(html).toContain('Foundations of Anatomy')
    expect(html).toContain('The femur is the longest bone')
    expect(html).toContain('Content-Security-Policy')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('onerror')
    expect(html).not.toContain('attacker.example')
    expect(html).not.toContain('javascript:')
  })

  it('rejects a failed private file response with a useful error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
    )
    await expect(loadEpubArchive('https://private.example/expired')).rejects.toThrow(
      'This EPUB could not be downloaded from your private library.',
    )
  })
})
