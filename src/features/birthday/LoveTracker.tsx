import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CalendarHeart,
  Clock3,
  Globe2,
  Heart,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/context'

const INDIA = { name: 'Kolkata', zone: 'Asia/Kolkata', lat: 22.5726, lon: 88.3639 }
const RUSSIA = { name: 'Moscow', zone: 'Europe/Moscow', lat: 55.7558, lon: 37.6173 }
const fmtClock = (zone: string, date: Date) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(date)
const distanceKm = (a: typeof INDIA, b: typeof RUSSIA) => {
  const rad = (v: number) => v * Math.PI / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)))
}
function countdown(target: string, now: Date) {
  const end = new Date(target)
  if (!Number.isFinite(end.getTime())) return null
  const seconds = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000))
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds % 86400 / 3600), minutes: Math.floor(seconds % 3600 / 60), seconds: seconds % 60 }
}

/** A shared couple space, distinct from the account-owner-only birthday gift. */
export function LoveTracker() {
  const { user } = useAuth()
  const [spaceId, setSpaceId] = useState<string | null>(null)
  const [membershipLoading, setMembershipLoading] = useState(true)
  const [loadRevision, setLoadRevision] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const [heartPending, setHeartPending] = useState(false)
  const [heartSent, setHeartSent] = useState(false)
  const [heartNotice, setHeartNotice] = useState('')
  const [incomingHearts, setIncomingHearts] = useState(0)
  const [error, setError] = useState('')
  const [memories, setMemories] = useState<Array<{ id: string; title: string; body: string; occurred_on: string }>>([])
  const [memoryTitle, setMemoryTitle] = useState('')
  const [memoryBody, setMemoryBody] = useState('')
  const [memoryDate, setMemoryDate] = useState(new Date().toISOString().slice(0, 10))
  const [countdowns, setCountdowns] = useState<Array<{ id: string; title: string; target_at: string; timezone: string }>>([])
  const [countdownTitle, setCountdownTitle] = useState('')
  const [countdownAt, setCountdownAt] = useState('')
  const [countdownZone, setCountdownZone] = useState('Asia/Kolkata')
  const [hearts, setHearts] = useState(0)

  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!supabase || !user?.id) return
    let active = true
    let channel: ReturnType<typeof supabase.channel> | null = null
    const load = async () => {
      setMembershipLoading(true)
      const membership = await supabase!.from('couple_space_members').select('space_id').eq('user_id', user.id).maybeSingle()
      if (!active) return
      if (membership.error || !membership.data) {
        setMembershipLoading(false)
        setError('This account has not been added to the private Pooja × Ayush space yet. Complete the trusted setup step to activate sharing.')
        return
      }
      const currentSpaceId = membership.data.space_id
      setSpaceId(currentSpaceId)
      const [memoryResult, heartResult] = await Promise.all([
        supabase!.from('couple_memories').select('id,title,body,occurred_on').eq('space_id', currentSpaceId).order('occurred_on', { ascending: false }).limit(30),
        supabase!.from('couple_hearts').select('id', { count: 'exact', head: true }).eq('space_id', currentSpaceId),
      ])
      const countdownResult = await supabase!.from('couple_countdowns').select('id,title,target_at,timezone').eq('space_id', currentSpaceId).order('target_at', { ascending: true })
      if (!active) return
      if (memoryResult.error || heartResult.error || countdownResult.error) {
        setMembershipLoading(false)
        setError('The shared space is not set up yet. Apply the included Supabase migration, then refresh.')
        return
      }
      setMembershipLoading(false)
      setError('')
      setMemories(memoryResult.data ?? [])
      setHearts(heartResult.count ?? 0)
      setCountdowns(countdownResult.data ?? [])
      channel = supabase!.channel('couple-space-live')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_hearts', filter: `space_id=eq.${currentSpaceId}` }, (payload) => {
          if (payload.new.sender_id !== user.id) {
            setHearts((count) => count + 1)
            setIncomingHearts((count) => count + 1)
            if (document.visibilityState === 'visible') setHeartNotice('A heart just arrived from your favourite person.')
          }
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_memories', filter: `space_id=eq.${currentSpaceId}` }, (payload) => {
          const row = payload.new as { id: string; title: string; body: string; occurred_on: string }
          setMemories((current) => current.some((item) => item.id === row.id) ? current : [row, ...current].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)))
        })
        .subscribe()
    }
    void load()
    return () => { active = false; if (channel) void supabase?.removeChannel(channel) }
  }, [user?.id, loadRevision])

  const distance = useMemo(() => distanceKm(INDIA, RUSSIA), [])
  async function addCountdown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !spaceId || !user?.id || !countdownTitle.trim() || !countdownAt) return
    const target = new Date(countdownAt)
    if (!Number.isFinite(target.getTime()) || target.getTime() <= Date.now()) { setError('Choose a future date and time.'); return }
    const { data, error: insertError } = await supabase.from('couple_countdowns').insert({ space_id: spaceId, created_by: user.id, title: countdownTitle.trim(), target_at: target.toISOString(), timezone: countdownZone }).select('id,title,target_at,timezone').single()
    if (insertError || !data) { setError('Countdown could not be saved.'); return }
    setCountdowns((current) => [...current, data].sort((a,b) => a.target_at.localeCompare(b.target_at)))
    setCountdownTitle(''); setCountdownAt('')
  }
  const countdownLabel = (target: string) => {
    const value = countdown(target, now)
    return value ? `${value.days}d ${value.hours}h ${value.minutes}m ${value.seconds}s` : 'Choose a date'
  }

  async function sendHeart() {
    if (!supabase || !spaceId || !user?.id || heartPending) return
    setHeartSent(false)
    setHeartNotice('')
    setHeartPending(true)
    setError('')
    const { error: insertError } = await supabase.from('couple_hearts').insert({ space_id: spaceId, sender_id: user?.id, kind: 'heart' })
    if (insertError) setError('Your heart could not be sent. Please try again.')
    else setHeartSent(true)
    setHeartPending(false)
  }

  async function addMemory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !spaceId || !user?.id || !memoryTitle.trim()) return
    setError('')
    if (!spaceId || !user?.id) { setError('The shared space is not provisioned yet.'); return }
    const { data, error: insertError } = await supabase.from('couple_memories').insert({
      space_id: spaceId, author_id: user.id,
      title: memoryTitle.trim(), body: memoryBody.trim(), occurred_on: memoryDate,
    }).select('id,title,body,occurred_on').single()
    if (insertError || !data) { setError('Memory could not be saved. Check the shared-space migration.'); return }
    setMemories((current) => [data, ...current].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)))
    setMemoryTitle(''); setMemoryBody('')
  }

  const clockCard = (label: string, city: typeof INDIA) => (
    <Card key={label}>
      <CardContent className="p-5">
        <p className="flex items-center gap-2 text-sm font-medium text-ink-muted"><MapPin className="size-4 text-muted-teal" />{label} · {city.name}</p>
        <p className="mt-2 text-2xl font-semibold tabular-nums text-clinical-navy sm:text-3xl">{fmtClock(city.zone, now)}</p>
        <p className="mt-1 text-xs text-ink-muted">{city.zone}</p>
      </CardContent>
    </Card>
  )

  return (
    <section className="mt-10 space-y-6" aria-labelledby="love-tracker-title" aria-busy={membershipLoading}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">A shared little universe</p>
          <h2 id="love-tracker-title" className="mt-2 font-serif text-3xl text-clinical-navy sm:text-4xl">Pooja <span className="text-muted-teal">×</span> Ayush</h2>
          <p className="mt-2 text-sm text-ink-muted">Two places, one connection.</p>
        </div>
        <div className="rounded-full border border-muted-teal/25 bg-soft-teal px-3 py-1.5 text-xs font-medium text-clinical-navy">Private couple space</div>
      </div>

      <Card className="overflow-hidden border-muted-teal/25">
        <CardHeader>
          <div className="flex items-center gap-2 text-sm font-semibold text-clinical-navy"><Globe2 className="size-4 text-muted-teal" /> Our world</div>
          <p className="text-sm text-ink-muted">A connection between Kolkata and Moscow.</p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="relative overflow-hidden rounded-2xl border border-muted-teal/15 bg-gradient-to-br from-[#e8f2ef] via-[#f5f3ed] to-[#d7e9e3] p-5 sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-white/50 blur-3xl" />
            <svg viewBox="0 0 720 300" role="img" aria-label="Stylised map connection between Kolkata, India and Moscow, Russia" className="relative mx-auto w-full max-w-3xl">
              <defs><linearGradient id="loveArc" x1="0" x2="1"><stop stopColor="#4e817d"/><stop offset="1" stopColor="#102c3a"/></linearGradient></defs>
              <path d="M0 155 C80 90 145 100 210 132 S340 200 410 135 S570 60 720 110" fill="none" stroke="#b9d5cc" strokeWidth="2" strokeDasharray="5 9"/>
              <path d="M188 150 Q360 -10 552 94" fill="none" stroke="url(#loveArc)" strokeWidth="3" strokeDasharray="7 8" strokeLinecap="round"/>
              <circle cx="188" cy="150" r="10" fill="#4e817d"/><circle cx="188" cy="150" r="20" fill="#4e817d" opacity=".15"/>
              <circle cx="552" cy="94" r="10" fill="#102c3a"/><circle cx="552" cy="94" r="20" fill="#102c3a" opacity=".12"/>
              <text x="188" y="190" textAnchor="middle" fill="#102c3a" fontSize="17" fontWeight="600">Kolkata</text>
              <text x="552" y="134" textAnchor="middle" fill="#102c3a" fontSize="17" fontWeight="600">Moscow</text>
              <text x="370" y="70" textAnchor="middle" fill="#4e817d" fontSize="20">♡</text>
              <text x="360" y="264" textAnchor="middle" fill="#52636a" fontSize="15">{distance.toLocaleString('en-IN')} km apart · still connected</text>
            </svg>
            <p className="relative text-center text-xs text-ink-muted">Illustrative connection map · city coordinates are used for distance.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">{clockCard('Ayush', INDIA)}{clockCard('Pooja', RUSSIA)}</div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><div className="flex items-center gap-2 font-semibold text-clinical-navy"><Heart className="size-4 text-muted-teal"/> Send a heart</div></CardHeader>
          <CardContent>
            <Button disabled={heartPending} onClick={() => void sendHeart()}><Heart className="size-4"/> {heartPending ? 'Sending…' : 'Send Pooja a heart'}</Button>
            {(heartSent || heartNotice) && <p className="mt-3 text-sm text-muted-teal" role="status">{heartNotice || 'Your heart has been sent.'}</p>}
            {incomingHearts > 0 && <p className="mt-2 text-xs text-ink-muted">{incomingHearts} new heart{incomingHearts === 1 ? '' : 's'} received while you were here.</p>}
            {hearts > 0 && <p className="mt-2 text-xs text-ink-muted">{hearts.toLocaleString()} hearts shared in this space</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div className="flex items-center gap-2 font-semibold text-clinical-navy"><CalendarHeart className="size-4 text-muted-teal"/> Our countdowns</div><p className="text-sm text-ink-muted">Shared dates stay in your private couple space.</p></CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(event) => void addCountdown(event)} className="grid gap-3 sm:grid-cols-2">
              <Input label="What are we waiting for?" required value={countdownTitle} onChange={(event) => setCountdownTitle(event.target.value)} placeholder="Pooja’s birthday / next visit"/>
              <Input label="Date and time" type="datetime-local" required value={countdownAt} onChange={(event) => setCountdownAt(event.target.value)}/>
              <label className="block text-sm font-medium text-clinical-navy">Timezone
                <select className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={countdownZone} onChange={(event) => setCountdownZone(event.target.value)}>
                  <option value="Asia/Kolkata">India · Kolkata</option><option value="Europe/Moscow">Russia · Moscow</option>
                </select>
              </label>
              <div className="flex items-end"><Button type="submit">Save countdown</Button></div>
            </form>
            <div className="grid gap-3 sm:grid-cols-2">
              {countdowns.map((item) => <div key={item.id} className="rounded-xl bg-soft-teal p-3"><p className="text-sm font-semibold text-clinical-navy">{item.title}</p><p className="mt-1 font-semibold tabular-nums text-clinical-navy">{countdownLabel(item.target_at)}</p><p className="mt-1 text-xs text-ink-muted">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: item.timezone }).format(new Date(item.target_at))} · {item.timezone}</p></div>)}
              {!countdowns.length && <p className="rounded-xl bg-surface-subtle p-4 text-sm text-ink-muted">Add the first date you both want to count down to.</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><div className="flex items-center gap-2 font-semibold text-clinical-navy"><Sparkles className="size-4 text-muted-teal"/> Our memories</div><p className="text-sm text-ink-muted">Little moments worth keeping together.</p></CardHeader>
        <CardContent>
          <form onSubmit={(event) => void addMemory(event)} className="grid gap-3 sm:grid-cols-2">
            <Input label="Memory title" required value={memoryTitle} onChange={(event) => setMemoryTitle(event.target.value)} placeholder="The day we first…"/>
            <Input label="Date" type="date" required value={memoryDate} onChange={(event) => setMemoryDate(event.target.value)}/>
            <div className="sm:col-span-2"><Input label="A little note" value={memoryBody} onChange={(event) => setMemoryBody(event.target.value)} placeholder="What made this moment special?"/></div>
            <div><Button type="submit"><Send className="size-4"/> Save memory</Button></div>
          </form>
          <div className="mt-5 space-y-3">
            {memories.length ? memories.map((memory) => <article key={memory.id} className="rounded-xl border border-border bg-white/70 p-4"><p className="font-semibold text-clinical-navy">{memory.title}</p><p className="mt-1 text-xs text-ink-muted">{memory.occurred_on}</p>{memory.body && <p className="mt-2 whitespace-pre-wrap text-sm text-ink/75">{memory.body}</p>}</article>) : <p className="rounded-xl bg-surface-subtle p-4 text-sm text-ink-muted">Your first shared memory is waiting to be added.</p>}
          </div>
        </CardContent>
      </Card>
      {membershipLoading && <p className="text-sm text-ink-muted" role="status">Connecting your shared space…</p>}
      {error && <div className="space-y-2"><ErrorMessage>{error}</ErrorMessage><Button variant="secondary" onClick={() => { setError(''); setLoadRevision((value) => value + 1) }}>Retry connection</Button></div>}
      <p className="flex items-center gap-2 text-xs text-ink-muted"><Clock3 className="size-3.5"/> Clocks update locally every second. Shared events sync through your private MEDORA account.</p>
    </section>
  )
}
