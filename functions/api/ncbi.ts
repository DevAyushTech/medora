interface PagesContext {
  request: Request
  waitUntil(promise: Promise<unknown>): void
}

const allowedEndpoints = new Set(['esearch.fcgi', 'esummary.fcgi', 'efetch.fcgi'])
const allowedDatabases = new Set(['pubmed', 'books'])

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const { request } = context
  const incoming = new URL(request.url)
  const endpoint = incoming.searchParams.get('endpoint') ?? ''
  const db = incoming.searchParams.get('db') ?? ''
  const term = incoming.searchParams.get('term') ?? ''
  const ids = incoming.searchParams.get('id') ?? ''
  if (term.length > 200 || ids.length > 240) {
    return Response.json(
      { error: 'Please narrow this literature search and try again.' },
      { status: 400 },
    )
  }
  if (!allowedEndpoints.has(endpoint) || !allowedDatabases.has(db)) {
    return Response.json(
      { error: 'Unsupported medical literature request.' },
      { status: 400 },
    )
  }

  const upstream = new URL(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/${endpoint}`)
  for (const [key, value] of incoming.searchParams) {
    if (key !== 'endpoint') upstream.searchParams.set(key, value)
  }
  upstream.searchParams.set('tool', 'medora')

  try {
    const cache = caches.default
    const cacheKey = new Request(upstream.toString(), { method: 'GET' })
    const cached = await cache.match(cacheKey)
    if (cached) return cached

    const response = await fetch(upstream, {
      headers: { Accept: request.headers.get('Accept') ?? 'application/json' },
      signal: AbortSignal.timeout(12000),
    })
    const body = await response.arrayBuffer()
    const headers = new Headers({
      'Cache-Control':
        endpoint === 'efetch.fcgi'
          ? 'public, max-age=60, s-maxage=600'
          : endpoint === 'esummary.fcgi'
            ? 'public, max-age=300, s-maxage=3600'
            : 'public, max-age=300, s-maxage=900',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Accept',
    })
    headers.set(
      'Content-Type',
      response.headers.get('Content-Type') ?? 'application/json; charset=utf-8',
    )
    const result = new Response(body, { status: response.status, headers })
    if (response.ok) {
      context.waitUntil(cache.put(cacheKey, result.clone()))
    }
    return result
  } catch {
    return Response.json(
      {
        error:
          'Medical literature search is temporarily unreachable. Please retry in a moment.',
      },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
