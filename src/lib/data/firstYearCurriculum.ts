import type { SubjectColor } from '../../types/database'

export type CurriculumSubjectSeed = {
  name: string
  description: string
  color: SubjectColor
  topics: readonly string[]
}

/**
 * English-first Year 1 General Medicine foundation map.
 * Chuvash State University publishes the current Year 1 Anatomy plan;
 * the remaining foundation topics are a broad study map, not a claim that
 * every item is on the student's official semester timetable.
 */
export const firstYearCurriculum: readonly CurriculumSubjectSeed[] = [
  {
    name: 'Anatomy',
    description: 'Gross anatomy, anatomical language, body regions and organ systems.',
    color: 'sage',
    topics: [
      'Introduction to anatomy and anatomical position',
      'Anatomical planes, directions and movements',
      'Bones: classification, structure and development',
      'Axial skeleton: skull, vertebral column and thoracic cage',
      'Appendicular skeleton: upper and lower limbs',
      'Joints: classification, structure and movements',
      'Skeletal muscles: structure and actions',
      'Back, thorax and abdominal wall',
      'Upper limb: regions, vessels and nerves',
      'Lower limb: regions, vessels and nerves',
      'Heart: chambers, valves and blood supply',
      'Arteries, veins and lymphatic system',
      'Respiratory system: airways and lungs',
      'Digestive system: organs and peritoneum',
      'Urinary system: kidneys and urinary passages',
      'Reproductive systems: basic anatomy',
      'Endocrine glands and their locations',
      'Central and peripheral nervous systems',
      'Cranial nerves and spinal nerves: overview',
      'Special senses: eye, ear, taste and smell',
      'Surface anatomy and anatomical imaging basics',
    ],
  },
  {
    name: 'Histology and Embryology',
    description:
      'Microscopic anatomy, tissue identification and early human development.',
    color: 'teal',
    topics: [
      'Microscope, slide preparation and staining',
      'Cell membrane, cytoplasm and nucleus',
      'Cell organelles and intracellular inclusions',
      'Epithelial tissue: classification and functions',
      'Connective tissue proper and extracellular matrix',
      'Cartilage and bone tissue',
      'Blood and haemopoietic tissue',
      'Skeletal, cardiac and smooth muscle tissue',
      'Nervous tissue and synapses',
      'Gametogenesis: spermatogenesis and oogenesis',
      'Fertilisation and cleavage',
      'Blastocyst formation and implantation',
      'Gastrulation and the three germ layers',
      'Neurulation and early organogenesis',
      'Placenta, foetal membranes and fetal circulation',
      'Developmental periods and congenital anomalies',
    ],
  },
  {
    name: 'Medical Biology',
    description:
      'Cell biology, molecular genetics, inheritance and medically relevant biology.',
    color: 'navy',
    topics: [
      'Cell theory and levels of biological organisation',
      'Prokaryotic and eukaryotic cell structure',
      'Cell membrane transport and cell signalling',
      'Cell cycle, mitosis and meiosis',
      'DNA structure, replication and repair',
      'RNA, transcription and translation',
      'Gene expression and regulation',
      'Mendelian inheritance and pedigrees',
      'Chromosomes, karyotypes and chromosomal disorders',
      'Gene mutations and inherited disease',
      'Human population genetics and variation',
      'Stem cells, differentiation and apoptosis',
      'Medical parasitology: core concepts',
      'Host–parasite relationships and prevention',
    ],
  },
  {
    name: 'Medical Chemistry',
    description:
      'Chemical principles, solutions, acids, bases and reaction fundamentals.',
    color: 'sand',
    topics: [
      'Atomic structure, chemical bonds and molecular forces',
      'Solutions, concentration and dilution calculations',
      'Acids, bases, pH and buffer systems',
      'Oxidation-reduction reactions',
      'Chemical equilibrium and reaction kinetics',
      'Thermodynamics and energy changes',
      'Organic functional groups, isomerism and stereochemistry',
      'Chemical nomenclature and reaction equations',
      'Organic reaction types and functional-group properties',
      'Basic chemical calculations for medical sciences',
    ],
  },
  {
    name: 'Biochemistry',
    description: 'Biomolecules, enzymes and the biochemical foundations of metabolism.',
    color: 'plum',
    topics: [
      'Carbohydrates: structure and classification',
      'Lipids: fatty acids, phospholipids and steroids',
      'Amino acids, peptides and protein structure',
      'Protein properties and denaturation',
      'Enzymes: activity, inhibition and regulation',
      'Vitamins and coenzyme foundations',
      'ATP, bioenergetics and metabolic overview',
      'Glycolysis and glucose metabolism',
      'Citric acid cycle and oxidative phosphorylation',
      'Overview of carbohydrate, lipid and protein metabolism',
    ],
  },
  {
    name: 'Medical Biophysics',
    description:
      'Physical principles behind biological systems, diagnostics and measurement.',
    color: 'plum',
    topics: [
      'Physical quantities, units and measurement errors',
      'Biomechanics and forces in the human body',
      'Pressure, fluids and blood-flow principles',
      'Viscosity and surface tension in physiology',
      'Diffusion, osmosis and membrane transport',
      'Thermodynamics and heat exchange in the body',
      'Bioelectricity and resting membrane potential',
      'Optics, lenses and the human eye',
      'Sound, ultrasound and hearing',
      'Ionising radiation, protection and imaging principles',
      'Medical instrumentation and measurement basics',
    ],
  },
  {
    name: 'Physiology',
    description: 'Core mechanisms that explain how normal body systems function.',
    color: 'sage',
    topics: [
      'Homeostasis and physiological control systems',
      'Cell membrane potentials and action potentials',
      'Nerve impulse transmission and synapses',
      'Skeletal muscle contraction',
      'Blood: composition, functions and plasma',
      'Haemostasis and blood groups',
      'Cardiac muscle, cardiac cycle and ECG basics',
      'Cardiac output and regulation of circulation',
      'Microcirculation and blood pressure',
      'Respiratory mechanics and gas exchange',
      'Oxygen and carbon dioxide transport',
      'Renal function, filtration and urine formation',
      'Fluid, electrolyte and acid–base balance',
      'Digestion, absorption and gastrointestinal regulation',
      'Endocrine signalling and major hormones',
      'Nervous system organisation and reflexes',
      'Sensory physiology and special senses',
    ],
  },
  {
    name: 'Latin and Medical Terminology',
    description:
      'Medical word-building, anatomical nomenclature and clinical vocabulary.',
    color: 'teal',
    topics: [
      'Latin alphabet, pronunciation and stress',
      'Latin nouns: gender, number and cases',
      'First and second declensions',
      'Third declension and common anatomical forms',
      'Adjectives and noun–adjective agreement',
      'Anatomical terms of position and direction',
      'Prefixes used in medical terminology',
      'Suffixes used in medical terminology',
      'Greek and Latin roots for organs and systems',
      'Building and interpreting clinical terms',
      'Common prescription and clinical abbreviations',
    ],
  },
  {
    name: 'Medical Russian and Patient Communication',
    description:
      'Practical Russian vocabulary for daily life, clinical settings and patient interaction.',
    color: 'sand',
    topics: [
      'Russian alphabet, pronunciation and basic phrases',
      'Greetings and introducing yourself to a patient',
      'Body parts and anatomical vocabulary',
      'Symptoms, pain and common complaints',
      'Questions about onset, duration and severity',
      'Basic patient history and family history',
      'Numbers, dates, time and vital-sign vocabulary',
      'Directions and common hospital locations',
      'Polite instructions during a basic examination',
      'Communication, clarification and interpreter awareness',
    ],
  },
  {
    name: 'Nursing and Fundamentals of Patient Care',
    description:
      'Foundational patient-care skills, safety, hygiene and clinical professionalism.',
    color: 'navy',
    topics: [
      'Professional behaviour, consent and patient dignity',
      'Hand hygiene and standard infection precautions',
      'Personal protective equipment and safe disposal',
      'Patient identification and communication',
      'Measuring temperature, pulse and respiratory rate',
      'Blood pressure measurement fundamentals',
      'Patient hygiene, comfort and pressure-area prevention',
      'Safe patient positioning and mobility assistance',
      'Aseptic principles and basic wound-care concepts',
      'Clinical observation, documentation and escalation',
      'Basic first-aid principles and emergency awareness',
    ],
  },
] as const

export const curriculumSeedSummary = {
  university: 'Chuvash State University named after I.N. Ulyanov',
  institute: 'Medical Institute',
  programme: 'General Medicine (31.05.01)',
  academicYear: 1,
  teachingLanguage: 'English',
  timezone: 'Europe/Moscow',
} as const
