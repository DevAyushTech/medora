export type ClinicalSkillStation = {
  id: string
  title: string
  category: string
  objective: string
  equipment: string[]
  steps: string[]
  safety: string[]
  commonMisses: string[]
  source: { title: string; url: string }
}

export const clinicalSkillStations: readonly ClinicalSkillStation[] = [
  {
    id: 'hand-hygiene',
    title: 'Hand hygiene and standard precautions',
    category: 'Patient safety',
    objective:
      'Explain when and how hand hygiene is performed in a clinical environment.',
    equipment: [
      'Alcohol-based hand rub or access to a hand-washing sink',
      'Clinical hand-hygiene poster',
    ],
    steps: [
      'Identify the relevant hand-hygiene moment before patient contact.',
      'Check hands and wrists; remove hand and wrist jewellery according to local policy.',
      'Use alcohol-based hand rub when hands are not visibly soiled, or soap and water when indicated.',
      'Cover palms, backs of hands, between fingers, thumbs, fingertips and wrists.',
      'Continue rubbing until hands are dry; follow the product and local policy.',
      'Perform hand hygiene after patient contact and after contact with the patient environment.',
    ],
    safety: [
      'Follow the clinical site infection-prevention policy.',
      'Use gloves when indicated; gloves do not replace hand hygiene.',
      'Do not touch clean surfaces with contaminated hands.',
    ],
    commonMisses: [
      'Missing thumbs or fingertips.',
      'Putting gloves on without hand hygiene.',
      'Wearing hand or wrist jewellery contrary to local policy.',
    ],
    source: {
      title: 'WHO — Your 5 Moments for Hand Hygiene',
      url: 'https://www.who.int/publications/m/item/five-moments-for-hand-hygiene',
    },
  },
  {
    id: 'communication-consent',
    title: 'Introduction, communication and consent',
    category: 'Professional practice',
    objective:
      'Open an encounter respectfully and obtain informed, voluntary consent for the proposed learning examination.',
    equipment: [
      'A private, appropriately prepared learning space',
      'Chaperone when appropriate and according to local policy',
    ],
    steps: [
      'Perform hand hygiene and approach the person respectfully.',
      'Introduce yourself and your student role; confirm how the person wishes to be addressed.',
      'Confirm identity using the locally approved identifiers.',
      'Ask what the person understands and what they would like help with.',
      'Explain the proposed examination in clear language, including relevant discomfort or exposure.',
      'Invite questions and obtain consent before proceeding; explain that consent can be withdrawn.',
      'Offer a chaperone when appropriate and follow local policy.',
      'Protect privacy, maintain dignity and check comfort throughout.',
      'Summarise, invite questions and explain the next step.',
    ],
    safety: [
      'Never proceed without valid consent.',
      'Respect refusal, capacity, privacy, culture and dignity.',
      'Do not promise confidentiality beyond the applicable legal and professional limits.',
    ],
    commonMisses: [
      'Using unexplained medical jargon.',
      'Forgetting to explain the student role.',
      'Continuing after discomfort or withdrawal of consent.',
    ],
    source: {
      title: 'GMC — Decision making and consent',
      url: 'https://www.gmc-uk.org/professional-standards/the-professional-standards/decision-making-and-consent',
    },
  },
  {
    id: 'history-taking',
    title: 'Structured medical history',
    category: 'Clinical communication',
    objective:
      'Gather and summarise a focused history in a logical, patient-centred sequence.',
    equipment: [
      'History-taking template',
      'Pen and approved clinical documentation system for supervised practice',
    ],
    steps: [
      'Introduce yourself, confirm identity and obtain consent to take a history.',
      'Establish the presenting concern in the person’s own words.',
      'Explore onset, site, character, radiation, associated symptoms, timing, aggravating and relieving factors, and relevant severity.',
      'Ask about relevant past medical and surgical history.',
      'Review current medicines, adherence where relevant, allergies and reactions.',
      'Ask about relevant family history and social context, including occupation and supports.',
      'Complete a relevant systems review without leading the person.',
      'Summarise the key points and ask the person to correct or add anything.',
      'Explain what you will communicate to the supervising clinician.',
    ],
    safety: [
      'Do not record identifiable patient information in MEDORA.',
      'Escalate urgent concerns to the supervising clinician immediately.',
      'Use a professional interpreter where needed; do not rely on children to interpret.',
    ],
    commonMisses: [
      'Interrupting before the person finishes.',
      'Forgetting medication allergies and reactions.',
      'Failing to summarise and confirm accuracy.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'general-examination',
    title: 'General physical examination',
    category: 'Examination',
    objective:
      'Demonstrate a safe, respectful and systematic general examination framework.',
    equipment: [
      'Appropriate examination space',
      'Hand-hygiene supplies',
      'Relevant observation equipment under supervision',
    ],
    steps: [
      'Prepare the environment, equipment and your own hand hygiene.',
      'Introduce yourself, confirm identity, explain the examination and obtain consent.',
      'Position the person comfortably and expose only the area required, maintaining dignity.',
      'Begin with general inspection from the end of the bed, noting overall appearance and obvious signs of distress.',
      'Assess relevant observations using approved equipment and technique.',
      'Proceed systematically with inspection and the examination components relevant to the presenting concern.',
      'Thank the person, help them return to a comfortable position and perform hand hygiene.',
      'Summarise findings objectively to the supervising clinician.',
    ],
    safety: [
      'Stop if the person becomes distressed or asks you to stop.',
      'Use a chaperone where appropriate.',
      'Do not interpret a single observation in isolation.',
    ],
    commonMisses: [
      'Poor exposure or positioning.',
      'Forgetting comfort and consent during the examination.',
      'Not checking equipment or reporting abnormal observations promptly.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'cardiovascular',
    title: 'Cardiovascular examination framework',
    category: 'System examination',
    objective:
      'Practise the sequence and communication for a supervised cardiovascular examination.',
    equipment: ['Stethoscope', 'Observation equipment as directed by the supervisor'],
    steps: [
      'Introduce yourself, confirm identity, explain the examination and obtain consent.',
      'Position the person appropriately and expose the chest only as needed.',
      'Perform a general inspection and assess the hands and peripheral circulation.',
      'Assess pulse and blood pressure using the locally taught technique.',
      'Assess jugular venous pressure when indicated and within your training.',
      'Inspect and palpate the precordium using the taught landmarks.',
      'Auscultate the standard valve areas and describe the rhythm and sounds heard.',
      'Check for relevant peripheral signs and oedema as appropriate.',
      'Thank the person, restore comfort and summarise findings to the supervisor.',
    ],
    safety: [
      'Do not perform unfamiliar manoeuvres without supervision.',
      'Maintain privacy and consent throughout.',
      'Escalate chest pain, collapse or acute deterioration immediately.',
    ],
    commonMisses: [
      'Incorrect positioning.',
      'Inconsistent auscultation landmarks.',
      'Failing to describe the pulse rhythm or report unexpected findings.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'respiratory',
    title: 'Respiratory examination framework',
    category: 'System examination',
    objective:
      'Practise a structured respiratory examination and explain the purpose of each component.',
    equipment: ['Stethoscope', 'Observation equipment as directed by the supervisor'],
    steps: [
      'Introduce yourself, confirm identity, explain the examination and obtain consent.',
      'Position the person comfortably and expose the chest appropriately.',
      'Inspect general appearance, respiratory effort and chest shape.',
      'Assess respiratory rate and relevant observations using the taught technique.',
      'Assess chest expansion where appropriate.',
      'Percuss the chest systematically using the taught sequence.',
      'Auscultate breath sounds systematically and compare corresponding areas.',
      'Thank the person, restore comfort and summarise findings to the supervisor.',
    ],
    safety: [
      'Stop if breathlessness or distress worsens.',
      'Do not delay escalation for severe respiratory distress.',
      'Use infection-prevention precautions appropriate to the setting.',
    ],
    commonMisses: [
      'Not comparing corresponding sides.',
      'Listening through clothing.',
      'Forgetting to assess the person’s comfort and breathing effort.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'abdominal',
    title: 'Abdominal examination framework',
    category: 'System examination',
    objective:
      'Practise a respectful, systematic abdominal examination under supervision.',
    equipment: ['Stethoscope', 'Appropriate examination couch and draping'],
    steps: [
      'Introduce yourself, confirm identity, explain the examination and obtain consent.',
      'Ask about pain before beginning and position the person comfortably.',
      'Expose the abdomen appropriately while preserving dignity.',
      'Inspect the abdomen and note visible features without making unsupported conclusions.',
      'Auscultate where required by the locally taught sequence.',
      'Percuss systematically using the taught regional approach.',
      'Palpate gently, beginning away from any area of reported pain.',
      'Perform additional manoeuvres only when indicated and taught under supervision.',
      'Thank the person, restore comfort and summarise findings.',
    ],
    safety: [
      'Ask about pain before palpation and stop if the person asks.',
      'Use a chaperone when appropriate.',
      'Do not perform intimate examination without the required supervision, consent and local safeguards.',
    ],
    commonMisses: [
      'Starting palpation over a painful area.',
      'Poor draping and positioning.',
      'Using excessive pressure or omitting hand warmth.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'neurological',
    title: 'Neurological examination framework',
    category: 'System examination',
    objective: 'Understand the structure of a focused neurological examination.',
    equipment: ['Appropriate reflex hammer and sensory tools, used only as taught'],
    steps: [
      'Introduce yourself, confirm identity, explain the examination and obtain consent.',
      'Observe speech, behaviour, posture and spontaneous movement.',
      'Assess mental status and cranial nerves as indicated by the clinical question.',
      'Assess motor bulk, tone and power using the taught scale and technique.',
      'Assess reflexes and plantar response only within your training and supervision.',
      'Assess relevant sensory modalities and compare sides.',
      'Assess coordination and gait only when safe and appropriate.',
      'Thank the person and summarise the pattern of findings without over-interpreting.',
    ],
    safety: [
      'Assess falls risk before gait testing.',
      'Do not provoke pain or perform unsafe manoeuvres.',
      'Escalate sudden focal neurological symptoms as an emergency.',
    ],
    commonMisses: [
      'Not comparing sides.',
      'Poor explanation before sensory testing.',
      'Reporting isolated findings without describing the overall pattern.',
    ],
    source: {
      title: 'NCBI Bookshelf — Clinical Methods',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK201/',
    },
  },
  {
    id: 'observations',
    title: 'Vital signs and observations',
    category: 'Patient safety',
    objective:
      'Recognise the purpose, units and safe documentation of routine observations.',
    equipment: [
      'Validated thermometer',
      'Blood-pressure monitor',
      'Pulse oximeter',
      'Watch or timer',
    ],
    steps: [
      'Confirm identity, explain the observations and obtain consent.',
      'Choose equipment appropriate to the person and the measurement.',
      'Allow the person to rest and position them appropriately where required.',
      'Measure temperature, pulse, respiratory rate, blood pressure and oxygen saturation using the locally taught technique.',
      'Record the value, unit, time, method and any relevant context accurately.',
      'Compare with the local observation chart and consider the whole clinical picture.',
      'Report abnormal or concerning observations promptly to the supervising clinician.',
    ],
    safety: [
      'Use age-appropriate reference charts and equipment.',
      'Do not rely on a single normal value when the person appears unwell.',
      'Escalate according to local early-warning and emergency protocols.',
    ],
    commonMisses: [
      'Estimating respiratory rate without counting.',
      'Using an incorrect cuff size.',
      'Recording a number without units, time or escalation.',
    ],
    source: {
      title: 'NHS — Vital signs and clinical observations',
      url: 'https://www.nice.org.uk/guidance/cg50',
    },
  },
]
