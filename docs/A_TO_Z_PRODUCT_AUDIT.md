# MEDORA A-to-Z product audit and expansion plan

- **Audit date:** 1 December 2026
- **Repository:** `DevAyushTech/medora`
- **Product:** Private, English-first General Medicine / MBBS learning workspace
- **Student context:** First-year General Medicine at Chuvash State University Medical Institute; English-medium
- **Architecture to preserve:** React + Vite, Supabase Auth/Postgres/Storage, `medora-tutor` Edge Function, Cloudflare Pages
- **Non-negotiable:** Upgrade in place. Preserve users, auth, saved work, migrations, existing routes and existing features. Do not reset or recreate the production/staging project.

## 1. Current verified product inventory

| Area                                                             | Current implementation                                                                                                                               | Audit result                                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Authentication                                                   | Supabase Auth, private routes, password recovery                                                                                                     | Implemented                                                                           |
| Dashboard                                                        | Medical HQ and study progress                                                                                                                        | Implemented                                                                           |
| University curriculum                                            | 90 ChuvSU programme entries and official RPD links where published                                                                                   | Catalogue implemented; not a complete six-year teaching library                       |
| Year 1 foundation                                                | 10 subjects and 131 topic nodes                                                                                                                      | Starter map implemented                                                               |
| Study material seeding                                           | Official programme reference notes and first-year starter guides                                                                                     | Implemented; not complete authored lecture notes                                      |
| Notes and folders                                                | Nested folders, writing/editing, private uploads                                                                                                     | Implemented                                                                           |
| Project workspace                                                | Projects, project-specific folder trees, project documents and attachments                                                                           | Implemented                                                                           |
| Study plan                                                       | Preloaded weekday study sequence and task management                                                                                                 | Implemented                                                                           |
| Revision                                                         | Flashcards and spaced review                                                                                                                         | Implemented                                                                           |
| Assessment                                                       | Quizzes, explanations, attempts and results                                                                                                          | Implemented                                                                           |
| AI Tutor                                                         | English-first explanations, structured practice generation, Groq/OpenRouter fallback, quota accounting and educational safety boundary               | Implemented                                                                           |
| Unified search                                                   | My MEDORA private workspace search, PubMed research, NCBI Bookshelf book/chapter search, plus in-browser full-text search within opened private PDFs | Implemented locally; validate against hosted account                                  |
| Medical library                                                  | Curated ChuvSU, OpenStax, NCBI Bookshelf, PubMed, WHO, Histology Guide and NUS Pathweb resources; publisher content embedded where allowed           | Implemented as curated/embedded sources; not a complete local ebook archive           |
| 3D anatomy                                                       | Native adult male atlas: 2,827 structures across 7 layers; embedded adult female Human Atlas reference; muscle OIA search handoff to Bookshelf       | Male native viewer and female embedded atlas implemented; paediatric 3D model blocked |
| Histology / pathology / physiology / microbiology visual library | Embedded Histology Guide and NUS Pathweb; OpenStax A&P and Microbiology visual chapters                                                              | Implemented using external teaching sources; network/institution access may vary      |
| Clinical skills / OSCE                                           | Nine structured practice stations with checklists, safety reminders and references                                                                   | Implemented as non-official practice drafts; educator review required                 |
| Medical calculators / reference tools                            | BMI (adult), Mosteller BSA, MAP, pulse pressure and albumin-corrected anion gap with units/formulas/validation                                       | Implemented for education; not a clinical decision tool                               |
| Offline-first / installable PWA                                  | Installable manifest, service worker, app-shell caching and on-demand caching of public anatomy assets; private API/data never cached                | Partial offline support; authenticated study data requires network                    |
| Six-year authored content                                        | Six navigable supplementary year pathways with modules and official ChuvSU source links; official subject catalogue remains separate                 | Roadmap implemented; complete year/semester-aligned lecture library not verified      |

### Important content distinction

The official programme index is not equivalent to a verified cohort timetable or a complete set of course lectures. The 10-subject, 131-topic starter map is a foundation path, not a claim that all topics are assessed in the current semester. The student's actual RPD, cohort timetable and instructor instructions remain authoritative.

## 2. Beginner-friendly product experience

Every learning topic should use the same simple structure:

1. **Start from zero** — plain-language introduction and prerequisite concepts.
2. **Understand the terms** — key vocabulary, abbreviations and English/Latin names.
3. **Learn step by step** — structured explanation with headings and short sections.
4. **See it** — labelled diagrams, histology images, animations or a 3D model where relevant.
5. **Why it matters** — safe academic/clinical correlation, clearly separated from patient-care advice.
6. **Remember it** — summary, key points and memory aids.
7. **Test yourself** — flashcards, MCQs, short answers and viva prompts with explanations.
8. **Track progress** — mark as not started, learning, revise or mastered.
9. **Check sources** — textbook/source title, author, edition/date, URL and licence/access status.

The interface should explain unfamiliar controls in ordinary language, show a clear next step, preserve progress automatically where safe, and avoid empty pages that ask the student to build the course manually.

## 3. Unified search specification

The Search area has three explicit modes, and private PDF full-text search is available inside the document reader:

- **My MEDORA:** signed-in user's subjects, topics, first-year study guides, notes, project descriptions, project documents and uploaded file names. Private content stays in the user's Supabase/RLS-protected workspace.
- **Medical research:** a deliberate user-initiated search against NCBI PubMed using the public E-utilities API. The search phrase is sent to NCBI; personal notes/files are not sent.
- **Books & chapters:** a separate search against NCBI Bookshelf. The UI discloses that the search phrase is sent to NCBI; personal notes/files are not sent. Reuse rights vary by title.

Next improvements:

- Add filters for subject, resource type, year, body system and open-access status.
- The private PDF reader uses PDF.js in the browser to search the opened document's embedded text and return page/snippet matches. Scanned PDFs without a text layer still require OCR; uploaded file contents are not globally indexed.
- Add OpenStax book search and official university material discovery.
- Add saved searches, bookmarks, recent topics and search history with user-controlled retention.
- Connect search results to "Explain simply", "Make notes", "Create flashcards", "Build a quiz" and "Add to study plan" actions.
- AI Tutor can search PubMed and attach a selected article abstract as source [S1]. The search phrase goes to NCBI; the abstract is sent to the configured tutor only when the student submits a prompt. It does not claim to have read the full article. A broader licensed-content RAG layer remains future work.
- Add query rate limits, caching, timeout handling and provider failure tests.

## 4. Medical library and content rights

The library should prefer:

- OpenStax open textbooks with clear licence metadata.
- NCBI Bookshelf titles, checking each title's individual access and reuse terms.
- PubMed / Europe PMC discovery for research papers and open-access full text.
- WHO topic pages and fact sheets for public-health reference.
- ChuvSU official plan and RPD documents for university-specific requirements.

Do not upload or redistribute paid textbooks, pirated PDFs, publisher scans, or material whose licence is unknown. A link to a free-to-read item does not automatically grant permission to copy it into MEDORA. Store source title, author, edition, publication date, access URL, licence, attribution and last-checked date.

## 5. 3D anatomy atlas specification

The native adult male MEDORA viewer is implemented with Three.js and a Z-Anatomy model subset: 2,827 selectable structures across seven layers, lazy-loaded GLB assets, structure search, selection/highlighting, isolate/show layers, rotate, pan, zoom and reset camera. The adult female Human Atlas reference is embedded as a separate external atlas, with its coverage limits disclosed. Muscle selections offer an in-app NCBI Bookshelf search for origin/insertion/action references. A paediatric full-body 3D model is still blocked because no suitable dataset with verified redistribution rights and complete coverage has been established. The native model assets are under 25 MiB per file and the required CC BY-SA 4.0 attribution is included in public/anatomy.

This is a first learning atlas, not a complete clinical anatomy platform. The following remain required:

### Required viewer controls

- Rotate, pan, zoom, reset camera and fullscreen.
- Select a named structure and highlight it.
- Isolate one structure; hide/show structures and layers.
- Toggle anatomical systems and depth layers.
- English and Latin labels; Russian glossary support where reliable.
- Search by common name, Latin name, region and system.
- Display origin, insertion, action, innervation, blood supply and relations only where the source dataset supports those fields.
- Adult male native and adult female embedded reference options are available. Female coverage differs and is incomplete; paediatric 3D coverage is not available yet. Do not imply full coverage if a dataset only models one sex.
- Include accessibility alternatives: searchable structure lists, text descriptions and keyboard controls.
- Provide a low-bandwidth mode and lazy-load model regions.

### Candidate open datasets and obligations

- Z-Anatomy models/data: CC BY-SA 4.0. Attribute the source and distribute adapted material under the required share-alike terms.
- BodyParts3D: verify the exact dataset release and its applicable licence before import; some distributions are CC BY 4.0 or CC BY-SA 2.1 Japan.
- Audit each third-party model, texture, image and definition independently. A project's source-code licence does not automatically cover all assets.
- Keep an attribution manifest next to every imported asset and in the viewer's Credits panel.

Do not use a non-commercial-only dataset in a project intended for commercial use unless its terms permit it. Do not claim anatomical completeness or clinical accuracy without an anatomist/medical educator review.

## 6. Full learning ecosystem target

| Module                     | Required capabilities                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Medical HQ                 | Today's tasks, progress, next revision, upcoming exams, recent learning and quick actions                              |
| Curriculum                 | Year/semester/subject/topic navigation; official vs supplemental content labels                                        |
| Medical library            | Open textbooks, official RPDs, reference books, embedded visual resources, bookmarks, private PDF reader and citations |
| Notes                      | Nested folders, rich editor, autosave, tags, links to topics, highlights, attachments and export                       |
| Projects                   | Separate project workspaces, templates, literature review, references, drafts, attachments and final submission        |
| Study plan                 | Exam-aware planner, realistic daily workload, spaced revision, rescheduling and completion tracking                    |
| 3D Anatomy                 | Full-body interactive atlas, systems/layers, structure search, labels and self-testing                                 |
| Histology                  | Embedded virtual slide viewer, tissue/organ atlas, labelled and unlabelled practice                                    |
| Physiology                 | Embedded OpenStax diagrams and chapter resources; original interactive graphs/simulations remain future work           |
| Biochemistry               | Pathways, reaction maps, enzyme and metabolism revision                                                                |
| Medical Biology / Genetics | Cell biology, molecular genetics, inheritance, embryology and parasitology                                             |
| Microbiology / Immunology  | Embedded OpenStax microbiology visual chapters; curated organism profiles and lab simulations remain future work       |
| Pathology                  | General/systemic pathology concepts, gross/histology images and case-based learning                                    |
| Pharmacology               | Educational drug-class reference, mechanisms, adverse-effect concepts and source dates; no personalised prescribing    |
| Clinical skills            | History-taking frameworks, examination sequences, nine OSCE practice stations, consent and safety                      |
| Diagnostics                | ECG, imaging, laboratory-method learning and interpretation exercises with context                                     |
| Medical terminology        | English/Latin/Russian glossary, pronunciation and word-building                                                        |
| Practice centre            | MCQs, flashcards, viva, short-answer, OSPE/OSCE and weak-topic revision                                                |
| AI Tutor                   | Beginner explanation, teach-back, Socratic prompts, summaries, source-grounded answers and language support            |
| Personalisation            | Year, university, language, available hours, exam dates, strengths and weak areas                                      |
| Offline                    | Installable app shell and cached public anatomy assets; private notes, PDFs and account data are not cached yet        |
| Settings / privacy         | Data export, account deletion process, privacy controls, accessibility and notification settings                       |

## 7. Delivery sequence

### Phase A — Safe foundation and discovery (current)

- Preserve the existing platform and hosted records.
- Re-run the full local validation suite.
- Add unified private-workspace search and curated medical library discovery.
- Keep external literature search opt-in and disclose query sharing.

### Phase B — Content platform

- Create a versioned content catalogue with subjects, systems, topics, learning objectives, references, licence and review metadata.
- Build a content ingestion and editorial review workflow.
- Expand first-year material in verified modules before claiming full programme coverage.
- Add reading progress, bookmarks, citations and a PDF/web reader for legally reusable material.

### Phase C — Anatomy and visual learning

- Select and legally verify model datasets.
- Build a native WebGL/Three.js viewer with model streaming and mobile performance budgets.
- Add histology slides and labelled/unlabelled practicals.
- Add interactive physiology and biochemistry visualisations.

### Phase D — Assessment and clinical learning

- Add OSPE/OSCE station packs, viva and case-based academic exercises.
- Build question provenance, difficulty, learning objective and review metadata.
- Add personal weak-topic analytics and revision recommendations.

### Phase E — AI and retrieval

- Add source-grounded retrieval over licensed course content and the student's own workspace.
- Show citations and distinguish verified source text from AI-generated explanation.
- Add safe fallbacks, per-feature quotas, abuse limits and explicit privacy boundaries.
- Never generate patient-specific diagnosis, treatment or medication instructions.

### Phase F — Production readiness

- Verify two-user data isolation, uploads, signed URL expiry and deletion against hosted Supabase.
- Verify Cloudflare Pages deployment commit and environment configuration without overwriting existing settings.
- Enable leaked-password protection in Supabase Auth.
- Verify tutor secrets, rate limits, provider fallback, backups, restore and monitoring.
- Run mobile, keyboard, screen-reader, performance and real-user smoke tests.

## 8. Current release verification gates

The latest pre-feature local baseline passed:

- TypeScript typecheck
- ESLint
- 96 unit tests across 20 files
- 4 PostgreSQL/RLS security suites
- Production build
- Prettier check
- npm audit with zero high-severity vulnerabilities
- git diff whitespace check

The baseline still has a non-blocking Vite main-chunk size warning. Hosted production certification is not established until real Auth/Storage/tutor flows and the exact Cloudflare deployment commit are verified.

## 9. Explicit non-goals

- Do not replace the existing Supabase project or authentication model.
- Do not reset, delete or overwrite existing student data.
- Do not bulk-copy copyrighted textbooks.
- Do not fabricate university semester schedules or exam requirements.
- Do not expose service-role keys in the browser.
- Do not treat AI-generated explanations or MCQs as official university material.
- Do not present educational reference tools as patient-care decision support.
