export const chuvsu2025PlanSource = {
  title: 'General Medicine (31.05.01) · 2025 study plan',
  url: 'https://up.chuvsu.ru/Plans/Plan.aspx?id=2615',
  institution: 'Chuvash State University named after I.N. Ulyanov',
  programme: 'General Medicine (31.05.01)',
  cohortYear: 2025,
  verifiedAt: '2026-12-01',
  note: 'This public plan lists programme disciplines but does not expose each student’s semester allocation on this page. Individual RPD documents and the cohort-specific schedule remain authoritative.',
} as const

export type OfficialSubjectGroup =
  | 'medical_foundation'
  | 'clinical_medicine'
  | 'university_core'
  | 'clinical_practice'
  | 'elective'

export type OfficialSubject = {
  name: string
  officialName: string
  block: string
  group: OfficialSubjectGroup
  rpdId?: number
}

export const chuvsu2025Subjects: readonly OfficialSubject[] = [
  {
    name: 'Latin Language',
    officialName: 'Латинский язык',
    block: 'Б1.В',
    rpdId: 205827,
    group: 'medical_foundation',
  },
  {
    name: 'Propaedeutics of Internal Medicine',
    officialName: 'Пропедевтика внутренних болезней',
    block: 'Б1.В',
    rpdId: 205889,
    group: 'clinical_medicine',
  },
  {
    name: 'Forensic Medicine',
    officialName: 'Судебная медицина',
    block: 'Б1.В',
    rpdId: 205888,
    group: 'clinical_medicine',
  },
  {
    name: 'Ultrasound Diagnostics',
    officialName: 'Ультразвуковая диагностика',
    block: 'Б1.В',
    rpdId: 205877,
    group: 'clinical_medicine',
  },
  {
    name: 'Occupational Diseases',
    officialName: 'Профессиональные болезни',
    block: 'Б1.В.ДЭ.01',
    rpdId: 205890,
    group: 'clinical_medicine',
  },
  {
    name: 'Prehospital Emergency Care',
    officialName: 'Неотложная помощь на догоспитальном этапе',
    block: 'Б1.В.ДЭ.01',
    rpdId: 205902,
    group: 'clinical_medicine',
  },
  {
    name: 'Dentistry',
    officialName: 'Стоматология',
    block: 'Б1.В.ДЭ.02',
    rpdId: 205895,
    group: 'clinical_medicine',
  },
  {
    name: 'Dental Technologies',
    officialName: 'Стоматологические технологии',
    block: 'Б1.В.ДЭ.02',
    rpdId: 205903,
    group: 'clinical_medicine',
  },
  {
    name: 'Medical Physics',
    officialName: 'Медицинская физика',
    block: 'Б1.О',
    rpdId: 205828,
    group: 'medical_foundation',
  },
  {
    name: 'History of Medicine',
    officialName: 'История медицины',
    block: 'Б1.О',
    rpdId: 205825,
    group: 'university_core',
  },
  {
    name: 'General Patient Care',
    officialName: 'Общий уход за больными',
    block: 'Б1.О',
    rpdId: 205882,
    group: 'medical_foundation',
  },
  {
    name: 'Medical Chemistry',
    officialName: 'Химия',
    block: 'Б1.О',
    rpdId: 205830,
    group: 'medical_foundation',
  },
  {
    name: 'Medical Biology',
    officialName: 'Биология',
    block: 'Б1.О',
    rpdId: 205832,
    group: 'medical_foundation',
  },
  {
    name: 'Bioethics',
    officialName: 'Биоэтика',
    block: 'Б1.О',
    rpdId: 205834,
    group: 'medical_foundation',
  },
  {
    name: 'Anatomy',
    officialName: 'Анатомия',
    block: 'Б1.О',
    rpdId: 205837,
    group: 'medical_foundation',
  },
  {
    name: 'Medical Informatics and Artificial Intelligence in Medicine',
    officialName: 'Медицинская информатика и искусственный интеллект в медицине',
    block: 'Б1.О',
    rpdId: 205829,
    group: 'medical_foundation',
  },
  {
    name: 'Biochemistry',
    officialName: 'Биохимия',
    block: 'Б1.О',
    rpdId: 205836,
    group: 'medical_foundation',
  },
  {
    name: 'Histology, Embryology and Cytology',
    officialName: 'Гистология, эмбриология, цитология',
    block: 'Б1.О',
    rpdId: 205839,
    group: 'medical_foundation',
  },
  {
    name: 'Normal Physiology',
    officialName: 'Нормальная физиология',
    block: 'Б1.О',
    rpdId: 239732,
    group: 'medical_foundation',
  },
  {
    name: 'Microbiology and Virology',
    officialName: 'Микробиология, вирусология',
    block: 'Б1.О',
    rpdId: 205841,
    group: 'medical_foundation',
  },
  {
    name: 'Hygiene',
    officialName: 'Гигиена',
    block: 'Б1.О',
    rpdId: 205844,
    group: 'medical_foundation',
  },
  {
    name: 'Molecular Biology',
    officialName: 'Молекулярная биология',
    block: 'Б1.О',
    rpdId: 205876,
    group: 'medical_foundation',
  },
  {
    name: 'Medical Genetics',
    officialName: 'Медицинская генетика',
    block: 'Б1.О',
    rpdId: 205852,
    group: 'medical_foundation',
  },
  {
    name: 'Disaster Medicine',
    officialName: 'Медицина катастроф',
    block: 'Б1.О',
    rpdId: 205843,
    group: 'clinical_medicine',
  },
  {
    name: 'Pharmacology',
    officialName: 'Фармакология',
    block: 'Б1.О',
    rpdId: 205845,
    group: 'medical_foundation',
  },
  {
    name: 'Pathological Anatomy',
    officialName: 'Патологическая анатомия',
    block: 'Б1.О',
    rpdId: 205846,
    group: 'medical_foundation',
  },
  {
    name: 'General Surgery',
    officialName: 'Общая хирургия',
    block: 'Б1.О',
    rpdId: 205864,
    group: 'clinical_medicine',
  },
  {
    name: 'Pathophysiology',
    officialName: 'Патофизиология',
    block: 'Б1.О',
    rpdId: 205847,
    group: 'medical_foundation',
  },
  {
    name: 'Clinical Immunology and Allergology',
    officialName: 'Клиническая иммунология и аллергология',
    block: 'Б1.О',
    rpdId: 205842,
    group: 'clinical_medicine',
  },
  {
    name: 'Topographic Anatomy and Operative Surgery',
    officialName: 'Топографическая анатомия и оперативная хирургия',
    block: 'Б1.О',
    rpdId: 205838,
    group: 'medical_foundation',
  },
  {
    name: 'Dermatovenereology',
    officialName: 'Дерматовенерология',
    block: 'Б1.О',
    rpdId: 205850,
    group: 'clinical_medicine',
  },
  {
    name: 'Radiology',
    officialName: 'Лучевая диагностика',
    block: 'Б1.О',
    rpdId: 205856,
    group: 'clinical_medicine',
  },
  {
    name: 'Faculty Surgery',
    officialName: 'Факультетская хирургия',
    block: 'Б1.О',
    rpdId: 205866,
    group: 'clinical_medicine',
  },
  {
    name: 'Endocrinology',
    officialName: 'Эндокринология',
    block: 'Б1.О',
    rpdId: 205859,
    group: 'clinical_medicine',
  },
  {
    name: 'Medical Rehabilitation',
    officialName: 'Медицинская реабилитация',
    block: 'Б1.О',
    rpdId: 205849,
    group: 'clinical_medicine',
  },
  {
    name: 'Neurology and Neurosurgery',
    officialName: 'Неврология, нейрохирургия',
    block: 'Б1.О',
    rpdId: 205851,
    group: 'clinical_medicine',
  },
  {
    name: 'Pediatrics',
    officialName: 'Педиатрия',
    block: 'Б1.О',
    rpdId: 205875,
    group: 'clinical_medicine',
  },
  {
    name: 'Faculty Therapy',
    officialName: 'Факультетская терапия',
    block: 'Б1.О',
    rpdId: 205858,
    group: 'clinical_medicine',
  },
  {
    name: 'Urology and Andrology',
    officialName: 'Урология, андрология',
    block: 'Б1.О',
    rpdId: 205867,
    group: 'clinical_medicine',
  },
  {
    name: 'Pediatric Surgery',
    officialName: 'Детская хирургия',
    block: 'Б1.О',
    rpdId: 205868,
    group: 'clinical_medicine',
  },
  {
    name: 'Psychiatry and Medical Psychology',
    officialName: 'Психиатрия, медицинская психология',
    block: 'Б1.О',
    rpdId: 205853,
    group: 'clinical_medicine',
  },
  {
    name: 'Public Health, Healthcare Organization and Health Economics',
    officialName: 'Общественное здоровье и здравоохранение, экономика здравоохранения',
    block: 'Б1.О',
    rpdId: 205848,
    group: 'clinical_medicine',
  },
  {
    name: 'Ophthalmology',
    officialName: 'Офтальмология',
    block: 'Б1.О',
    rpdId: 205855,
    group: 'clinical_medicine',
  },
  {
    name: 'Otorhinolaryngology',
    officialName: 'Оториноларингология',
    block: 'Б1.О',
    rpdId: 205854,
    group: 'clinical_medicine',
  },
  {
    name: 'Infectious Diseases',
    officialName: 'Инфекционные болезни',
    block: 'Б1.О',
    rpdId: 239697,
    group: 'clinical_medicine',
  },
  {
    name: 'Phthisiology (Tuberculosis Medicine)',
    officialName: 'Фтизиатрия',
    block: 'Б1.О',
    rpdId: 205862,
    group: 'clinical_medicine',
  },
  {
    name: 'Clinical Laboratory Diagnostics',
    officialName: 'Клиническая лабораторная диагностика',
    block: 'Б1.О',
    rpdId: 205863,
    group: 'clinical_medicine',
  },
  {
    name: 'Hospital Therapy',
    officialName: 'Госпитальная терапия',
    block: 'Б1.О',
    rpdId: 205871,
    group: 'clinical_medicine',
  },
  {
    name: 'Obstetrics and Gynecology',
    officialName: 'Акушерство и гинекология',
    block: 'Б1.О',
    rpdId: 205873,
    group: 'clinical_medicine',
  },
  {
    name: 'Traumatology and Orthopedics',
    officialName: 'Травматология, ортопедия',
    block: 'Б1.О',
    rpdId: 205870,
    group: 'clinical_medicine',
  },
  {
    name: 'Hospital Surgery',
    officialName: 'Госпитальная хирургия',
    block: 'Б1.О',
    rpdId: 205872,
    group: 'clinical_medicine',
  },
  {
    name: 'Sports Medicine, Therapeutic Exercise and Medical Control',
    officialName: 'Спортивная медицина, лечебная физкультура и врачебный контроль',
    block: 'Б1.О',
    rpdId: 205878,
    group: 'clinical_medicine',
  },
  {
    name: 'Outpatient Therapy',
    officialName: 'Поликлиническая терапия',
    block: 'Б1.О',
    rpdId: 205874,
    group: 'clinical_medicine',
  },
  {
    name: 'Oncology and Radiation Therapy',
    officialName: 'Онкология, лучевая терапия',
    block: 'Б1.О',
    rpdId: 205869,
    group: 'clinical_medicine',
  },
  {
    name: 'Clinical Pharmacology',
    officialName: 'Клиническая фармакология',
    block: 'Б1.О',
    rpdId: 205860,
    group: 'clinical_medicine',
  },
  {
    name: 'Anesthesiology, Resuscitation and Intensive Care',
    officialName: 'Анестезиология, реанимация и интенсивная терапия',
    block: 'Б1.О',
    rpdId: 205865,
    group: 'clinical_medicine',
  },
  {
    name: 'Functional Diagnostics',
    officialName: 'Функциональная диагностика',
    block: 'Б1.О',
    rpdId: 205894,
    group: 'clinical_medicine',
  },
  {
    name: 'Digital Technologies in Medicine',
    officialName: 'Цифровые технологии в медицине',
    block: 'Б1.О',
    rpdId: 205896,
    group: 'medical_foundation',
  },
  {
    name: 'Epidemiology',
    officialName: 'Эпидемиология',
    block: 'Б1.О',
    group: 'clinical_medicine',
  },
  {
    name: 'Philosophy',
    officialName: 'Философия',
    block: 'Б1.О.01',
    rpdId: 205823,
    group: 'university_core',
  },
  {
    name: 'History of Russia',
    officialName: 'История России',
    block: 'Б1.О.01',
    rpdId: 205824,
    group: 'university_core',
  },
  {
    name: 'Foreign Language',
    officialName: 'Иностранный язык',
    block: 'Б1.О.01',
    rpdId: 205826,
    group: 'university_core',
  },
  {
    name: 'Life Safety',
    officialName: 'Безопасность жизнедеятельности',
    block: 'Б1.О.01',
    rpdId: 205831,
    group: 'university_core',
  },
  {
    name: 'Physical Culture and Sport',
    officialName: 'Физическая культура и спорт',
    block: 'Б1.О.01.05',
    rpdId: 205833,
    group: 'university_core',
  },
  {
    name: 'Legal Studies',
    officialName: 'Правоведение',
    block: 'Б1.О.02',
    rpdId: 205835,
    group: 'university_core',
  },
  {
    name: 'Russian Language and Business Communication',
    officialName: 'Русский язык и деловые коммуникации',
    block: 'Б1.О.02',
    rpdId: 205892,
    group: 'university_core',
  },
  {
    name: 'Economics',
    officialName: 'Экономика',
    block: 'Б1.О.02',
    rpdId: 205893,
    group: 'university_core',
  },
  {
    name: 'Project Activities',
    officialName: 'Основы проектной деятельности',
    block: 'Б1.О.02',
    rpdId: 205891,
    group: 'university_core',
  },
  {
    name: 'History and Culture of Chuvashia',
    officialName: 'История и культура Чувашии',
    block: 'Б1.О.02',
    rpdId: 205886,
    group: 'university_core',
  },
  {
    name: 'Career Development Skills',
    officialName: 'Гибкие навыки развития карьеры',
    block: 'Б1.О.02',
    rpdId: 205898,
    group: 'university_core',
  },
  {
    name: 'Foundations of Russian Statehood',
    officialName: 'Основы российской государственности',
    block: 'Б1.О.02',
    rpdId: 205900,
    group: 'university_core',
  },
  {
    name: 'Basic Military Training',
    officialName: 'Основы военной подготовки',
    block: 'Б1.О.02',
    rpdId: 205899,
    group: 'university_core',
  },
  {
    name: 'Introductory Educational Practice',
    officialName: 'Учебная практика (ознакомительная практика)',
    block: 'Б2.В',
    group: 'clinical_practice',
  },
  {
    name: 'Polyclinic Practice',
    officialName: 'Производственная практика (поликлиническая практика)',
    block: 'Б2.В',
    rpdId: 205887,
    group: 'clinical_practice',
  },
  {
    name: 'General Practice Placement',
    officialName: 'Производственная практика (практика общеврачебного профиля)',
    block: 'Б2.В',
    group: 'clinical_practice',
  },
  {
    name: 'Research Practice: Introductory Research Skills',
    officialName:
      'Учебная практика (научно-исследовательская работа (получение первичных навыков научно-исследовательской работы))',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Junior Medical Personnel Practice',
    officialName:
      'Производственная практика (практика по получению профессиональных умений и опыта профессиональной деятельности на должностях младшего медицинского медицинского персонала)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Ward Nurse Assistant Practice',
    officialName:
      'Производственная практика (практика по получению профессиональных умений и опыта профессиональной деятельности, помощник палатной медицинской сестры)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Mid-Level Medical Personnel Practice',
    officialName:
      'Производственная практика (практика по получению профессиональных умений и опыта профессиональной деятельности на должностях среднего медицинского персонала)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Obstetrics and Gynecology Practice',
    officialName:
      'Производственная практика (практика акушерско-гинекологического профиля)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Therapeutic Practice',
    officialName: 'Производственная практика (практика терапевтического профиля)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Surgical Practice',
    officialName: 'Производственная практика (практика хирургического профиля)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Clinical Practice: Outpatient Physician Assistant',
    officialName:
      'Производственная практика (клиническая практика, помощник врача амбулаторно-поликлинического учреждения)',
    block: 'Б2.О',
    rpdId: 205880,
    group: 'clinical_practice',
  },
  {
    name: 'Research Work Placement',
    officialName: 'Производственная практика (научно-исследовательская работа)',
    block: 'Б2.О',
    group: 'clinical_practice',
  },
  {
    name: 'Chuvash Language in Intercultural Communication',
    officialName: 'Чувашский язык в межкультурной коммуникации',
    block: 'ФТД',
    rpdId: 205881,
    group: 'elective',
  },
  {
    name: 'Service-Learning Public Project',
    officialName: 'Общественный проект "Обучение служением"',
    block: 'ФТД',
    rpdId: 205901,
    group: 'elective',
  },
  {
    name: 'General Physical Training',
    officialName: 'Общая физическая подготовка',
    block: 'Б1.О.01.05.ДЭ.01',
    rpdId: 205883,
    group: 'elective',
  },
  {
    name: 'Game Sports',
    officialName: 'Игровые виды спорта',
    block: 'Б1.О.01.05.ДЭ.01',
    rpdId: 205884,
    group: 'elective',
  },
  {
    name: 'Adaptive Physical Culture',
    officialName: 'Адаптивная физическая культура',
    block: 'Б1.О.01.05.ДЭ.01',
    rpdId: 205885,
    group: 'elective',
  },
  {
    name: 'Sports Tourism',
    officialName: 'Спортивный туризм',
    block: 'Б1.О.01.05.ДЭ.01',
    rpdId: 205897,
    group: 'elective',
  },
] as const

export const chuvsu2025SubjectAliases: Readonly<Record<string, readonly string[]>> = {
  Anatomy: ['human anatomy'],
  'Histology, Embryology and Cytology': ['histology and embryology'],
  'Medical Biology': ['medical biology and genetics'],
  'Medical Physics': ['medical biophysics'],
  'Normal Physiology': ['human physiology', 'physiology'],
  'Latin Language': ['latin and medical terminology'],
  'General Patient Care': ['nursing and fundamentals of patient care'],
}

export function canonicalChuvsuSubjectName(name: string) {
  const normalized = name.trim().toLocaleLowerCase()
  for (const [canonical, aliases] of Object.entries(chuvsu2025SubjectAliases)) {
    if (aliases.some((alias) => alias.toLocaleLowerCase() === normalized))
      return canonical
  }
  return name.trim()
}

export function chuvsuRpdUrl(subject: Pick<OfficialSubject, 'rpdId'>) {
  return subject.rpdId
    ? `https://up.chuvsu.ru/RPD/RPDPrinter.aspx?id=${subject.rpdId}`
    : null
}

export function getProgrammeNoteSubjectNames(existingNames: readonly string[] = []) {
  return Array.from(
    new Set(
      [
        ...chuvsu2025Subjects.map((subject) => subject.name),
        ...existingNames,
        'Medical Russian and Patient Communication',
      ].map(canonicalChuvsuSubjectName),
    ),
  ).sort((a, b) => a.localeCompare(b))
}
