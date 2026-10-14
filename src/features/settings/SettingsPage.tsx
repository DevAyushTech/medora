import { useState, type FormEvent } from 'react'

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
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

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
        description="Keep MEDORA aligned with the way you actually read, plan, and move through your week."
        eyebrow="Settings"
        title="Make the workspace yours."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.7fr)]">
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-clinical-navy">
              Personal preferences
            </h2>
            <p className="mt-1 text-sm text-ink/60">
              Only the settings needed to make dates and greetings useful.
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
                  {pending ? 'Saving…' : 'Save preferences'}
                </Button>
                {saved ? (
                  <p aria-live="polite" className="text-sm font-medium text-muted-teal">
                    Preferences saved.
                  </p>
                ) : null}
              </div>
              {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-clinical-navy">
              A quiet workspace
            </h2>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-ink/65">
            <p>
              MEDORA does not ask for unnecessary demographic or university-identifying
              information.
            </p>
            <p>
              Theme controls are intentionally not added yet so the clinical palette
              stays consistent while the study workspace is taking shape.
            </p>
            <p>
              Your account and study records remain protected by Supabase Auth and
              database ownership policies.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
