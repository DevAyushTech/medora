import { useEffect, useMemo, useState } from 'react'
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
  const [now, setNow] = useState(() => new Date())
  const [heartPending, setHeartPending] = useState(false)
  const [heartSent, setHeartSent] = useState(false)
  const [error, setError] = useState('')
  const [memories, setMemories] = useState<Array<{ id: string; title: string; body: string; occurred_on: string }>>([])
  const [memoryTitle, setMemoryTitle] = useState('')
  const [memoryBody, setMemoryBody] = useState('')
  const [memoryDate, setMemoryDate] = useState(new Date().toISOString().slice(0, 10))
  const [birthday, setBirthday] = useState('')
  const [meeting, setMeeting] = useState('')
  const [hearts, setHearts] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!supabase || !user?.id) return
    let active = true
    let channel: ReturnType<typeof supabase.channel> | null = null
    const load = async () => {
      const membership = await supabase!.from('couple_space_members').select('space_id').eq('user_id', user?.id ?? '').maybeSingle()
      if (!active) return
      if (membership.error || !membership.data) {
        setError('This account has not been added to the private Pooja × Ayush space yet. Complete the trusted setup step to activate sharing.')
        return
      }
      const currentSpaceId = membership.data.space_id
      setSpaceId(currentSpaceId)
      const [memoryResult, heartResult] = await Promise.all([
        supabase!.from('couple_memories').select('id,title,body,occurred_on').eq('space_id', currentSpaceId).order('occurred_on', { ascending: false }).limit(30),
        supabase!.from('couple_hearts').select('id', { count: 'exact', head: true }).eq('space_id', currentSpaceId),
      ])
      if (!active) return
      if (memoryResult.error || heartResult.error) {
        setError('The shared space is not set up yet. Apply the included Supabase migration, then refresh.')
        return
      }
      setMemories(memoryResult.data ?? [])
      setHearts(heartResult.count ?? 0)
      channel = supabase!.channel('couple-space-live')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_hearts', filter: `space_id=eq.${currentSpaceId}` }, () => {
          setHearts((count) => count + 1)
          if (document.visibilityState === 'visible') setHeartSent(true)
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_memories', filter: `space_id=eq.${currentSpaceId}` }, (payload) => {
          const row = payload.new as { id: string; title: string; body: string; occurred_on: string }
          setMemories((current) => current.some((item) => item.id === row.id) ? current : [row, ...current].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)))
        })
        .subscribe()
    }
    void load()
    return () => { active = false; if (channel) void supabase?.removeChannel(channel) }
  }, [user?.id])

  const distance = useMemo(() => distanceKm(INDIA, RUSSIA), [])
  const birthdayCountdown = birthday ? countdown(birthday, now) : null
  const meetingCountdown = meeting ? countdown(meeting, now) : null

  async function sendHeart() {
    if (!supabase || !spaceId || heartPending) return
    setHeartSent(false)
    setHeartPending(true); setHeartSent(false); setError('')
    if (!spaceId) { setHeartPending(false); setError('The shared space is not provisioned yet.'); return }
    const { error: insertError } = await supabase.from('couple_hearts').insert({ space_id: spaceId, sender_id: user?.id, kind: 'heart' })
    if (insertError) setError('Your heart could not be sent. Please try again.')
    else { setHearts((count) => count + 1); setHeartSent(true) }
    setHeartPending(false)
  }

  async function addMemory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !memoryTitle.trim()) return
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
    <section className="mt-10 space-y-6" aria-labelledby="love-tracker-title">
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
            {heartSent && <p className="mt-3 text-sm text-muted-teal" role="status">Your heart has been sent.</p>}
            {hearts > 0 && <p className="mt-2 text-xs text-ink-muted">{hearts.toLocaleString()} hearts shared in this space</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div className="flex items-center gap-2 font-semibold text-clinical-navy"><CalendarHeart className="size-4 text-muted-teal"/> Our countdowns</div></CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-sm font-medium text-clinical-navy">Pooja’s birthday <Input type="datetime-local" value={birthday} onChange={(event) => setBirthday(event.target.value)}/></label>
            <label className="block text-sm font-medium text-clinical-navy">Next meeting <Input type="datetime-local" value={meeting} onChange={(event) => setMeeting(event.target.value)}/></label>
            <div className="grid grid-cols-2 gap-3">
              {[['Birthday', birthdayCountdown], ['Meeting', meetingCountdown]].map(([label, value]) => {
                const parts = value as ReturnType<typeof countdown>
                return <div key={String(label)} className="rounded-xl bg-soft-teal p-3"><p className="text-xs text-ink-muted">{String(label)}</p><p className="mt-1 font-semibold tabular-nums text-clinical-navy">{parts ? `${parts.days}d ${parts.hours}h ${parts.minutes}m` : 'Choose a date'}</p></div>
              })}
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
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <p className="flex items-center gap-2 text-xs text-ink-muted"><Clock3 className="size-3.5"/> Clocks update locally every second. Shared events sync through your private MEDORA account.</p>
    </section>
  )
}
