import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LockKeyhole,
  Maximize2,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LoveTracker } from './LoveTracker'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState, NoRecords } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Textarea } from '../../components/ui/Textarea'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { formatDateOnly } from '../../lib/date'
import {
  birthdayErrorMessage,
  createMemory,
  deleteMemory,
  loadBirthdayContent,
  loadBirthdayReleaseState,
  replaceMemoryImage,
  signedMemoryImageUrl,
  updateMemory,
  type BirthdayContent,
} from '../../lib/data/birthday'
import type { BirthdayReleaseState, Memory } from '../../types/database'
import { countdownLabel, formatRevealDate, getCountdownParts } from './countdown'

type MemoryForm = {
  title: string
  body: string
  occurredOn: string
}

const blankMemory: MemoryForm = { title: '', body: '', occurredOn: '' }

function useBirthdayNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = window.setInterval(update, 1000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [])

  return now
}

function splitLetterBody(body: string) {
  return body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

function MemoryLightbox({
  memories,
  imageUrls,
  selectedId,
  onClose,
  onSelect,
}: {
  memories: Memory[]
  imageUrls: Record<string, string>
  selectedId: string
  onClose: () => void
  onSelect: (id: string) => void
}) {
  const touchStartX = useRef<number | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const imageMemories = memories.filter((memory) => imageUrls[memory.id])
  const selectedIndex = imageMemories.findIndex((memory) => memory.id === selectedId)
  const selected = imageMemories[selectedIndex]
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()
    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialogRef.current?.contains(event.target)) {
        dialogRef.current?.focus()
      }
    }
    document.addEventListener('focusin', containFocus)

    return () => {
      document.removeEventListener('focusin', containFocus)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [])
  if (!selected) return null

  function move(direction: -1 | 1) {
    const next =
      imageMemories[
        (selectedIndex + direction + imageMemories.length) % imageMemories.length
      ]
    if (next) onSelect(next.id)
  }

  return (
    <div
      aria-label="Full-size memory image"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-clinical-navy/90 p-4"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          move(-1)
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault()
          move(1)
        }
        if (event.key === 'Tab') {
          const focusable = Array.from(
            dialogRef.current?.querySelectorAll<HTMLElement>(
              'button:not([disabled]):not([tabindex="-1"])',
            ) ?? [],
          )
          if (!focusable.length) {
            event.preventDefault()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          const active = document.activeElement
          if (event.shiftKey && (active === first || active === dialogRef.current)) {
            event.preventDefault()
            last.focus()
          } else if (
            !event.shiftKey &&
            (active === last || active === dialogRef.current)
          ) {
            event.preventDefault()
            first.focus()
          }
        }
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return
        const delta = event.changedTouches[0]?.clientX - touchStartX.current
        touchStartX.current = null
        if (delta && Math.abs(delta) > 48) move(delta < 0 ? 1 : -1)
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null
      }}
      role="dialog"
      ref={dialogRef}
      tabIndex={-1}
    >
      <button
        aria-hidden="true"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      <div className="relative z-10 flex max-h-full w-full max-w-5xl items-center justify-center gap-3">
        <Button aria-label="Previous image" onClick={() => move(-1)} variant="ghost">
          <ChevronLeft className="size-5 text-white" />
        </Button>
        <figure className="max-h-[90vh] max-w-[min(80vw,64rem)] text-center">
          <img
            alt={selected.title || 'Private memory'}
            className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
            src={imageUrls[selected.id]}
          />
          <figcaption className="mt-3 text-sm text-white/80">
            {selected.title} · {formatDateOnly(selected.occurred_on, 'long')}
          </figcaption>
        </figure>
        <Button aria-label="Next image" onClick={() => move(1)} variant="ghost">
          <ChevronRight className="size-5 text-white" />
        </Button>
      </div>
      <Button
        aria-label="Close full-size image"
        className="absolute right-4 top-4 z-20"
        onClick={onClose}
        variant="ghost"
      >
        <X className="size-5 text-white" />
      </Button>
    </div>
  )
}

export function BirthdayPage() {
  const workspace = useStudyWorkspace()
  const now = useBirthdayNow()
  const [release, setRelease] = useState<BirthdayReleaseState | null>(null)
  const [releaseStatus, setReleaseStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  )
  const [releaseError, setReleaseError] = useState('')
  const [content, setContent] = useState<BirthdayContent | null>(null)
  const [contentLoading, setContentLoading] = useState(false)
  const [contentError, setContentError] = useState('')
  const [opened, setOpened] = useState(false)
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const [lightboxId, setLightboxId] = useState<string | null>(null)
  const [memoryForm, setMemoryForm] = useState(blankMemory)
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null)
  const [memoryFile, setMemoryFile] = useState<File | null>(null)
  const [memoryPending, setMemoryPending] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const memoryCreateId = useRef<string | null>(null)
  const memorySaving = useRef(false)
  const memoryImageInput = useRef<HTMLInputElement>(null)

  const timezone = release?.timezone ?? workspace.data?.preferences.timezone ?? 'UTC'
  const countdown =
    release?.configured && release.reveal_at
      ? getCountdownParts(release.reveal_at, now)
      : null

  const refreshRelease = useCallback(async () => {
    setReleaseError('')
    try {
      setRelease(await loadBirthdayReleaseState())
      setReleaseStatus('ready')
    } catch (cause) {
      setReleaseStatus('error')
      setReleaseError(
        birthdayErrorMessage(cause, 'Birthday release state could not be loaded.'),
      )
    }
  }, [])

  const refreshContent = useCallback(async () => {
    setContentLoading(true)
    setContentError('')
    try {
      const next = await loadBirthdayContent()
      const urls = await Promise.all(
        next.assets.map(async (asset) => {
          const memory = next.memories.find((item) => item.media_asset_id === asset.id)
          if (!memory) return null
          try {
            return [memory.id, await signedMemoryImageUrl(asset.storage_path)] as const
          } catch {
            return null
          }
        }),
      )
      setContent(next)
      setImageUrls(
        Object.fromEntries(
          urls.filter((value): value is readonly [string, string] => value !== null),
        ),
      )
      return true
    } catch (cause) {
      setContentError(
        birthdayErrorMessage(cause, 'Birthday content could not be loaded.'),
      )
      return false
    } finally {
      setContentLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void refreshRelease()
    })
    const interval = window.setInterval(() => void refreshRelease(), 15000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [refreshRelease])

  const openGift = async () => {
    setContentError('')
    setContentLoading(true)
    try {
      const latest = await loadBirthdayReleaseState()
      setRelease(latest)
      if (!latest.released) {
        setContentError(
          'The birthday space is still locked. The release state was refreshed.',
        )
        return
      }
      if (await refreshContent()) setOpened(true)
    } catch (cause) {
      setContentError(
        birthdayErrorMessage(cause, 'The birthday space could not be opened.'),
      )
    } finally {
      setContentLoading(false)
    }
  }

  const imageMemoryCount =
    content?.memories.filter((memory) => imageUrls[memory.id]).length ?? 0

  function startEditing(memory: Memory) {
    if (memorySaving.current) return
    memoryCreateId.current = null
    setEditingMemoryId(memory.id)
    setMemoryForm({
      title: memory.title === 'Memory' ? '' : memory.title,
      body: memory.body,
      occurredOn: memory.occurred_on,
    })
    setMemoryFile(null)
    if (memoryImageInput.current) memoryImageInput.current.value = ''
    setMemoryError('')
  }

  function resetMemoryForm() {
    setEditingMemoryId(null)
    setMemoryForm(blankMemory)
    setMemoryFile(null)
    if (memoryImageInput.current) memoryImageInput.current.value = ''
    setMemoryError('')
    memoryCreateId.current = null
  }

  async function saveMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (memorySaving.current) return
    memorySaving.current = true
    setMemoryPending(true)
    setMemoryError('')
    let saved: Memory | null = null
    try {
      saved = editingMemoryId
        ? await updateMemory(editingMemoryId, memoryForm)
        : await createMemory(
            memoryForm,
            (memoryCreateId.current ??= crypto.randomUUID()),
          )
      setEditingMemoryId(saved.id)
      let cleanupPending = false
      if (memoryFile) {
        cleanupPending = (await replaceMemoryImage(saved.id, memoryFile)).cleanupPending
      }
      resetMemoryForm()
      if (cleanupPending) {
        setMemoryError(
          'The memory and new image were saved. Old-image cleanup could not be confirmed; its cleanup record has been kept where possible.',
        )
      }
      await refreshContent()
    } catch (cause) {
      setMemoryError(
        birthdayErrorMessage(
          cause,
          saved
            ? 'The memory was saved, but its image could not be completed. You can retry this edit safely.'
            : 'Memory could not be saved.',
        ),
      )
    } finally {
      memorySaving.current = false
      setMemoryPending(false)
    }
  }

  async function removeMemory() {
    if (!deleteId) return
    setMemoryPending(true)
    try {
      await deleteMemory(deleteId)
      setDeleteId(null)
      if (lightboxId === deleteId) setLightboxId(null)
      await refreshContent()
    } catch (cause) {
      setMemoryError(birthdayErrorMessage(cause, 'Memory could not be deleted.'))
    } finally {
      setMemoryPending(false)
    }
  }

  const lightboxMemories = content?.memories ?? []
  const closeLightbox = useCallback(() => setLightboxId(null), [])

  return (
    <DataState
      error={releaseError}
      loading={releaseStatus === 'loading' || workspace.status === 'loading'}
      onRetry={() => void refreshRelease()}
    >
      {releaseStatus === 'ready' && release ? (
        !release.configured ? (
          <>
            <PageHeading
              description="The private birthday space is waiting for its trusted release configuration. No letter or memory content is available yet."
              eyebrow="Birthday space"
              title="A quiet space, when the time is right."
            />
            <Card>
              <CardContent className="flex items-start gap-4 p-6 sm:p-8">
                <LockKeyhole className="mt-1 size-6 shrink-0 text-muted-teal" />
                <div>
                  <h2 className="font-semibold text-clinical-navy">
                    Not configured yet
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink/65">
                    This private experience will appear here after its intended release
                    time has been securely configured.
                  </p>
                  <Link
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-clinical-navy underline decoration-muted-teal underline-offset-4"
                    to="/app"
                  >
                    <ArrowLeft className="size-4" /> Return to Medical HQ
                  </Link>
                </div>
              </CardContent>
            </Card>
          </>
        ) : !release.released ? (
          <>
            <PageHeading
              description="A private birthday moment is being held for the configured time. The letter and memories remain protected until then."
              eyebrow="Birthday space"
              title="Something thoughtful is waiting."
            />
            <Card className="overflow-hidden border-muted-teal/20">
              <CardContent className="relative p-6 sm:p-12">
                <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-soft-teal/70 blur-3xl" />
                <div className="relative mx-auto max-w-2xl text-center">
                  <Sparkles className="mx-auto size-8 text-muted-teal" />
                  <p className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-muted-teal">
                    The reveal begins in
                  </p>
                  {countdown ? (
                    <div
                      aria-label="Birthday countdown"
                      className="mt-5 grid grid-cols-4 gap-2 sm:gap-4"
                      role="timer"
                      aria-live="off"
                    >
                      {[
                        ['Days', countdown.days],
                        ['Hours', countdown.hours],
                        ['Minutes', countdown.minutes],
                        ['Seconds', countdown.seconds],
                      ].map(([label, value]) => (
                        <div
                          className="rounded-2xl border border-ink/10 bg-warm-ivory/80 p-3 sm:p-5"
                          key={label}
                        >
                          <p className="text-2xl font-semibold tabular-nums text-clinical-navy sm:text-4xl">
                            {countdownLabel(Number(value))}
                          </p>
                          <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink/50">
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-6 text-sm text-ink/60">
                      Confirming the release time…
                    </p>
                  )}
                  <p className="mt-7 text-sm leading-relaxed text-ink/60">
                    Release time:{' '}
                    <span className="font-semibold text-clinical-navy">
                      {release.reveal_at
                        ? formatRevealDate(release.reveal_at, timezone)
                        : 'Not configured'}
                    </span>
                  </p>
                  <Link
                    className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-clinical-navy underline decoration-muted-teal underline-offset-4"
                    to="/app"
                  >
                    <ArrowLeft className="size-4" /> Back to studying
                  </Link>
                </div>
              </CardContent>
            </Card>
          </>
        ) : !opened ? (
          <>
            <PageHeading
              description="The release time has arrived. Open this private space when you are ready."
              eyebrow="Birthday space"
              title="A small pause for you."
            />
            <Card className="overflow-hidden border-muted-teal/20">
              <CardContent className="relative p-8 text-center sm:p-14">
                <div className="pointer-events-none absolute inset-x-1/4 top-0 h-32 rounded-full bg-soft-teal/70 blur-3xl" />
                <div className="relative mx-auto max-w-xl">
                  <Sparkles className="mx-auto size-10 text-muted-teal" />
                  <p className="mt-6 text-lg leading-relaxed text-clinical-navy sm:text-xl">
                    There is a letter here, along with a quiet place for memories.
                  </p>
                  <Button
                    className="mt-8"
                    disabled={contentLoading}
                    onClick={() => void openGift()}
                  >
                    <Send className="size-4" />{' '}
                    {contentLoading ? 'Opening…' : 'Open your letter'}
                  </Button>
                  <p className="mt-4 text-xs text-ink/50">
                    You can return to your study workspace whenever you like.
                  </p>
                </div>
              </CardContent>
            </Card>
            {contentError && (
              <div className="mt-4">
                <ErrorMessage>{contentError}</ErrorMessage>
              </div>
            )}
          </>
        ) : (
          <>
            <PageHeading
              description="A private letter and memory space, available only to the signed-in account after its release time."
              eyebrow="Birthday space"
              title="For the doctor you’re becoming."
            />
            {contentError && (
              <div className="mb-5">
                <ErrorMessage>{contentError}</ErrorMessage>
              </div>
            )}
            {contentLoading && (
              <p className="mb-5 text-sm text-ink/60">Refreshing the private space…</p>
            )}
            <section aria-labelledby="letter-heading">
              {content?.letter ? (
                <Card className="mx-auto max-w-3xl border-muted-teal/20">
                  <CardContent className="p-7 sm:p-12">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
                      <Sparkles className="size-4" /> A private letter
                    </div>
                    <h2
                      className="mt-5 text-3xl font-semibold leading-tight text-clinical-navy sm:text-4xl"
                      id="letter-heading"
                    >
                      {content.letter.title}
                    </h2>
                    {content.letter.subtitle && (
                      <p className="mt-3 text-base text-ink/60">
                        {content.letter.subtitle}
                      </p>
                    )}
                    <div className="mt-8 space-y-5 border-t border-ink/10 pt-8 text-base leading-8 text-ink/80 sm:text-lg">
                      {splitLetterBody(content.letter.body).map((paragraph, index) => (
                        <p key={`${content.letter?.id}-${index}`}>{paragraph}</p>
                      ))}
                    </div>
                    {content.letter.author && (
                      <p className="mt-9 text-sm font-semibold text-clinical-navy">
                        {content.letter.author}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <NoRecords
                  description="The release is open, but a letter has not been prepared yet."
                  title="No letter has been configured"
                />
              )}
            </section>

            <LoveTracker />

            <section aria-labelledby="memories-heading" className="mt-10">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-teal">
                    Private gallery
                  </p>
                  <h2
                    className="mt-2 text-2xl font-semibold text-clinical-navy"
                    id="memories-heading"
                  >
                    Meaningful moments
                  </h2>
                </div>
                <p className="text-sm text-ink/55">
                  {imageMemoryCount} image{imageMemoryCount === 1 ? '' : 's'}
                </p>
              </div>
              <Card className="mb-6">
                <CardHeader>
                  <h3 className="text-lg font-semibold text-clinical-navy">
                    {editingMemoryId ? 'Edit a memory' : 'Add a memory'}
                  </h3>
                  <p className="mt-1 text-sm text-ink/60">
                    Images stay in the private media bucket and use a short-lived
                    viewing link.
                  </p>
                </CardHeader>
                <CardContent>
                  <form
                    className="grid gap-4 md:grid-cols-2"
                    onSubmit={(event) => void saveMemory(event)}
                  >
                    <Input
                      disabled={memoryPending}
                      label="Title (optional)"
                      value={memoryForm.title}
                      onChange={(event) =>
                        setMemoryForm({ ...memoryForm, title: event.target.value })
                      }
                      placeholder="A day worth keeping"
                    />
                    <Input
                      disabled={memoryPending}
                      label="Date"
                      type="date"
                      value={memoryForm.occurredOn}
                      onChange={(event) =>
                        setMemoryForm({ ...memoryForm, occurredOn: event.target.value })
                      }
                      required
                    />
                    <Textarea
                      disabled={memoryPending}
                      className="md:col-span-2"
                      label="Caption (optional)"
                      value={memoryForm.body}
                      onChange={(event) =>
                        setMemoryForm({ ...memoryForm, body: event.target.value })
                      }
                      rows={3}
                      placeholder="A few words, in your own voice."
                    />
                    <label
                      className="block text-sm font-semibold text-clinical-navy md:col-span-2"
                      htmlFor="memory-image"
                    >
                      Image (optional)
                      <input
                        accept="image/jpeg,image/png,image/webp"
                        className="mt-2 block min-h-11 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink"
                        id="memory-image"
                        disabled={memoryPending}
                        ref={memoryImageInput}
                        onChange={(event) =>
                          setMemoryFile(event.target.files?.[0] ?? null)
                        }
                        type="file"
                      />
                      <span className="mt-2 block text-xs font-normal leading-relaxed text-ink/55">
                        JPEG, PNG, or WebP · maximum 10 MiB. A generated private object
                        name is used.
                      </span>
                    </label>
                    {memoryError && (
                      <div className="md:col-span-2">
                        <ErrorMessage>{memoryError}</ErrorMessage>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                      <Button disabled={memoryPending} type="submit">
                        <Check className="size-4" />{' '}
                        {memoryPending
                          ? 'Saving…'
                          : editingMemoryId
                            ? 'Save memory'
                            : 'Add memory'}
                      </Button>
                      {editingMemoryId && (
                        <Button
                          disabled={memoryPending}
                          onClick={resetMemoryForm}
                          type="button"
                          variant="ghost"
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                </CardContent>
              </Card>
              {content?.memories.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {content.memories.map((memory) => {
                    const asset = content.assets.find(
                      (item) => item.id === memory.media_asset_id,
                    )
                    const imageUrl = imageUrls[memory.id]
                    return (
                      <Card key={memory.id} className="overflow-hidden">
                        {imageUrl ? (
                          <button
                            className="group relative block aspect-[4/3] w-full overflow-hidden bg-soft-teal text-left"
                            onClick={() => setLightboxId(memory.id)}
                            type="button"
                          >
                            <img
                              alt={memory.title || 'Private memory'}
                              className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                              onError={() =>
                                setImageUrls((current) => {
                                  const next = { ...current }
                                  delete next[memory.id]
                                  return next
                                })
                              }
                              src={imageUrl}
                            />
                            <span className="absolute bottom-3 right-3 rounded-full bg-clinical-navy/80 p-2 text-white">
                              <Maximize2 className="size-4" />
                            </span>
                          </button>
                        ) : asset ? (
                          <div className="grid aspect-[4/3] place-items-center bg-soft-teal px-6 text-center text-sm text-ink/60">
                            This private image could not be displayed.
                          </div>
                        ) : (
                          <div className="grid aspect-[4/3] place-items-center bg-soft-teal">
                            <ImagePlus className="size-8 text-muted-teal" />
                          </div>
                        )}
                        <CardContent className="p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="font-semibold text-clinical-navy">
                                {memory.title}
                              </h3>
                              <p className="mt-1 flex items-center gap-1 text-xs text-ink/50">
                                <CalendarDays className="size-3.5" />{' '}
                                {formatDateOnly(
                                  memory.occurred_on,
                                  workspace.data?.preferences.date_format ?? 'long',
                                )}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                aria-label={`Edit ${memory.title}`}
                                onClick={() => startEditing(memory)}
                                variant="ghost"
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                aria-label={`Delete ${memory.title}`}
                                disabled={memoryPending}
                                onClick={() => setDeleteId(memory.id)}
                                variant="ghost"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </div>
                          {memory.body && (
                            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink/65">
                              {memory.body}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              ) : (
                <NoRecords
                  description="Your private gallery is ready for the moments you choose to keep."
                  title="No memories yet"
                />
              )}
            </section>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button onClick={() => void refreshContent()} variant="secondary">
                <ArrowRight className="size-4" /> Refresh private space
              </Button>
              <Link
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-clinical-navy hover:bg-medical-sage"
                to="/app"
              >
                <ArrowLeft className="size-4" /> Medical HQ
              </Link>
            </div>
            <ConfirmDialog
              confirmLabel="Delete memory"
              description="The memory and its private image will be removed. This cannot be undone."
              onCancel={() => setDeleteId(null)}
              onConfirm={() => void removeMemory()}
              open={Boolean(deleteId)}
              pending={memoryPending}
              title="Delete this memory?"
            />
            {lightboxId && imageUrls[lightboxId] && (
              <MemoryLightbox
                imageUrls={imageUrls}
                memories={lightboxMemories}
                onClose={closeLightbox}
                onSelect={setLightboxId}
                selectedId={lightboxId}
              />
            )}
          </>
        )
      ) : null}
    </DataState>
  )
}
