export type PathwayTopic = {
  title: string
  detail: string
  resource?: string
}

export type PathwayYear = {
  year: number
  title: string
  subtitle: string
  focus: string
  subjects: string[]
  topics: PathwayTopic[]
  status: 'supplementary'
}

export const chuvsuPathwaySources = [
  {
    title: 'Chuvash State University — General Medicine programme (2026 entry)',
    url: 'https://www.chuvsu.ru/sveden/education/programs/napravlennosty-profily-lechebnoe-delo-31.05.01.html',
    note: 'Official programme page confirms specialty 31.05.01, full-time study and a six-year duration. Select the correct year of entry before using the programme documents.',
  },
  {
    title: 'ChuvSU Department of Anatomy — 2026/2027 class and lecture schedules',
    url: 'https://anat.chuvsu.ru/en/schedule.html',
    note: 'Official departmental schedules and topic plans for General Medicine years 1–3, with separate paediatrics and dentistry schedules. Use the student’s actual cohort and semester.',
  },
  {
    title: 'ChuvSU Department of Anatomy — approved 2026/2027 examination questions',
    url: 'https://anat.chuvsu.ru/en/exams.html',
    note: 'Department and methodological committee approved anatomy examination question lists, including General Medicine Year II. These are assessment references, not a substitute for the complete course RPD.',
  },
  {
    title: 'Chuvash State University — 2025 General Medicine study plan',
    url: 'https://up.chuvsu.ru/Plans/Plan.aspx?id=2615',
    note: 'Official 2025 plan and linked course programme documents. Check the current cohort timetable and each RPD for exact semester placement.',
  },
  {
    title: 'ChuvSU Department of Anatomy — Teaching',
    url: 'https://anat.chuvsu.ru/en/education.html',
    note: 'The department describes Human Anatomy and Topographic Anatomy/Operative Surgery teaching across years 1–4.',
  },
  {
    title: 'ChuvSU Department of Anatomy — Recommended reading',
    url: 'https://anat.chuvsu.ru/en/literature.html',
    note: 'Official recommended reading for Human Anatomy (years 1–2) and Topographic Anatomy/Operative Surgery (years 2–4).',
  },
] as const

/**
 * A guided supplementary learning sequence, not an official ChuvSU year/semester
 * mapping. The official programme catalogue is shown separately in Curriculum.
 */
export const sixYearPathway: readonly PathwayYear[] = [
  {
    year: 1,
    title: 'Medical foundations',
    subtitle: 'Build the language and science of medicine',
    focus:
      'Learn how the body is organised, how cells work, and how to study medical science confidently.',
    status: 'supplementary',
    subjects: [
      'Medical Biology',
      'Medical Chemistry',
      'Anatomy',
      'Histology, Embryology and Cytology',
      'Medical Physics',
      'Latin Language',
      'Bioethics',
      'General Patient Care',
    ],
    topics: [
      {
        title: 'The human body and anatomical language',
        detail:
          'Planes, directions, regions, cavities, levels of organisation and homeostasis.',
      },
      {
        title: 'Cells and biomolecules',
        detail:
          'Cell membranes, organelles, DNA, proteins, carbohydrates, lipids and basic metabolism.',
      },
      {
        title: 'Foundations of tissue biology',
        detail:
          'Epithelial, connective, muscle and nervous tissue; introductory microscopy.',
      },
      {
        title: 'Chemistry for medicine',
        detail:
          'Atoms, bonds, solutions, pH, buffers and biologically important molecules.',
      },
      {
        title: 'Medical physics and imaging',
        detail:
          'Units, pressure, fluids, electricity, sound and the principles behind common imaging.',
      },
      {
        title: 'Medical language and ethics',
        detail:
          'Latin roots, clinical vocabulary, confidentiality, consent and respectful communication.',
      },
      {
        title: 'Introduction to patient care',
        detail:
          'Professional conduct, infection prevention, observation and basic patient comfort.',
      },
    ],
  },
  {
    year: 2,
    title: 'Integrated preclinical science',
    subtitle: 'Connect structure with normal function',
    focus:
      'Bring anatomy, histology, physiology, biochemistry and microbiology together before clinical reasoning.',
    status: 'supplementary',
    subjects: [
      'Anatomy and Neuroanatomy',
      'Normal Physiology',
      'Biochemistry',
      'Microbiology and Virology',
      'Medical Genetics',
      'Molecular Biology',
      'Immunology',
      'Pharmacology',
      'Pathological Anatomy',
      'Pathophysiology',
    ],
    topics: [
      {
        title: 'Organ-system anatomy',
        detail:
          'Thorax, abdomen, pelvis, limbs, head and neck, neuroanatomy and anatomical relationships.',
      },
      {
        title: 'Normal physiology',
        detail:
          'Excitable tissues, cardiovascular, respiratory, renal, gastrointestinal, endocrine and nervous-system function.',
      },
      {
        title: 'Metabolism and molecular medicine',
        detail:
          'Enzymes, energy metabolism, nutrition, gene expression and inheritance.',
      },
      {
        title: 'Histology and embryology',
        detail:
          'Organ histology, gametogenesis, fertilisation, early development and tissue organisation.',
      },
      {
        title: 'Microbes and host defence',
        detail:
          'Bacteria, viruses, fungi, parasites, innate immunity and adaptive immunity.',
      },
      {
        title: 'Foundations of disease',
        detail:
          'Cell injury, inflammation, repair, haemodynamic changes and mechanisms of disease.',
      },
      {
        title: 'Principles of pharmacology',
        detail:
          'Pharmacokinetics, pharmacodynamics, receptors, adverse effects and safe learning of drug classes.',
      },
    ],
  },
  {
    year: 3,
    title: 'Transition to clinical medicine',
    subtitle: 'Learn to understand a patient presentation',
    focus:
      'Move from normal science into structured history-taking, examination and introductory clinical disciplines.',
    status: 'supplementary',
    subjects: [
      'Propaedeutics of Internal Medicine',
      'General Surgery',
      'Topographic Anatomy and Operative Surgery',
      'Radiology',
      'Clinical Pharmacology',
      'Infectious Diseases',
      'Epidemiology',
      'General Patient Care',
    ],
    topics: [
      {
        title: 'History-taking and clinical communication',
        detail:
          'Presenting complaint, history of present illness, past history, medication history and a structured summary.',
      },
      {
        title: 'General physical examination',
        detail:
          'Preparation, consent, inspection, basic observations and respectful examination technique.',
      },
      {
        title: 'Clinical reasoning foundations',
        detail:
          'Problem representation, differential diagnosis as a learning exercise and uncertainty.',
      },
      {
        title: 'Surgical foundations',
        detail:
          'Asepsis, wound healing, tissue response, perioperative principles and surgical anatomy.',
      },
      {
        title: 'Introduction to diagnostic methods',
        detail:
          'Laboratory-test concepts, radiographic orientation, ultrasound principles and limitations.',
      },
      {
        title: 'Infection and population health',
        detail:
          'Transmission, prevention, epidemiological measures and antimicrobial stewardship concepts.',
      },
    ],
  },
  {
    year: 4,
    title: 'Core clinical disciplines',
    subtitle: 'Study disease across organ systems',
    focus:
      'Integrate clinical presentations with pathophysiology, investigations and supervised examination skills.',
    status: 'supplementary',
    subjects: [
      'Internal Medicine',
      'Surgery',
      'Pediatrics',
      'Obstetrics and Gynecology',
      'Neurology and Neurosurgery',
      'Psychiatry',
      'Dermatovenereology',
      'Ophthalmology',
      'Otorhinolaryngology',
      'Urology',
    ],
    topics: [
      {
        title: 'Cardiovascular and respiratory medicine',
        detail: 'Symptoms, signs, core investigations and common disease mechanisms.',
      },
      {
        title: 'Gastrointestinal, liver and renal medicine',
        detail:
          'Clinical patterns, physiology links, laboratory interpretation and imaging concepts.',
      },
      {
        title: 'Surgery and perioperative care',
        detail:
          'Common surgical presentations, wound care, perioperative risk and post-operative observation.',
      },
      {
        title: 'Child health',
        detail:
          'Growth and development, age-related physiology, communication with children and caregivers.',
      },
      {
        title: 'Women’s health',
        detail:
          'Reproductive anatomy, menstrual physiology, pregnancy foundations and common gynaecological presentations.',
      },
      {
        title: 'Neurology and mental health',
        detail:
          'Neurological localisation, mental-state examination and common clinical syndromes.',
      },
      {
        title: 'Special senses and skin',
        detail: 'Eye, ear, nose, throat and dermatological examination principles.',
      },
    ],
  },
  {
    year: 5,
    title: 'Advanced clinical medicine',
    subtitle: 'Deepen integration and supervised practice',
    focus:
      'Build a broader clinical framework across hospital and specialty disciplines.',
    status: 'supplementary',
    subjects: [
      'Hospital Therapy',
      'Hospital Surgery',
      'Infectious Diseases',
      'Oncology and Radiation Therapy',
      'Endocrinology',
      'Traumatology and Orthopedics',
      'Anesthesiology and Intensive Care',
      'Clinical Laboratory Diagnostics',
      'Clinical Immunology and Allergology',
      'Medical Rehabilitation',
    ],
    topics: [
      {
        title: 'Complex internal medicine',
        detail:
          'Multisystem presentations, comorbidity, investigations and evidence-based discussion.',
      },
      {
        title: 'Advanced surgery and trauma',
        detail:
          'Acute surgical presentations, trauma assessment frameworks and post-operative complications.',
      },
      {
        title: 'Cancer and haematology foundations',
        detail:
          'Cancer biology, staging concepts, treatment modalities and supportive care.',
      },
      {
        title: 'Critical care principles',
        detail:
          'Recognition of deterioration, monitoring, airway concepts and supervised emergency response.',
      },
      {
        title: 'Clinical laboratory and diagnostics',
        detail:
          'Pre-analytical factors, test characteristics, patterns and interpretation limits.',
      },
      {
        title: 'Rehabilitation and long-term care',
        detail:
          'Functional assessment, recovery goals, disability and multidisciplinary care.',
      },
      {
        title: 'Evidence-based medicine',
        detail:
          'Clinical questions, study design, bias, risk measures and appraisal of research.',
      },
    ],
  },
  {
    year: 6,
    title: 'Clinical integration and graduation',
    subtitle: 'Consolidate knowledge for supervised professional transition',
    focus:
      'Integrate medicine, surgery, women’s health, ambulatory care and professional responsibilities.',
    status: 'supplementary',
    subjects: [
      'Outpatient Therapy',
      'Prehospital Emergency Care',
      'Forensic Medicine',
      'Public Health and Healthcare Organisation',
      'Clinical Pharmacology',
      'Functional Diagnostics',
      'Medical Rehabilitation',
      'Clinical Practice and State Attestation',
    ],
    topics: [
      {
        title: 'Integrated patient assessment',
        detail:
          'Presentations that cross specialty boundaries, prioritisation and clear clinical handover.',
      },
      {
        title: 'Ambulatory and general practice',
        detail:
          'Continuity of care, prevention, chronic disease review and safety-netting concepts.',
      },
      {
        title: 'Emergency and prehospital frameworks',
        detail:
          'Structured initial assessment, escalation, team communication and supervised skills.',
      },
      {
        title: 'Women’s health and maternity practice',
        detail:
          'Obstetric and gynaecological assessment principles and supervised clinical learning.',
      },
      {
        title: 'Professional, legal and ethical medicine',
        detail:
          'Documentation, consent, confidentiality, patient rights and forensic principles.',
      },
      {
        title: 'Final examination preparation',
        detail:
          'Integrated revision, oral explanation, clinical case discussion and knowledge-gap review.',
      },
    ],
  },
]
