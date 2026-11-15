import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CalendarHeart,
  Clock3,
  Globe2,
  Heart,
  ImagePlus,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { CoupleGlobe } from './CoupleGlobe'
import { zonedDateTimeToIso } from './countdown'
import { supabase } from '../../lib/supabase/client'
import { useOptionalAuth } from '../auth/context'

const INDIA = { name: 'Kolkata', zone: 'Asia/Kolkata', lat: 22.5726, lon: 88.3639 }
const RUSSIA = { name: 'Moscow', zone: 'Europe/Moscow', lat: 55.7558, lon: 37.6173 }
const fmtClock = (zone: string, date: Date) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date)
const distanceKm = (a: typeof INDIA, b: typeof RUSSIA) => {
  const rad = (v: number) => (v * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)))
}
function countdown(target: string, now: Date) {
  const end = new Date(target)
  if (!Number.isFinite(end.getTime())) return null
  const seconds = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000))
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  }
}

/** A shared couple space, distinct from the account-owner-only birthday gift. */
export function LoveTracker() {
  const auth = useOptionalAuth()
  const user = auth?.user
  const [spaceId, setSpaceId] = useState<string | null>(null)
  const [membershipLoading, setMembershipLoading] = useState(true)
  const [loadRevision, setLoadRevision] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const [heartPending, setHeartPending] = useState(false)
  const [heartSent, setHeartSent] = useState(false)
  const [heartNotice, setHeartNotice] = useState('')
  const [incomingHearts, setIncomingHearts] = useState(0)
  const [error, setError] = useState('')
  const [memories, setMemories] = useState<
    Array<{ id: string; title: string; body: string; occurred_on: string }>
  >([])
  const [memoryTitle, setMemoryTitle] = useState('')
  const [memoryBody, setMemoryBody] = useState('')
  const [memoryDate, setMemoryDate] = useState(new Date().toISOString().slice(0, 10))
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const [countdowns, setCountdowns] = useState<
    Array<{ id: string; title: string; target_at: string; timezone: string }>
  >([])
  const [countdownTitle, setCountdownTitle] = useState('')
  const [countdownAt, setCountdownAt] = useState('')
  const [countdownZone, setCountdownZone] = useState('Asia/Kolkata')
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
      setMembershipLoading(true)
      try {
        const membership = await supabase!
          .from('couple_space_members')
          .select('space_id')
          .eq('user_id', user.id)
          .maybeSingle()
        if (!active) return
        if (membership.error) {
          setMembershipLoading(false)
          setError(
            'The shared-space database is not ready yet. Apply the couple-space migrations, then retry.',
          )
          return
        }
        if (!membership.data) {
          setMembershipLoading(false)
          setError(
            'This account has not been added to the private Pooja × Ayush space yet. Complete the trusted setup step to activate sharing.',
          )
          return
        }
        const currentSpaceId = membership.data.space_id
        setSpaceId(currentSpaceId)
        const [memoryResult, heartResult] = await Promise.all([
          supabase!
            .from('couple_memories')
            .select('id,title,body,occurred_on,image_path')
            .eq('space_id', currentSpaceId)
            .order('occurred_on', { ascending: false })
            .limit(30),
          supabase!
            .from('couple_hearts')
            .select('id', { count: 'exact', head: true })
            .eq('space_id', currentSpaceId),
        ])
        const countdownResult = await supabase!
          .from('couple_countdowns')
          .select('id,title,target_at,timezone')
          .eq('space_id', currentSpaceId)
          .order('target_at', { ascending: true })
        if (!active) return
        if (memoryResult.error || heartResult.error || countdownResult.error) {
          setMembershipLoading(false)
          setError(
            'The shared space is not set up yet. Apply the included Supabase migration, then refresh.',
          )
          return
        }
        setMembershipLoading(false)
        setError('')
        setMemories(memoryResult.data ?? [])
        const signedImages = await Promise.all(
          (memoryResult.data ?? [])
            .filter((item) => item.image_path)
            .map(async (item) => {
              const { data } = await supabase!.storage
                .from('couple-memory-photos')
                .createSignedUrl(item.image_path!, 3600)
              return data?.signedUrl ? ([item.id, data.signedUrl] as const) : null
            }),
        )
        if (!active) return
        setImageUrls(
          Object.fromEntries(
            signedImages.filter(
              (item): item is readonly [string, string] => item !== null,
            ),
          ),
        )
        setHearts(heartResult.count ?? 0)
        setCountdowns(countdownResult.data ?? [])
        channel = supabase!
          .channel('couple-space-live')
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'couple_hearts',
              filter: `space_id=eq.${currentSpaceId}`,
            },
            (payload) => {
              if (payload.new.sender_id !== user.id) {
                setHearts((count) => count + 1)
                setIncomingHearts((count) => count + 1)
                if (document.visibilityState === 'visible')
                  setHeartNotice('A heart just arrived from your favourite person.')
              }
            },
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'couple_memories',
              filter: `space_id=eq.${currentSpaceId}`,
            },
            (payload) => {
              const row = payload.new as {
                id: string
                title: string
                body: string
                occurred_on: string
                image_path: string | null
              }
              if (row.image_path)
                void supabase!.storage
                  .from('couple-memory-photos')
                  .createSignedUrl(row.image_path, 3600)
                  .then(({ data }) => {
                    if (data?.signedUrl)
                      setImageUrls((current) => ({
                        ...current,
                        [row.id]: data.signedUrl,
                      }))
                  })
              setMemories((current) =>
                current.some((item) => item.id === row.id)
                  ? current
                  : [row, ...current].sort((a, b) =>
                      b.occurred_on.localeCompare(a.occurred_on),
                    ),
              )
            },
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'couple_countdowns',
              filter: `space_id=eq.${currentSpaceId}`,
            },
            (payload) => {
              const row = payload.new as {
                id: string
                title: string
                target_at: string
                timezone: string
              }
              setCountdowns((current) =>
                current.some((item) => item.id === row.id)
                  ? current
                  : [...current, row].sort((a, b) =>
                      a.target_at.localeCompare(b.target_at),
                    ),
              )
            },
          )
          .subscribe()
      } catch {
        if (active) {
          setMembershipLoading(false)
          setError(
            'Could not connect to the shared space. Check your connection and try again.',
          )
        }
      }
    }
    void load()
    return () => {
      active = false
      if (channel) void supabase?.removeChannel(channel)
    }
  }, [user?.id, loadRevision])

  const distance = useMemo(() => distanceKm(INDIA, RUSSIA), [])
  const connectionError =
    !supabase || !user?.id ? 'Sign in to connect your private couple space.' : error
  async function addCountdown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !spaceId || !user?.id || !countdownTitle.trim() || !countdownAt)
      return
    const targetIso = zonedDateTimeToIso(countdownAt, countdownZone)
    if (!targetIso || Date.parse(targetIso) <= Date.now()) {
      setError('Choose a valid future date and time in the selected timezone.')
      return
    }
    setError('')
    try {
      const { data, error: insertError } = await supabase
        .from('couple_countdowns')
        .insert({
          space_id: spaceId,
          created_by: user.id,
          title: countdownTitle.trim(),
          target_at: targetIso,
          timezone: countdownZone,
        })
        .select('id,title,target_at,timezone')
        .single()
      if (insertError || !data) {
        setError('Countdown could not be saved.')
        return
      }
      setCountdowns((current) =>
        [...current, data].sort((a, b) => a.target_at.localeCompare(b.target_at)),
      )
      setCountdownTitle('')
      setCountdownAt('')
    } catch {
      setError('Countdown could not be saved. Check your connection and try again.')
    }
  }
  const countdownLabel = (target: string) => {
    const value = countdown(target, now)
    return value
      ? `${value.days}d ${value.hours}h ${value.minutes}m ${value.seconds}s`
      : 'Choose a date'
  }

  async function sendHeart() {
    if (!supabase || !spaceId || !user?.id || heartPending) return
    setHeartSent(false)
    setHeartNotice('')
    setHeartPending(true)
    setError('')
    try {
      const { error: insertError } = await supabase
        .from('couple_hearts')
        .insert({ space_id: spaceId, sender_id: user.id, kind: 'heart' })
      if (insertError) {
        setError('Your heart could not be sent. Please try again.')
      } else {
        setHeartSent(true)
        setHeartNotice('Your heart has been sent.')
        setHearts((count) => count + 1)
      }
    } catch {
      setError('Your heart could not be sent. Check your connection and try again.')
    } finally {
      setHeartPending(false)
    }
  }

  async function addMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !spaceId || !user?.id || !memoryTitle.trim()) return
    setError('')
    let imagePath: string | null = null
    try {
      if (selectedPhoto) {
        const extensions: Record<string, string> = {
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
        }
        const extension = extensions[selectedPhoto.type]
        if (!extension) {
          setError('Choose a JPG, PNG or WebP image.')
          return
        }
        if (selectedPhoto.size > 10 * 1024 * 1024) {
          setError('Shared photos must be 10 MB or smaller.')
          return
        }
        imagePath = `${spaceId}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage
          .from('couple-memory-photos')
          .upload(imagePath, selectedPhoto, {
            contentType: selectedPhoto.type,
            cacheControl: '3600',
            upsert: false,
          })
        if (uploadError) {
          setError('Photo upload failed. Check your connection and try again.')
          return
        }
      }
      const { data, error: insertError } = await supabase
        .from('couple_memories')
        .insert({
          space_id: spaceId,
          author_id: user.id,
          title: memoryTitle.trim(),
          body: memoryBody.trim(),
          occurred_on: memoryDate,
          image_path: imagePath,
        })
        .select('id,title,body,occurred_on,image_path')
        .single()
      if (insertError || !data) {
        if (imagePath)
          await supabase.storage.from('couple-memory-photos').remove([imagePath])
        setError('Memory could not be saved. Check the shared-space migration.')
        return
      }
      setMemories((current) =>
        [data, ...current].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)),
      )
      if (imagePath) {
        const { data: signed } = await supabase.storage
          .from('couple-memory-photos')
          .createSignedUrl(imagePath, 3600)
        if (signed?.signedUrl) {
          setImageUrls((current) => ({ ...current, [data.id]: signed.signedUrl }))
        }
      }
      setMemoryTitle('')
      setMemoryBody('')
      setSelectedPhoto(null)
    } catch {
      if (imagePath) {
        try {
          await supabase.storage.from('couple-memory-photos').remove([imagePath])
        } catch {
          // The memory insert error is reported below; an orphan can be cleaned up by an owner.
        }
      }
      setError('Memory could not be saved. Check your connection and try again.')
    }
  }

  const clockCard = (label: string, city: typeof INDIA) => (
    <Card key={label}>
      <CardContent className="p-5">
        <p className="flex items-center gap-2 text-sm font-medium text-ink-muted">
          <MapPin className="size-4 text-muted-teal" />
          {label} · {city.name}
        </p>
        <p className="mt-2 text-2xl font-semibold tabular-nums text-clinical-navy sm:text-3xl">
          {fmtClock(city.zone, now)}
        </p>
        <p className="mt-1 text-xs text-ink-muted">{city.zone}</p>
      </CardContent>
    </Card>
  )

  if (!auth) return null

  return (
    <section
      className="mt-10 space-y-6"
      aria-labelledby="love-tracker-title"
      aria-busy={Boolean(supabase && user?.id && membershipLoading)}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
            A shared little universe
          </p>
          <h2
            id="love-tracker-title"
            className="mt-2 font-serif text-3xl text-clinical-navy sm:text-4xl"
          >
            Pooja <span className="text-muted-teal">×</span> Ayush
          </h2>
          <p className="mt-2 text-sm text-ink-muted">Two places, one connection.</p>
        </div>
        <div className="rounded-full border border-muted-teal/25 bg-soft-teal px-3 py-1.5 text-xs font-medium text-clinical-navy">
          Private couple space
        </div>
      </div>

      <Card className="overflow-hidden border-muted-teal/25">
        <CardHeader>
          <div className="flex items-center gap-2 text-sm font-semibold text-clinical-navy">
            <Globe2 className="size-4 text-muted-teal" /> Our world
          </div>
          <p className="text-sm text-ink-muted">
            A connection between Kolkata and Moscow.
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <CoupleGlobe distanceKm={distance} />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {clockCard('Ayush', INDIA)}
        {clockCard('Pooja', RUSSIA)}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-clinical-navy">
              <Heart className="size-4 text-muted-teal" /> Send a heart
            </div>
          </CardHeader>
          <CardContent>
            <Button disabled={heartPending} onClick={() => void sendHeart()}>
              <Heart className="size-4" />{' '}
              {heartPending ? 'Sending…' : 'Send Pooja a heart'}
            </Button>
            {(heartSent || heartNotice) && (
              <p className="mt-3 text-sm text-muted-teal" role="status">
                {heartNotice || 'Your heart has been sent.'}
              </p>
            )}
            {incomingHearts > 0 && (
              <p className="mt-2 text-xs text-ink-muted">
                {incomingHearts} new heart{incomingHearts === 1 ? '' : 's'} received
                while you were here.
              </p>
            )}
            {hearts > 0 && (
              <p className="mt-2 text-xs text-ink-muted">
                {hearts.toLocaleString()} hearts shared in this space
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-clinical-navy">
              <CalendarHeart className="size-4 text-muted-teal" /> Our countdowns
            </div>
            <p className="text-sm text-ink-muted">
              Shared dates stay in your private couple space.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(event) => void addCountdown(event)}
              className="grid gap-3 sm:grid-cols-2"
            >
              <Input
                label="What are we waiting for?"
                required
                value={countdownTitle}
                onChange={(event) => setCountdownTitle(event.target.value)}
                placeholder="Pooja’s birthday / next visit"
              />
              <Input
                label="Date and time in selected timezone"
                type="datetime-local"
                required
                value={countdownAt}
                onChange={(event) => setCountdownAt(event.target.value)}
              />
              <label className="block text-sm font-medium text-clinical-navy">
                Timezone
                <select
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                  value={countdownZone}
                  onChange={(event) => setCountdownZone(event.target.value)}
                >
                  <option value="Asia/Kolkata">India · Kolkata</option>
                  <option value="Europe/Moscow">Russia · Moscow</option>
                </select>
              </label>
              <div className="flex items-end">
                <Button type="submit">Save countdown</Button>
              </div>
            </form>
            <div className="grid gap-3 sm:grid-cols-2">
              {countdowns.map((item) => (
                <div key={item.id} className="rounded-xl bg-soft-teal p-3">
                  <p className="text-sm font-semibold text-clinical-navy">
                    {item.title}
                  </p>
                  <p className="mt-1 font-semibold tabular-nums text-clinical-navy">
                    {countdownLabel(item.target_at)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {new Intl.DateTimeFormat('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: item.timezone,
                    }).format(new Date(item.target_at))}{' '}
                    · {item.timezone}
                  </p>
                </div>
              ))}
              {!countdowns.length && (
                <p className="rounded-xl bg-surface-subtle p-4 text-sm text-ink-muted">
                  Add the first date you both want to count down to.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 font-semibold text-clinical-navy">
            <Sparkles className="size-4 text-muted-teal" /> Our memories
          </div>
          <p className="text-sm text-ink-muted">
            Little moments worth keeping together.
          </p>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => void addMemory(event)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Input
              label="Memory title"
              required
              value={memoryTitle}
              onChange={(event) => setMemoryTitle(event.target.value)}
              placeholder="The day we first…"
            />
            <Input
              label="Date"
              type="date"
              required
              value={memoryDate}
              onChange={(event) => setMemoryDate(event.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                label="A little note"
                value={memoryBody}
                onChange={(event) => setMemoryBody(event.target.value)}
                placeholder="What made this moment special?"
              />
            </div>
            <label className="sm:col-span-2 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-muted-teal/40 bg-soft-teal/50 p-4 text-sm text-clinical-navy">
              <ImagePlus className="size-5 text-muted-teal" />
              <span className="min-w-0 flex-1">
                {selectedPhoto
                  ? selectedPhoto.name
                  : 'Attach a shared photo (JPG, PNG or WebP · up to 10 MB)'}
              </span>
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  setSelectedPhoto(event.currentTarget.files?.[0] ?? null)
                  event.currentTarget.value = ''
                }}
              />
            </label>
            <div>
              <Button type="submit">
                <Send className="size-4" /> Save memory
              </Button>
            </div>
          </form>
          <div className="mt-5 space-y-3">
            {memories.length ? (
              memories.map((memory) => (
                <article
                  key={memory.id}
                  className="overflow-hidden rounded-xl border border-border bg-white/70"
                >
                  {imageUrls[memory.id] && (
                    <img
                      src={imageUrls[memory.id]}
                      alt={`Shared memory: ${memory.title}`}
                      loading="lazy"
                      className="max-h-72 w-full object-cover"
                    />
                  )}
                  <div className="p-4">
                    <p className="font-semibold text-clinical-navy">{memory.title}</p>
                    <p className="mt-1 text-xs text-ink-muted">{memory.occurred_on}</p>
                    {memory.body && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink/75">
                        {memory.body}
                      </p>
                    )}
                  </div>
                </article>
              ))
            ) : (
              <p className="rounded-xl bg-surface-subtle p-4 text-sm text-ink-muted">
                Your first shared memory is waiting to be added.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      {!supabase || !user?.id ? (
        <ErrorMessage>{connectionError}</ErrorMessage>
      ) : membershipLoading ? (
        <p className="text-sm text-ink-muted" role="status">
          Connecting your shared space…
        </p>
      ) : null}
      {supabase && user?.id && connectionError && (
        <div className="space-y-2">
          <ErrorMessage>{connectionError}</ErrorMessage>
          <Button
            variant="secondary"
            onClick={() => {
              setError('')
              setLoadRevision((value) => value + 1)
            }}
          >
            Retry connection
          </Button>
        </div>
      )}
      <p className="flex items-center gap-2 text-xs text-ink-muted">
        <Clock3 className="size-3.5" /> Clocks update locally every second. Shared
        events sync through your private MEDORA account.
      </p>
    </section>
  )
}
