export type FirstYearFlashcardSeed = {
  key: string
  subject: string
  topic: string
  front: string
  back: string
}

export type FirstYearQuestionSeed = {
  key: string
  topic: string
  prompt: string
  options: readonly string[]
  correctIndex: number
  explanation: string
}

export type FirstYearQuizSeed = {
  key: string
  subject: string
  title: string
  description: string
  questions: readonly FirstYearQuestionSeed[]
}

export const firstYearFlashcards: readonly FirstYearFlashcardSeed[] = [
  {
    key: 'anatomy-position',
    subject: 'Anatomy',
    topic: 'Introduction to anatomy and anatomical position',
    front: 'What is the standard anatomical position?',
    back: 'Standing upright, facing forward, head and eyes forward, upper limbs by the sides, palms facing forward, and feet directed forward.',
  },
  {
    key: 'anatomy-planes',
    subject: 'Anatomy',
    topic: 'Anatomical planes, directions and movements',
    front: 'What does the median plane divide?',
    back: 'The median (midsagittal) plane divides the body into equal right and left halves.',
  },
  {
    key: 'histo-epithelium',
    subject: 'Histology and Embryology',
    topic: 'Epithelial tissue: classification and functions',
    front: 'Does epithelium contain blood vessels?',
    back: 'No. Epithelium is avascular and receives nutrients by diffusion from the underlying connective tissue.',
  },
  {
    key: 'histo-germ-layers',
    subject: 'Histology and Embryology',
    topic: 'Gastrulation and the three germ layers',
    front: 'Name the three primary embryonic germ layers.',
    back: 'Ectoderm, mesoderm and endoderm. They give rise to the body tissues and organ systems during development.',
  },
  {
    key: 'biology-mitosis',
    subject: 'Medical Biology',
    topic: 'Cell cycle, mitosis and meiosis',
    front: 'What is the main result of mitosis?',
    back: 'Two genetically similar daughter cells with the same chromosome number as the parent cell.',
  },
  {
    key: 'biology-dna',
    subject: 'Medical Biology',
    topic: 'DNA structure, replication and repair',
    front: 'Which bases pair in double-stranded DNA?',
    back: 'Adenine pairs with thymine (A–T), and guanine pairs with cytosine (G–C).',
  },
  {
    key: 'chem-ph',
    subject: 'Medical Chemistry',
    topic: 'Acids, bases, pH and buffer systems',
    front: 'What does pH measure?',
    back: 'pH expresses hydrogen-ion activity; in dilute aqueous solutions it is commonly approximated as the negative base-10 logarithm of hydrogen-ion concentration.',
  },
  {
    key: 'chem-enzyme',
    subject: 'Biochemistry',
    topic: 'Enzymes: activity, inhibition and regulation',
    front: 'How do enzymes affect activation energy?',
    back: 'Enzymes lower the activation energy of a reaction and increase its rate without being consumed.',
  },
  {
    key: 'biochem-atp',
    subject: 'Biochemistry',
    topic: 'ATP, bioenergetics and metabolic overview',
    front: 'What is the main role of ATP in cells?',
    back: 'ATP is a readily usable energy-transfer molecule. Hydrolysis of its terminal phosphate group can drive energy-requiring cellular processes.',
  },
  {
    key: 'biochem-glycolysis',
    subject: 'Biochemistry',
    topic: 'Glycolysis and glucose metabolism',
    front: 'Where does glycolysis occur and what is its net ATP yield per glucose?',
    back: 'Glycolysis occurs in the cytosol and has a net yield of two ATP and two NADH per glucose, producing two pyruvate molecules.',
  },
  {
    key: 'biophysics-osmosis',
    subject: 'Medical Biophysics',
    topic: 'Diffusion, osmosis and membrane transport',
    front: 'What is osmosis?',
    back: 'Net movement of water across a selectively permeable membrane toward the side with the higher effective solute concentration.',
  },
  {
    key: 'biophysics-pressure',
    subject: 'Medical Biophysics',
    topic: 'Pressure, fluids and blood-flow principles',
    front: 'What is pressure?',
    back: 'Pressure is force applied per unit area: P = F/A. Its SI unit is the pascal (Pa).',
  },
  {
    key: 'phys-action-potential',
    subject: 'Physiology',
    topic: 'Cell membrane potentials and action potentials',
    front:
      'Which ion movement causes the rapid depolarisation phase of a typical neuronal action potential?',
    back: 'Rapid sodium-ion (Na⁺) entry through voltage-gated sodium channels.',
  },
  {
    key: 'phys-cardiac-output',
    subject: 'Physiology',
    topic: 'Cardiac output and regulation of circulation',
    front: 'How is cardiac output calculated?',
    back: 'Cardiac output = heart rate × stroke volume. It is the volume of blood pumped by one ventricle per minute.',
  },
  {
    key: 'latin-brady',
    subject: 'Latin and Medical Terminology',
    topic: 'Prefixes used in medical terminology',
    front: 'What does the prefix brady- mean?',
    back: 'Slow. For example, bradycardia means a slower-than-expected heart rate.',
  },
  {
    key: 'latin-hepat',
    subject: 'Latin and Medical Terminology',
    topic: 'Greek and Latin roots for organs and systems',
    front: 'What does the combining form hepat/o mean?',
    back: 'Liver. For example, hepatitis refers to inflammation of the liver.',
  },
  {
    key: 'russian-bol',
    subject: 'Medical Russian and Patient Communication',
    topic: 'Symptoms, pain and common complaints',
    front: 'What does the Russian word «боль» mean?',
    back: 'Pain. «Где болит?» means “Where does it hurt?”',
  },
  {
    key: 'russian-golova',
    subject: 'Medical Russian and Patient Communication',
    topic: 'Body parts and anatomical vocabulary',
    front: 'What does «голова» mean in Russian?',
    back: 'Head. The word is pronounced approximately ga-la-VA.',
  },
  {
    key: 'nursing-hand-hygiene',
    subject: 'Nursing and Fundamentals of Patient Care',
    topic: 'Hand hygiene and standard infection precautions',
    front: 'When should healthcare workers perform hand hygiene?',
    back: 'Before touching a patient, before an aseptic task, after body-fluid exposure risk, after touching a patient, and after touching patient surroundings.',
  },
  {
    key: 'nursing-consent',
    subject: 'Nursing and Fundamentals of Patient Care',
    topic: 'Professional behaviour, consent and patient dignity',
    front: 'What makes informed consent valid?',
    back: 'The patient receives understandable relevant information, has decision-making capacity, decides voluntarily, and agrees to the proposed intervention.',
  },
]

export const firstYearQuizBank: readonly FirstYearQuizSeed[] = [
  {
    key: 'anatomy',
    subject: 'Anatomy',
    title: 'Year 1 · Anatomy essentials',
    description: 'Foundational anatomical position, planes and structural terminology.',
    questions: [
      {
        key: 'anatomy-q1',
        topic: 'Introduction to anatomy and anatomical position',
        prompt: 'In the standard anatomical position, the palms face:',
        options: ['Backward', 'Forward', 'Medially', 'Downward'],
        correctIndex: 1,
        explanation:
          'The standard anatomical position has the palms facing anteriorly (forward).',
      },
      {
        key: 'anatomy-q2',
        topic: 'Anatomical planes, directions and movements',
        prompt: 'Which plane divides the body into equal right and left halves?',
        options: ['Coronal plane', 'Transverse plane', 'Median plane', 'Oblique plane'],
        correctIndex: 2,
        explanation:
          'The median or midsagittal plane passes through the midline and creates equal right and left halves.',
      },
      {
        key: 'anatomy-q3',
        topic: 'Bones: classification, structure and development',
        prompt: 'The shaft of a typical long bone is called the:',
        options: ['Epiphysis', 'Diaphysis', 'Metaphysis', 'Periosteum'],
        correctIndex: 1,
        explanation: 'The diaphysis is the shaft; the epiphyses are the expanded ends.',
      },
    ],
  },
  {
    key: 'histology',
    subject: 'Histology and Embryology',
    title: 'Year 1 · Histology and embryology essentials',
    description: 'Tissue organisation and the earliest stages of human development.',
    questions: [
      {
        key: 'histo-q1',
        topic: 'Epithelial tissue: classification and functions',
        prompt: 'Which statement about epithelium is correct?',
        options: [
          'It is richly vascular',
          'It is avascular',
          'It contains no cells',
          'It is found only in the skin',
        ],
        correctIndex: 1,
        explanation:
          'Epithelial tissue is avascular and is nourished by diffusion from underlying connective tissue.',
      },
      {
        key: 'histo-q2',
        topic: 'Gastrulation and the three germ layers',
        prompt: 'Which three layers are established during gastrulation?',
        options: [
          'Ectoderm, mesoderm and endoderm',
          'Dermis, epidermis and hypodermis',
          'Amnion, chorion and placenta',
          'Neural tube, notochord and somites',
        ],
        correctIndex: 0,
        explanation:
          'Gastrulation establishes the three primary germ layers: ectoderm, mesoderm and endoderm.',
      },
      {
        key: 'histo-q3',
        topic: 'Blood and haemopoietic tissue',
        prompt: 'Which formed element is primarily responsible for oxygen transport?',
        options: ['Platelet', 'Erythrocyte', 'Neutrophil', 'Lymphocyte'],
        correctIndex: 1,
        explanation:
          'Erythrocytes contain haemoglobin, which carries most oxygen in blood.',
      },
    ],
  },
  {
    key: 'biology',
    subject: 'Medical Biology',
    title: 'Year 1 · Medical biology and genetics',
    description: 'Cell division, DNA and fundamental inheritance.',
    questions: [
      {
        key: 'biology-q1',
        topic: 'Cell cycle, mitosis and meiosis',
        prompt: 'Mitosis normally produces:',
        options: [
          'Four haploid cells',
          'Two genetically similar daughter cells',
          'Two gametes',
          'One cell with twice the chromosome number',
        ],
        correctIndex: 1,
        explanation:
          'Mitosis produces two daughter cells that generally retain the parent cell chromosome number.',
      },
      {
        key: 'biology-q2',
        topic: 'DNA structure, replication and repair',
        prompt: 'In DNA, adenine pairs with:',
        options: ['Guanine', 'Cytosine', 'Thymine', 'Uracil'],
        correctIndex: 2,
        explanation:
          'In DNA, adenine pairs with thymine, while guanine pairs with cytosine.',
      },
      {
        key: 'biology-q3',
        topic: 'Mendelian inheritance and pedigrees',
        prompt: 'A dominant allele is typically expressed in a heterozygote when:',
        options: [
          'It is absent',
          'One copy is present',
          'Two recessive alleles are present',
          'The gene is on mitochondrial DNA only',
        ],
        correctIndex: 1,
        explanation:
          'For a simple autosomal dominant trait, one copy of the dominant allele is sufficient for the phenotype.',
      },
    ],
  },
  {
    key: 'chemistry',
    subject: 'Medical Chemistry',
    title: 'Year 1 · Medical chemistry',
    description: 'pH, buffers and the basic chemistry of enzymes.',
    questions: [
      {
        key: 'chem-q1',
        topic: 'Acids, bases, pH and buffer systems',
        prompt: 'A solution with pH 3 is, compared with a solution of pH 4:',
        options: [
          'Ten times more acidic by hydrogen-ion concentration',
          'Ten times less acidic',
          'The same acidity',
          'One hundred times less acidic',
        ],
        correctIndex: 0,
        explanation:
          'A one-unit decrease in pH corresponds to a tenfold increase in hydrogen-ion concentration in the usual dilute-solution approximation.',
      },
      {
        key: 'chem-q2',
        topic: 'Acids, bases, pH and buffer systems',
        prompt: 'A buffer solution primarily resists changes in:',
        options: ['Temperature', 'pH', 'Pressure', 'Volume'],
        correctIndex: 1,
        explanation:
          'Buffers limit pH changes when modest amounts of acid or base are added.',
      },
      {
        key: 'chem-q3',
        topic: 'Oxidation-reduction reactions',
        prompt: 'Oxidation is best described as:',
        options: [
          'Gain of electrons',
          'Loss of electrons',
          'Gain of protons only',
          'Loss of neutrons',
        ],
        correctIndex: 1,
        explanation: 'Oxidation is loss of electrons; reduction is gain of electrons.',
      },
    ],
  },
  {
    key: 'biochemistry',
    subject: 'Biochemistry',
    title: 'Year 1 - Biochemistry foundations',
    description: 'Enzymes, ATP and introductory energy metabolism.',
    questions: [
      {
        key: 'biochem-q1',
        topic: 'Enzymes: activity, inhibition and regulation',
        prompt: 'The main catalytic effect of an enzyme is to:',
        options: [
          'Increase activation energy',
          'Lower activation energy',
          'Change the reaction equilibrium',
          'Be consumed in the reaction',
        ],
        correctIndex: 1,
        explanation:
          'Enzymes lower activation energy, increasing reaction rate without changing the reaction equilibrium.',
      },
      {
        key: 'biochem-q2',
        topic: 'ATP, bioenergetics and metabolic overview',
        prompt: 'ATP is best described as:',
        options: [
          'A structural membrane lipid',
          'A cellular energy-transfer molecule',
          'A DNA base',
          'A digestive enzyme',
        ],
        correctIndex: 1,
        explanation: 'ATP transfers usable chemical energy to many cellular processes.',
      },
      {
        key: 'biochem-q3',
        topic: 'Glycolysis and glucose metabolism',
        prompt: 'Where does glycolysis take place?',
        options: ['Mitochondrial matrix', 'Cytosol', 'Nucleus', 'Golgi apparatus'],
        correctIndex: 1,
        explanation:
          'Glycolysis occurs in the cytosol and converts glucose to pyruvate.',
      },
    ],
  },
  {
    key: 'biophysics',
    subject: 'Medical Biophysics',
    title: 'Year 1 · Medical biophysics',
    description: 'Membrane transport, pressure and medical measurement.',
    questions: [
      {
        key: 'biophysics-q1',
        topic: 'Diffusion, osmosis and membrane transport',
        prompt: 'Osmosis is the net movement of:',
        options: [
          'Solute against its gradient using ATP',
          'Water across a selectively permeable membrane',
          'Proteins through a nucleus',
          'Gas from low to high pressure only',
        ],
        correctIndex: 1,
        explanation:
          'Osmosis describes water movement across a selectively permeable membrane due to a difference in effective solute concentration.',
      },
      {
        key: 'biophysics-q2',
        topic: 'Pressure, fluids and blood-flow principles',
        prompt: 'The SI unit of pressure is the:',
        options: ['Joule', 'Watt', 'Pascal', 'Newton'],
        correctIndex: 2,
        explanation:
          'Pressure is measured in pascals (Pa), equivalent to newtons per square metre.',
      },
      {
        key: 'biophysics-q3',
        topic: 'Sound, ultrasound and hearing',
        prompt: 'Diagnostic ultrasound uses:',
        options: [
          'High-frequency sound waves',
          'Ionising X-rays',
          'Gamma radiation',
          'Static magnetic fields only',
        ],
        correctIndex: 0,
        explanation:
          'Ultrasound imaging uses high-frequency sound waves and their echoes.',
      },
    ],
  },
  {
    key: 'physiology',
    subject: 'Physiology',
    title: 'Year 1 · Human physiology',
    description: 'Neuronal signalling, circulation and respiration.',
    questions: [
      {
        key: 'phys-q1',
        topic: 'Cell membrane potentials and action potentials',
        prompt:
          'The rapid depolarisation of a typical neuronal action potential is mainly caused by:',
        options: [
          'Sodium entering the cell',
          'Potassium entering the cell',
          'Chloride leaving the cell',
          'Calcium leaving the cell',
        ],
        correctIndex: 0,
        explanation:
          'Voltage-gated sodium channels open, allowing Na⁺ to enter and rapidly depolarise the membrane.',
      },
      {
        key: 'phys-q2',
        topic: 'Cardiac output and regulation of circulation',
        prompt: 'Cardiac output equals:',
        options: [
          'Blood pressure × resistance',
          'Heart rate × stroke volume',
          'Stroke volume ÷ heart rate',
          'Respiratory rate × tidal volume',
        ],
        correctIndex: 1,
        explanation:
          'Cardiac output is the volume ejected per minute: heart rate multiplied by stroke volume.',
      },
      {
        key: 'phys-q3',
        topic: 'Respiratory mechanics and gas exchange',
        prompt: 'Most oxygen in arterial blood is transported:',
        options: [
          'Dissolved freely in plasma',
          'Bound to haemoglobin',
          'As bicarbonate',
          'Inside platelets',
        ],
        correctIndex: 1,
        explanation:
          'Most oxygen is carried bound to haemoglobin in erythrocytes; only a small amount is dissolved in plasma.',
      },
    ],
  },
  {
    key: 'latin',
    subject: 'Latin and Medical Terminology',
    title: 'Year 1 · Medical terminology',
    description: 'Common roots, prefixes and anatomical language.',
    questions: [
      {
        key: 'latin-q1',
        topic: 'Prefixes used in medical terminology',
        prompt: 'The prefix brady- means:',
        options: ['Fast', 'Slow', 'Painful', 'Around'],
        correctIndex: 1,
        explanation: 'Brady- means slow; tachy- means fast.',
      },
      {
        key: 'latin-q2',
        topic: 'Greek and Latin roots for organs and systems',
        prompt: 'The combining form hepat/o refers to the:',
        options: ['Kidney', 'Liver', 'Heart', 'Lung'],
        correctIndex: 1,
        explanation: 'Hepat/o is the combining form for the liver.',
      },
      {
        key: 'latin-q3',
        topic: 'Anatomical terms of position and direction',
        prompt: 'In anatomical terminology, superior means:',
        options: [
          'Toward the feet',
          'Toward the head',
          'Toward the midline',
          'Toward the back',
        ],
        correctIndex: 1,
        explanation: 'Superior means toward the head or upper part of a structure.',
      },
    ],
  },
  {
    key: 'russian',
    subject: 'Medical Russian and Patient Communication',
    title: 'Year 1 · Medical Russian basics',
    description:
      'Useful patient-facing vocabulary for everyday clinical communication.',
    questions: [
      {
        key: 'russian-q1',
        topic: 'Symptoms, pain and common complaints',
        prompt: 'What does «боль» mean?',
        options: ['Fever', 'Pain', 'Cough', 'Sleep'],
        correctIndex: 1,
        explanation: '«Боль» means pain. «Где болит?» means “Where does it hurt?”',
      },
      {
        key: 'russian-q2',
        topic: 'Body parts and anatomical vocabulary',
        prompt: 'What does «голова» mean?',
        options: ['Hand', 'Head', 'Leg', 'Chest'],
        correctIndex: 1,
        explanation: '«Голова» means head.',
      },
      {
        key: 'russian-q3',
        topic: 'Greetings and introducing yourself to a patient',
        prompt: 'Which phrase is a polite Russian greeting?',
        options: ['Здравствуйте', 'До свидания', 'Спасибо', 'Пожалуйста'],
        correctIndex: 0,
        explanation:
          '«Здравствуйте» is a polite hello/greeting. The other options mean goodbye, thank you and please/you are welcome.',
      },
    ],
  },
  {
    key: 'patient-care',
    subject: 'Nursing and Fundamentals of Patient Care',
    title: 'Year 1 · Patient care and safety',
    description: 'Infection prevention, observations and patient dignity.',
    questions: [
      {
        key: 'care-q1',
        topic: 'Hand hygiene and standard infection precautions',
        prompt: 'Which is one of the WHO hand-hygiene moments?',
        options: [
          'Only at the end of a shift',
          'Before touching a patient',
          'Only when hands look dirty',
          'Only before entering the hospital',
        ],
        correctIndex: 1,
        explanation:
          'Hand hygiene is required before touching a patient, among other key moments.',
      },
      {
        key: 'care-q2',
        topic: 'Measuring temperature, pulse and respiratory rate',
        prompt: 'Which observation directly measures heart beats per minute?',
        options: ['Respiratory rate', 'Pulse rate', 'Temperature', 'Oxygen flow rate'],
        correctIndex: 1,
        explanation:
          'Pulse rate is the number of palpable arterial pulsations per minute and is commonly used to estimate heart rate.',
      },
      {
        key: 'care-q3',
        topic: 'Professional behaviour, consent and patient dignity',
        prompt: 'Before a non-emergency examination, a student should first:',
        options: [
          'Proceed without explanation',
          'Explain the procedure and obtain appropriate consent',
          'Ask another patient to agree',
          'Record a diagnosis',
        ],
        correctIndex: 1,
        explanation:
          'Explain what will happen, respect the patient, and obtain appropriate consent before proceeding.',
      },
    ],
  },
]
