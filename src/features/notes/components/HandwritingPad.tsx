import { useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'

type Point = { x: number; y: number; pressure: number }
type Stroke = { points: Point[] }
type Props = { value: string; onChange: (value: string) => void }

export function HandwritingPad({ value, onChange }: Props) {
  const strokes: Stroke[] = (() => { try { return JSON.parse(value || '[]') as Stroke[] } catch { return [] } })()
  const [zoom, setZoom] = useState(1)
  const [active, setActive] = useState<Stroke | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const point = (event: React.PointerEvent<SVGSVGElement>): Point | null => {
    const rect = svg.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: (event.clientX - rect.left) / rect.width * 1000, y: (event.clientY - rect.top) / rect.height * 600, pressure: event.pressure || 0.5 }
  }
  const commit = (stroke: Stroke) => onChange(JSON.stringify([...strokes, stroke]))
  const path = (s: Stroke) => s.points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ')
  return <section className="space-y-2 rounded-xl border border-border p-3">
    <div className="flex flex-wrap items-center gap-2"><span className="mr-auto text-sm font-medium">Handwriting · S Pen</span>
      <Button type="button" variant="secondary" onClick={() => setZoom(z => Math.max(.5, z - .25))} aria-label="Zoom out">−</Button>
      <span className="text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
      <Button type="button" variant="secondary" onClick={() => setZoom(z => Math.min(3, z + .25))} aria-label="Zoom in">+</Button>
      <Button type="button" variant="ghost" onClick={() => onChange('')}>Clear ink</Button>
    </div>
    <div className="overflow-auto rounded-lg border border-border" style={{ touchAction: 'pan-y' }}>
      <svg ref={svg} viewBox="0 0 1000 600" className="block w-full bg-white" style={{ minWidth: 480, height: 300 * zoom, touchAction: 'pan-y' }}
        onPointerDown={e => { if (e.pointerType === 'mouse' && e.button !== 0) return; const p = point(e); if (!p) return; e.currentTarget.setPointerCapture(e.pointerId); setActive({ points: [p] }) }}
        onPointerMove={e => { if (!active) return; const p = point(e); if (p) setActive(s => s ? { points: [...s.points, p] } : s) }}
        onPointerUp={() => { if (active) commit(active); setActive(null) }} onPointerCancel={() => setActive(null)}>
        {Array.from({length: 15}, (_, i) => <path key={i} d={`M 0 ${i*40} H 1000`} stroke="#e8edf0" strokeWidth="1" />)}
        {[...strokes, ...(active ? [active] : [])].map((s, i) => <path key={i} d={path(s)} fill="none" stroke="#173b53" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
    </div>
    <p className="text-xs text-ink-muted">Use the pen to write. Handwriting is saved as ink strokes, not converted to text.</p>
  </section>
}
