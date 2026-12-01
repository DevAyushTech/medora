import JSZip from 'jszip'

export type EpubChapter = {
  id: string
  href: string
  title: string
  index: number
}

export type EpubArchive = {
  zip: JSZip
  title: string
  chapters: EpubChapter[]
}

export type EpubSearchHit = {
  chapterIndex: number
  title: string
  snippet: string
  matches: number
}

function parseXml(source: string, label: string) {
  const document = new DOMParser().parseFromString(source, 'application/xml')
  if (document.querySelector('parsererror')) {
    throw new Error(`This EPUB contains an invalid ${label} document.`)
  }
  return document
}

function byLocalName(root: Document | Element, name: string) {
  return Array.from(root.getElementsByTagName('*')).filter(
    (element) => element.localName.toLocaleLowerCase() === name.toLocaleLowerCase(),
  )
}

function normalizeArchivePath(path: string) {
  const parts: string[] = []
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(decodeURIComponent(part))
  }
  return parts.join('/')
}

function resolveArchivePath(baseFile: string, href: string) {
  const cleanHref = href.split('#')[0]?.split('?')[0] ?? ''
  const directory = baseFile.includes('/')
    ? baseFile.slice(0, baseFile.lastIndexOf('/') + 1)
    : ''
  return normalizeArchivePath(`${directory}${cleanHref}`)
}

function getZipText(zip: JSZip, path: string) {
  const file = zip.file(path)
  if (!file) throw new Error(`An EPUB resource is missing: ${path}`)
  return file.async('string')
}

function getBookTitle(opf: Document) {
  const title = byLocalName(opf, 'title').find((element) =>
    element.parentElement?.localName.toLocaleLowerCase().includes('metadata'),
  )
  return title?.textContent?.trim() || 'Untitled ebook'
}

export async function loadEpubArchive(
  url: string,
  signal?: AbortSignal,
): Promise<EpubArchive> {
  const response = await fetch(url, {
    credentials: 'omit',
    signal: signal ?? AbortSignal.timeout(30000),
  })
  if (!response.ok)
    throw new Error('This EPUB could not be downloaded from your private library.')
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength > 50 * 1024 * 1024) {
    throw new Error('This EPUB is larger than the 50 MB reader limit.')
  }

  const zip = await JSZip.loadAsync(buffer)
  const entries = Object.values(zip.files)
  if (entries.length > 2500) {
    throw new Error('This EPUB contains too many archive entries to open safely.')
  }
  const uncompressedBytes = entries.reduce((total, entry) => {
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data
      ?.uncompressedSize
    return total + (typeof size === 'number' ? size : 0)
  }, 0)
  if (uncompressedBytes > 180 * 1024 * 1024) {
    throw new Error('This EPUB expands beyond the reader safety limit.')
  }

  const container = parseXml(
    await getZipText(zip, 'META-INF/container.xml'),
    'container',
  )
  const rootfile = byLocalName(container, 'rootfile')[0]
  const opfPath = rootfile?.getAttribute('full-path')
  if (!opfPath) throw new Error('This EPUB is missing its package document.')
  const normalizedOpfPath = normalizeArchivePath(opfPath)
  const opf = parseXml(await getZipText(zip, normalizedOpfPath), 'package')
  const manifest = new Map<
    string,
    { href: string; properties: string; mediaType: string }
  >()
  for (const item of byLocalName(opf, 'item')) {
    const id = item.getAttribute('id')
    const href = item.getAttribute('href')
    if (!id || !href) continue
    manifest.set(id, {
      href: resolveArchivePath(normalizedOpfPath, href),
      properties: item.getAttribute('properties') ?? '',
      mediaType: item.getAttribute('media-type') ?? '',
    })
  }

  const spine = byLocalName(opf, 'itemref')
  const chapters: EpubChapter[] = []
  for (const itemref of spine) {
    const idref = itemref.getAttribute('idref')
    const item = idref ? manifest.get(idref) : undefined
    if (
      !idref ||
      !item ||
      !/application\/xhtml\+xml|text\/html/i.test(item.mediaType)
    ) {
      continue
    }
    chapters.push({
      id: idref,
      href: item.href,
      title: `Chapter ${chapters.length + 1}`,
      index: chapters.length,
    })
  }
  if (!chapters.length) throw new Error('This EPUB does not contain readable chapters.')

  const navItem = [...manifest.values()].find((item) =>
    item.properties.split(/\s+/).includes('nav'),
  )
  if (navItem) {
    const navDoc = parseXml(await getZipText(zip, navItem.href), 'navigation')
    const navLabels = new Map<string, string>()
    for (const anchor of byLocalName(navDoc, 'a')) {
      const href = anchor.getAttribute('href')
      const label = anchor.textContent?.replace(/\s+/g, ' ').trim()
      if (!href || !label) continue
      navLabels.set(resolveArchivePath(navItem.href, href), label)
    }
    for (const chapter of chapters) {
      const label = navLabels.get(chapter.href)
      if (label) chapter.title = label
    }
  }

  const ncxId = byLocalName(opf, 'spine')[0]?.getAttribute('toc')
  const ncxItem = ncxId ? manifest.get(ncxId) : undefined
  if (ncxItem && chapters.every((chapter) => chapter.title.startsWith('Chapter '))) {
    const ncx = parseXml(await getZipText(zip, ncxItem.href), 'table of contents')
    for (const point of byLocalName(ncx, 'navpoint')) {
      const source = byLocalName(point, 'content')[0]?.getAttribute('src')
      const label = byLocalName(point, 'text')[0]?.textContent?.trim()
      if (!source || !label) continue
      const path = resolveArchivePath(ncxItem.href, source)
      const chapter = chapters.find((item) => item.href === path)
      if (chapter) chapter.title = label
    }
  }

  return { zip, title: getBookTitle(opf), chapters }
}

export async function readEpubChapter(
  archive: EpubArchive,
  chapter: EpubChapter,
): Promise<string> {
  const source = await getZipText(archive.zip, chapter.href)
  const document = parseXml(source, 'chapter')
  document
    .querySelectorAll(
      'script,style,iframe,object,embed,form,link,meta,base,svg,math,video,audio',
    )
    .forEach((node) => node.remove())

  for (const element of Array.from(document.getElementsByTagName('*'))) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLocaleLowerCase()
      if (
        name.startsWith('on') ||
        ['style', 'srcset', 'href', 'xlink:href'].includes(name)
      ) {
        element.removeAttribute(attribute.name)
      }
    }
  }

  const imagePromises = Array.from(document.querySelectorAll('img[src]')).map(
    async (image) => {
      const original = image.getAttribute('src') ?? ''
      if (!original || /^(?:https?:|data:|\/\/)/i.test(original)) {
        image.remove()
        return
      }
      const imagePath = resolveArchivePath(chapter.href, original)
      const file = archive.zip.file(imagePath)
      if (!file) {
        image.remove()
        return
      }
      const base64 = await file.async('base64')
      const extension = imagePath.split('.').pop()?.toLocaleLowerCase()
      const mime =
        extension === 'png'
          ? 'image/png'
          : extension === 'gif'
            ? 'image/gif'
            : extension === 'webp'
              ? 'image/webp'
              : extension === 'svg'
                ? 'image/svg+xml'
                : 'image/jpeg'
      image.setAttribute('src', `data:${mime};base64,${base64}`)
      image.setAttribute('loading', 'lazy')
      image.setAttribute('alt', image.getAttribute('alt') ?? '')
    },
  )
  await Promise.all(imagePromises)

  const body = document.body ?? document.documentElement
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;padding:clamp(18px,4vw,44px);color:#263b40;background:#fff;font:16px/1.8 Georgia,serif}h1,h2,h3,h4{color:#20383e;line-height:1.3;font-family:Georgia,serif;margin:1.6em 0 .65em}h1{font-size:2rem}h2{font-size:1.6rem}h3{font-size:1.3rem}p,ul,ol,blockquote,table,figure{margin:0 0 1.2em}li{margin:.35em 0}img{display:block;max-width:100%;height:auto;margin:1.2em auto}table{border-collapse:collapse;width:100%;font:14px/1.5 system-ui,sans-serif}td,th{border:1px solid #d9dfdc;padding:8px;text-align:left}blockquote{border-left:3px solid #7caaa0;padding-left:1em;color:#52696c}sup,sub{line-height:0}hr{border:0;border-top:1px solid #d9dfdc;margin:2em 0}
</style>
</head>
<body>${body.innerHTML}</body>
</html>`
}

export async function searchEpubArchive(
  archive: EpubArchive,
  query: string,
): Promise<EpubSearchHit[]> {
  const terms = query.trim().toLocaleLowerCase().split(' ').filter(Boolean)
  if (terms.length === 0) return []
  const hits: EpubSearchHit[] = []
  for (const chapter of archive.chapters) {
    const source = await getZipText(archive.zip, chapter.href)
    const document = parseXml(source, 'chapter')
    document.querySelectorAll('script,style,svg').forEach((node) => node.remove())
    const bodyText = byLocalName(document, 'body')[0]?.textContent
    const text = (bodyText ?? document.documentElement.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim()
    const normalized = text.toLocaleLowerCase()
    const positions = terms.map((term) => normalized.indexOf(term))
    if (positions.some((position) => position < 0)) continue
    const first = Math.min(...positions)
    let matches = 0
    for (const term of terms) {
      let offset = 0
      while ((offset = normalized.indexOf(term, offset)) >= 0) {
        matches += 1
        offset += term.length
      }
    }
    const start = Math.max(0, first - 90)
    const end = Math.min(text.length, first + terms[0].length + 140)
    hits.push({
      chapterIndex: chapter.index,
      title: chapter.title,
      snippet: `${start ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
      matches,
    })
    if (hits.length >= 100) break
  }
  return hits
}
