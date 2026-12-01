export type CalculatorInput = {
  weightKg?: number
  heightCm?: number
  systolic?: number
  diastolic?: number
  sodium?: number
  chloride?: number
  bicarbonate?: number
  albuminGdl?: number
}

export type CalculatorResult = {
  value: number
  unit: string
  interpretation: string
  formula: string
}

function finitePositive(value: number | undefined, name: string): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Enter a valid positive value for ${name}.`)
  }
  return value
}

export function calculateBmi(input: CalculatorInput): CalculatorResult {
  const weight = finitePositive(input.weightKg, 'weight in kg')
  const height = finitePositive(input.heightCm, 'height in cm') / 100
  if (height < 0.5 || height > 2.6 || weight > 500)
    throw new Error('Check the height and weight units.')
  const value = weight / (height * height)
  const interpretation =
    value < 18.5
      ? 'Below the adult reference range'
      : value < 25
        ? 'Within the adult reference range'
        : value < 30
          ? 'Above the adult reference range'
          : 'In the adult obesity range'
  return {
    value,
    unit: 'kg/m²',
    interpretation,
    formula: 'BMI = weight (kg) ÷ height (m)²',
  }
}

export function calculateBsa(input: CalculatorInput): CalculatorResult {
  const weight = finitePositive(input.weightKg, 'weight in kg')
  const height = finitePositive(input.heightCm, 'height in cm')
  if (height < 50 || height > 260 || weight > 500)
    throw new Error('Check the height and weight units.')
  const value = Math.sqrt((height * weight) / 3600)
  return {
    value,
    unit: 'm²',
    interpretation: 'Body-surface-area estimate (Mosteller).',
    formula: 'BSA = √([height (cm) × weight (kg)] ÷ 3600)',
  }
}

function bloodPressure(input: CalculatorInput) {
  const systolic = finitePositive(input.systolic, 'systolic pressure')
  const diastolic = finitePositive(input.diastolic, 'diastolic pressure')
  if (systolic <= diastolic || systolic > 350 || diastolic > 250)
    throw new Error('Enter plausible systolic and diastolic values in mmHg.')
  return { systolic, diastolic }
}

export function calculateMap(input: CalculatorInput): CalculatorResult {
  const { systolic, diastolic } = bloodPressure(input)
  const value = (systolic + 2 * diastolic) / 3
  return {
    value,
    unit: 'mmHg',
    interpretation:
      'Approximate mean arterial pressure at a typical resting heart rate.',
    formula: 'MAP ≈ (SBP + 2 × DBP) ÷ 3',
  }
}

export function calculatePulsePressure(input: CalculatorInput): CalculatorResult {
  const { systolic, diastolic } = bloodPressure(input)
  const value = systolic - diastolic
  return {
    value,
    unit: 'mmHg',
    interpretation: 'Difference between systolic and diastolic pressure.',
    formula: 'Pulse pressure = SBP − DBP',
  }
}

export function calculateAnionGap(input: CalculatorInput): CalculatorResult {
  const sodium = finitePositive(input.sodium, 'sodium')
  const chloride = finitePositive(input.chloride, 'chloride')
  const bicarbonate = finitePositive(input.bicarbonate, 'bicarbonate')
  if (sodium > 250 || chloride > 250 || bicarbonate > 100)
    throw new Error('Check that electrolytes are entered in mmol/L.')
  const gap = sodium - chloride - bicarbonate
  const albumin = input.albuminGdl
  if (
    albumin !== undefined &&
    (!Number.isFinite(albumin) || albumin <= 0 || albumin > 10)
  ) {
    throw new Error('Albumin must be entered in g/dL.')
  }
  const corrected = albumin === undefined ? gap : gap + 2.5 * (4 - albumin)
  return {
    value: corrected,
    unit: 'mmol/L',
    interpretation:
      albumin === undefined
        ? 'Uncorrected anion gap.'
        : 'Albumin-corrected estimate; interpret using the local laboratory reference range.',
    formula:
      albumin === undefined
        ? 'Anion gap = Na⁺ − (Cl⁻ + HCO₃⁻)'
        : 'Corrected gap = measured gap + 2.5 × (4.0 − albumin [g/dL])',
  }
}
