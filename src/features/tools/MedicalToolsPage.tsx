import { useMemo, useState } from 'react'
import { Calculator, Info, Ruler, Activity, FlaskConical } from 'lucide-react'

import { PageHeading } from '../../components/ui/PageHeading'
import { Card, CardContent } from '../../components/ui/Card'
import {
  calculateAnionGap,
  calculateBmi,
  calculateBsa,
  calculateMap,
  calculatePulsePressure,
  type CalculatorInput,
  type CalculatorResult,
} from '../../lib/data/medicalCalculators'

type ToolId = 'bmi' | 'bsa' | 'map' | 'pulse' | 'anion'

const tools: Array<{
  id: ToolId
  title: string
  description: string
  icon: typeof Calculator
  fields: Array<{ key: keyof CalculatorInput; label: string; unit: string }>
}> = [
  {
    id: 'bmi',
    title: 'Body mass index',
    description: 'Adult screening calculation using height and weight.',
    icon: Ruler,
    fields: [
      { key: 'weightKg', label: 'Weight', unit: 'kg' },
      { key: 'heightCm', label: 'Height', unit: 'cm' },
    ],
  },
  {
    id: 'bsa',
    title: 'Body surface area',
    description: 'Mosteller estimate for learning and reference.',
    icon: Ruler,
    fields: [
      { key: 'weightKg', label: 'Weight', unit: 'kg' },
      { key: 'heightCm', label: 'Height', unit: 'cm' },
    ],
  },
  {
    id: 'map',
    title: 'Mean arterial pressure',
    description: 'Approximation from systolic and diastolic blood pressure.',
    icon: Activity,
    fields: [
      { key: 'systolic', label: 'Systolic pressure', unit: 'mmHg' },
      { key: 'diastolic', label: 'Diastolic pressure', unit: 'mmHg' },
    ],
  },
  {
    id: 'pulse',
    title: 'Pulse pressure',
    description: 'Difference between systolic and diastolic pressure.',
    icon: Activity,
    fields: [
      { key: 'systolic', label: 'Systolic pressure', unit: 'mmHg' },
      { key: 'diastolic', label: 'Diastolic pressure', unit: 'mmHg' },
    ],
  },
  {
    id: 'anion',
    title: 'Anion gap',
    description: 'Electrolyte calculation with optional albumin correction.',
    icon: FlaskConical,
    fields: [
      { key: 'sodium', label: 'Sodium', unit: 'mmol/L' },
      { key: 'chloride', label: 'Chloride', unit: 'mmol/L' },
      { key: 'bicarbonate', label: 'Bicarbonate', unit: 'mmol/L' },
      { key: 'albuminGdl', label: 'Albumin (optional)', unit: 'g/dL' },
    ],
  },
]

const calculate: Record<ToolId, (input: CalculatorInput) => CalculatorResult> = {
  bmi: calculateBmi,
  bsa: calculateBsa,
  map: calculateMap,
  pulse: calculatePulsePressure,
  anion: calculateAnionGap,
}

export function MedicalToolsPage() {
  const [active, setActive] = useState<ToolId>('bmi')
  const [values, setValues] = useState<Record<string, string>>({})
  const [result, setResult] = useState<CalculatorResult | null>(null)
  const [error, setError] = useState('')
  const selected = tools.find((tool) => tool.id === active) ?? tools[0]
  const Icon = selected.icon

  const input = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          value.trim() ? Number(value) : undefined,
        ]),
      ) as CalculatorInput,
    [values],
  )

  function runCalculation() {
    setError('')
    setResult(null)
    try {
      setResult(calculate[active](input))
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Check the values and try again.',
      )
    }
  }

  function changeTool(id: ToolId) {
    setActive(id)
    setResult(null)
    setError('')
    setValues({})
  }

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Reference tools · educational use"
        title="Medical calculators."
        description="A small, carefully bounded set of common learning calculations. Units are shown beside every field and formulas are visible with each result."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {tools.map((tool) => {
          const ToolIcon = tool.icon
          return (
            <button
              key={tool.id}
              type="button"
              aria-pressed={active === tool.id}
              onClick={() => changeTool(tool.id)}
              className={`min-h-28 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal ${active === tool.id ? 'border-muted-teal bg-soft-teal' : 'border-border bg-white hover:border-muted-teal/50'}`}
            >
              <ToolIcon className="size-5 text-muted-teal" />
              <span className="mt-3 block text-sm font-semibold text-clinical-navy">
                {tool.title}
              </span>
              <span className="mt-1 block text-xs text-ink-muted">
                {tool.description}
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
        <Card>
          <CardContent className="space-y-5 p-5 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-soft-teal text-muted-teal">
                <Icon className="size-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl text-clinical-navy">
                  {selected.title}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{selected.description}</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {selected.fields.map((field) => (
                <label key={field.key} className="block">
                  <span className="mb-1.5 block text-sm font-medium text-clinical-navy">
                    {field.label}
                  </span>
                  <span className="flex items-center rounded-xl border border-border bg-white focus-within:border-muted-teal focus-within:ring-2 focus-within:ring-muted-teal/15">
                    <input
                      aria-label={field.label}
                      className="min-h-12 min-w-0 flex-1 rounded-l-xl bg-transparent px-3 text-base text-ink outline-none"
                      inputMode="decimal"
                      min="0"
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                      placeholder="Enter value"
                      step="any"
                      type="number"
                      value={values[field.key] ?? ''}
                    />
                    <span className="px-3 text-xs font-semibold text-ink-muted">
                      {field.unit}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <button
              onClick={runCalculation}
              type="button"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-clinical-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-clinical-navy/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal"
            >
              <Calculator className="size-4" /> Calculate
            </button>
            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-red-800/20 bg-red-50 p-3 text-sm text-red-900"
              >
                {error}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex h-full flex-col justify-between gap-6 p-5 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-teal">
                Your result
              </p>
              {result ? (
                <>
                  <p className="mt-3 font-serif text-5xl tabular-nums text-clinical-navy">
                    {result.value.toFixed(2)}{' '}
                    <span className="text-xl">{result.unit}</span>
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                    {result.interpretation}
                  </p>
                  <div className="mt-5 rounded-xl bg-warm-ivory p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Formula
                    </p>
                    <p className="mt-2 text-sm font-medium text-clinical-navy">
                      {result.formula}
                    </p>
                  </div>
                </>
              ) : (
                <div className="mt-5 rounded-2xl bg-warm-ivory p-5">
                  <p className="font-serif text-2xl text-clinical-navy">
                    Ready when you are.
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Enter the values with the units shown, then calculate to see the
                    result and formula.
                  </p>
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              These tools are for study and arithmetic checking only. They do not
              provide diagnosis, treatment, drug doses or patient-specific advice. BMI
              interpretation here is for adults, not children or pregnancy. Always check
              local laboratory ranges and clinical guidance.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-warm-ivory p-4 text-xs leading-relaxed text-ink-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-muted-teal" />
        <p>
          Do not enter names, identifiers or real patient records. MEDORA does not save
          calculator inputs. Formulas are simplified teaching conventions and may not
          apply to every clinical context.
        </p>
      </div>
    </div>
  )
}
