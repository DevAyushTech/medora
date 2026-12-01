interface PagesContext {
  request: Request
  waitUntil(promise: Promise<unknown>): void
}

const allowedEndpoints = new Set(['esearch.fcgi', 'esummary.fcgi', 'efetch.fcgi'])
const allowedDatabases = new Set(['pubmed', 'books'])

export const onRequestGet = async ({ request }: PagesContext): Promise<Response> => {
  const incoming = new URL(request.url)
  const endpoint = incoming.searchParams.get('endpoint') ?? ''
  const db = incoming.searchParams.get('db') ?? ''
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
    const response = await fetch(upstream, {
      headers: { Accept: request.headers.get('Accept') ?? 'application/json' },
      signal: AbortSignal.timeout(12000),
    })
    const body = await response.arrayBuffer()
    const headers = new Headers({
      'Cache-Control':
        endpoint === 'efetch.fcgi'
          ? 'private, max-age=60'
          : 'public, max-age=300, s-maxage=900',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Accept',
    })
    headers.set(
      'Content-Type',
      response.headers.get('Content-Type') ?? 'application/json; charset=utf-8',
    )
    return new Response(body, { status: response.status, headers })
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
