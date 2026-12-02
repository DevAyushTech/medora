import { useEffect, useState, type FormEvent } from 'react'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataState } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Select } from '../../components/ui/Select'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import { savePreferences, type WorkspaceData } from '../../lib/data/study'
import { studyErrorMessage } from '../../lib/errors'

const timezoneOptions = [
  'UTC',
  'Europe/Kaliningrad',
  'Europe/Moscow',
  'Europe/Samara',
  'Asia/Yekaterinburg',
  'Asia/Omsk',
  'Asia/Novosibirsk',
  'Asia/Krasnoyarsk',
  'Asia/Irkutsk',
  'Asia/Yakutsk',
  'Asia/Vladivostok',
  'Asia/Magadan',
  'Asia/Kamchatka',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Los_Angeles',
]

type Personalization = {
  theme: 'ivory' | 'sage' | 'midnight'
  density: 'comfortable' | 'compact'
  reduceMotion: boolean
  dailyGoal: string
  sessionLength: string
  breakLength: string
  reminders: boolean
  soundEffects: boolean
}

const defaultPersonalization: Personalization = {
  theme: 'ivory',
  density: 'comfortable',
  reduceMotion: false,
  dailyGoal: '3',
  sessionLength: '45',
  breakLength: '10',
  reminders: false,
  soundEffects: false,
}
const personalizationKey = 'medora-personalization-v1'

function readPersonalization(): Personalization {
  try {
    const saved = localStorage.getItem(personalizationKey)
    return saved
      ? { ...defaultPersonalization, ...JSON.parse(saved) }
      : defaultPersonalization
  } catch {
    return defaultPersonalization
  }
}

export function SettingsPage() {
  const workspace = useStudyWorkspace()
  return (
    <DataState
      error={workspace.error}
      loading={workspace.status === 'loading'}
      onRetry={() => void workspace.reload()}
    >
      {workspace.data ? <SettingsForm data={workspace.data} /> : null}
    </DataState>
  )
}

function SettingsForm({ data }: { data: WorkspaceData }) {
  const [displayName, setDisplayName] = useState(data.profile.display_name)
  const [timezone, setTimezone] = useState(data.preferences.timezone)
  const [dateFormat, setDateFormat] = useState<'long' | 'short' | 'iso'>(
    data.preferences.date_format,
  )
  const [weekStart, setWeekStart] = useState(String(data.preferences.week_start))
  const [custom, setCustom] = useState<Personalization>(readPersonalization)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)
  const [customSaved, setCustomSaved] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.medoraTheme = custom.theme
    document.documentElement.dataset.medoraDensity = custom.density
    document.documentElement.dataset.medoraReduceMotion = String(custom.reduceMotion)
    return () => {
      delete document.documentElement.dataset.medoraTheme
      delete document.documentElement.dataset.medoraDensity
      delete document.documentElement.dataset.medoraReduceMotion
    }
  }, [custom.theme, custom.density, custom.reduceMotion])

  function updateCustom<K extends keyof Personalization>(
    key: K,
    value: Personalization[K],
  ) {
    setCustom((current) => ({ ...current, [key]: value }))
    setCustomSaved(false)
  }

  function saveCustom() {
    try {
      localStorage.setItem(personalizationKey, JSON.stringify(custom))
      setCustomSaved(true)
    } catch {
      setError(
        'Your browser could not save these device preferences. Check browser storage settings.',
      )
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaved(false)
    setPending(true)
    try {
      await savePreferences(displayName, {
        timezone,
        dateFormat,
        weekStart: Number(weekStart),
      })
      setSaved(true)
    } catch (cause) {
      setError(
        studyErrorMessage(
          cause,
          'Settings could not be saved. Check your connection and try again.',
        ),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <PageHeading
        description="Tune your study space, routines and personal preferences. Changes to appearance and study habits are saved on this device."
        eyebrow="Settings & personalization"
        title="Make MEDORA feel like yours."
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                01 · Profile & calendar
              </p>
              <h2 className="text-lg font-semibold text-clinical-navy">
                Personal preferences
              </h2>
              <p className="mt-1 text-sm text-ink/60">
                Keep greetings, dates and your calendar aligned with you.
              </p>
            </CardHeader>
            <CardContent>
              <form className="space-y-5" onSubmit={save}>
                <Input
                  label="Display name (optional)"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should MEDORA greet you?"
                  maxLength={120}
                />
                <Select
                  label="Timezone"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                >
                  {!timezoneOptions.includes(timezone) ? (
                    <option value={timezone}>{timezone}</option>
                  ) : null}
                  {timezoneOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Select
                    label="Date format"
                    value={dateFormat}
                    onChange={(event) =>
                      setDateFormat(event.target.value as typeof dateFormat)
                    }
                  >
                    <option value="long">Monday, January 1, 2026</option>
                    <option value="short">Jan 1, 2026</option>
                    <option value="iso">2026-01-01</option>
                  </Select>
                  <Select
                    label="Week starts on"
                    value={weekStart}
                    onChange={(event) => setWeekStart(event.target.value)}
                  >
                    <option value="1">Monday</option>
                    <option value="0">Sunday</option>
                  </Select>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button disabled={pending} type="submit">
                    {pending ? 'Saving…' : 'Save profile & calendar'}
                  </Button>
                  {saved ? (
                    <p
                      aria-live="polite"
                      className="text-sm font-medium text-muted-teal"
                    >
                      Preferences saved.
                    </p>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                02 · Study rhythm
              </p>
              <h2 className="text-lg font-semibold text-clinical-navy">
                Build a routine that works
              </h2>
              <p className="mt-1 text-sm text-ink/60">
                Set your preferred targets for planning and focus sessions.
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Select
                  label="Daily study goal"
                  value={custom.dailyGoal}
                  onChange={(event) => updateCustom('dailyGoal', event.target.value)}
                >
                  {['1', '2', '3', '4', '5', '6', '8'].map((value) => (
                    <option key={value} value={value}>
                      {value} hours
                    </option>
                  ))}
                </Select>
                <Select
                  label="Focus session"
                  value={custom.sessionLength}
                  onChange={(event) =>
                    updateCustom('sessionLength', event.target.value)
                  }
                >
                  {['25', '30', '45', '50', '60', '90'].map((value) => (
                    <option key={value} value={value}>
                      {value} min
                    </option>
                  ))}
                </Select>
                <Select
                  label="Break length"
                  value={custom.breakLength}
                  onChange={(event) => updateCustom('breakLength', event.target.value)}
                >
                  {['5', '10', '15', '20'].map((value) => (
                    <option key={value} value={value}>
                      {value} min
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-3">
                <PreferenceToggle
                  title="Study reminders"
                  description="Preference for future reminder features; no notifications are sent yet."
                  checked={custom.reminders}
                  onChange={(value) => updateCustom('reminders', value)}
                />
                <PreferenceToggle
                  title="Gentle sound cues"
                  description="Save your preference for optional focus-session sounds."
                  checked={custom.soundEffects}
                  onChange={(value) => updateCustom('soundEffects', value)}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                03 · Look & feel
              </p>
              <h2 className="text-lg font-semibold text-clinical-navy">
                Your study atmosphere
              </h2>
              <p className="mt-1 text-sm text-ink/60">
                Choose a calm palette and how much space the interface uses.
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              <fieldset>
                <legend className="mb-3 text-sm font-medium text-ink">
                  Color theme
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['ivory', 'Warm ivory'],
                      ['sage', 'Soft sage'],
                      ['midnight', 'Midnight'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={custom.theme === value}
                      onClick={() => updateCustom('theme', value)}
                      className={`rounded-xl border p-3 text-left text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${custom.theme === value ? 'border-muted-teal bg-medical-sage text-clinical-navy ring-2 ring-muted-teal/20' : 'border-border bg-white text-ink hover:border-muted-teal/50'}`}
                    >
                      <span
                        className={`mb-2 block h-9 rounded-lg ${value === 'ivory' ? 'bg-[#f8f5ed]' : value === 'sage' ? 'bg-[#e6eee5]' : 'bg-[#202b3a]'}`}
                      />
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-3 text-sm font-medium text-ink">
                  Interface spacing
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['comfortable', 'compact'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={custom.density === value}
                      onClick={() => updateCustom('density', value)}
                      className={`rounded-xl border px-3 py-3 text-sm font-medium capitalize ${custom.density === value ? 'border-muted-teal bg-medical-sage text-clinical-navy' : 'border-border bg-white text-ink hover:border-muted-teal/50'}`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </fieldset>
              <PreferenceToggle
                title="Reduce motion"
                description="Prefer fewer animated transitions for a calmer experience."
                checked={custom.reduceMotion}
                onChange={(value) => updateCustom('reduceMotion', value)}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={saveCustom} type="button">
                  Save appearance & study settings
                </Button>
                {customSaved ? (
                  <span
                    aria-live="polite"
                    className="text-sm font-medium text-muted-teal"
                  >
                    Saved on this device.
                  </span>
                ) : null}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-clinical-navy">
                Privacy & device
              </h2>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-ink/65">
              <p>
                Profile and calendar preferences are saved to your MEDORA account.
                Appearance and study-rhythm preferences are stored locally in this
                browser.
              </p>
              <p>
                Reminder and sound options only record your preference; they do not
                currently send notifications or play sounds.
              </p>
              <p>
                MEDORA avoids collecting unnecessary demographic or
                university-identifying information. Your study records remain protected
                by Supabase Auth and database ownership policies.
              </p>
              {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

function PreferenceToggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border bg-white/70 p-4 transition hover:border-muted-teal/40">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-ink/60">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-5 shrink-0 accent-[#477b78]"
      />
    </label>
  )
}
