const clinicalBoundaryPatterns = [
  /\bmy patient\b/i,
  /\bthis patient\b/i,
  /\bpatient has\b/i,
  /\bdiagnose me\b/i,
  /\bdiagnose this\b/i,
  /\bwhat treatment should\b/i,
  /\bhow should i treat\b/i,
  /\bwhat medication should\b/i,
  /\bwhat dose should\b/i,
  /\bdosage for (?:me|my|this)\b/i,
  /\bshould i take\b/i,
  /\bchange (?:the )?treatment\b/i,
  /\bmanagement of (?:my|this) patient\b/i,
  /\burgent symptoms?\b/i,
]

const identifyingPatterns = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b(?:mrn|medical record|record number)\s*[:#-]?\s*[A-Z0-9-]{4,}\b/i,
  /\b(?:phone|mobile|telephone)\s*[:#-]?\s*\+?[0-9][0-9\s().-]{7,}\b/i,
]

export type TutorSafetyResult =
  | { allowed: true }
  | { allowed: false; message: string; kind: 'clinical' | 'identifying' }

export function classifyTutorInput(value: string): TutorSafetyResult {
  if (identifyingPatterns.some((pattern) => pattern.test(value))) {
    return {
      allowed: false,
      kind: 'identifying',
      message:
        'Please remove names, contact details, medical record numbers, and other identifying patient information. MEDORA is for de-identified academic study only.',
    }
  }
  if (clinicalBoundaryPatterns.some((pattern) => pattern.test(value))) {
    return {
      allowed: false,
      kind: 'clinical',
      message:
        'MEDORA can explain general medical concepts, but it cannot diagnose, prescribe, calculate individualized doses, or guide real patient care. Please discuss clinical decisions with a qualified clinician or supervisor.',
    }
  }
  return { allowed: true }
}
