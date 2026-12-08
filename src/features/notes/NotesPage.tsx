import {
  FileDown,
  FilePlus2,
  Folder,
  FolderPlus,
  NotebookPen,
  Paperclip,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataState } from '../../components/ui/DataState'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Textarea } from '../../components/ui/Textarea'
import {
  createNoteFolder,
  createPrivateNote,
  deletePrivateNote,
  deleteWorkspaceFile,
  loadNotesWorkspace,
  openWorkspaceFile,
  updatePrivateNote,
  uploadWorkspaceFile,
} from '../../lib/data/notesProjects'
import { studyErrorMessage } from '../../lib/errors'
import { exportWorkspaceZip } from '../../lib/data/workspaceBackup'
import {
  chuvsu2025PlanSource,
  chuvsu2025Subjects,
  chuvsuRpdUrl,
} from '../../lib/data/chuvsuOfficialPlan2025'
import type { NoteFolder, PrivateNote, WorkspaceFile } from '../../types/database'
import { EpubReader } from './components/EpubReader'
import { HandwritingPad } from './components/HandwritingPad'

const INK_MARKER = '<!--MEDORA_INK:'
function splitNoteBody(value: string) {
  const at = value.lastIndexOf(INK_MARKER)
  if (at < 0 || !value.endsWith('-->')) return { text: value, ink: '' }
  return { text: value.slice(0, at), ink: value.slice(at + INK_MARKER.length, -3) }
}
function combineNoteBody(text: string, ink: string) {
  return ink ? text + INK_MARKER + ink + '-->' : text
}

const PdfReader = lazy(() =>
  import('./components/PdfReader').then((module) => ({
    default: module.PdfReader,
  })),
)

function flattenFolders(folders: NoteFolder[]) {
  const result: Array<{ folder: NoteFolder; depth: number }> = []
  const visited = new Set<string>()
  const visit = (parentId: string | null, depth: number) => {
    for (const folder of folders
      .filter((item) => item.parent_id === parentId)
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))) {
      if (visited.has(folder.id)) continue
      visited.add(folder.id)
      result.push({ folder, depth })
      visit(folder.id, depth + 1)
    }
  }
  visit(null, 0)
  return result
}

function readableSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function NotesPage() {
  const [folders, setFolders] = useState<NoteFolder[]>([])
  const [notes, setNotes] = useState<PrivateNote[]>([])
  const [files, setFiles] = useState<WorkspaceFile[]>([])
  const [selectedFolderId, setSelectedFolderId] = useState('')
  const [selectedNoteId, setSelectedNoteId] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [ink, setInk] = useState('')
  const [search, setSearch] = useState('')
  const [workspaceTab, setWorkspaceTab] = useState<'all' | 'folders' | 'content'>('all')
  const [backupBusy, setBackupBusy] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [folderFormOpen, setFolderFormOpen] = useState(false)
  const [noteFormOpen, setNoteFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pdfReader, setPdfReader] = useState<{ fileName: string; url: string } | null>(
    null,
  )
  const [epubReader, setEpubReader] = useState<{
    fileName: string
    url: string
  } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const initialSubject = useRef(
    new URLSearchParams(window.location.search)
      .get('subject')
      ?.trim()
      .toLocaleLowerCase() ?? '',
  )

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await loadNotesWorkspace()
      setFolders(result.folders)
      setNotes(result.notes)
      setFiles(result.files)
      const subjectsRoot = result.folders.find(
        (folder) => folder.name === 'My Subjects',
      )
      const requestedSubject = initialSubject.current
      initialSubject.current = ''
      const requestedSubjectFolder = requestedSubject
        ? result.folders.find(
            (folder) =>
              folder.parent_id === subjectsRoot?.id &&
              folder.name.trim().toLocaleLowerCase() === requestedSubject,
          )
        : undefined
      const firstSubjectFolder = result.folders
        .filter((folder) => folder.parent_id === subjectsRoot?.id)
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))[0]
      const generalFolder = result.folders.find(
        (folder) => folder.parent_id === null && folder.name === 'General Notes',
      )
      const hasGeneralContent =
        result.notes.some((note) => note.folder_id === generalFolder?.id) ||
        result.files.some((file) => file.note_folder_id === generalFolder?.id)
      setSelectedFolderId(
        (current) =>
          requestedSubjectFolder?.id ??
          (current && result.folders.some((folder) => folder.id === current)
            ? current
            : ((hasGeneralContent
                ? generalFolder?.id
                : (firstSubjectFolder?.id ?? generalFolder?.id)) ??
              subjectsRoot?.id ??
              result.folders[0]?.id ??
              '')),
      )
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Your notes library could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void reload())
  }, [reload])

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId)
  const subjectsRoot = folders.find(
    (folder) => folder.parent_id === null && folder.name === 'My Subjects',
  )
  let selectedSubjectFolder = selectedFolder
  while (selectedSubjectFolder?.parent_id) {
    const parent = folders.find(
      (folder) => folder.id === selectedSubjectFolder?.parent_id,
    )
    if (!parent || parent.id === subjectsRoot?.id) break
    selectedSubjectFolder = parent
  }
  const selectedProgrammeSubject = chuvsu2025Subjects.find(
    (subject) => subject.name === selectedSubjectFolder?.name,
  )
  const selectedProgrammeSourceUrl = selectedProgrammeSubject
    ? (chuvsuRpdUrl(selectedProgrammeSubject) ?? chuvsu2025PlanSource.url)
    : null
  const folderRows = useMemo(() => flattenFolders(folders), [folders])
  const visibleNotes = notes.filter((note) => {
    const matchesFolder = !search.trim() || note.folder_id === selectedFolderId
    const folderName =
      folders.find((folder) => folder.id === note.folder_id)?.name ?? ''
    const matchesSearch =
      !search.trim() ||
      `${note.title} ${note.body} ${folderName}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    return matchesFolder && matchesSearch
  })
  const visibleFiles = files.filter((file) =>
    search.trim()
      ? file.file_name.toLowerCase().includes(search.trim().toLowerCase())
      : file.note_folder_id === selectedFolderId,
  )

  async function backupNotes() {
    setBackupBusy(true)
    setError('')
    try {
      const failures = await exportWorkspaceZip(
        'medora-notes-backup.zip',
        { type: 'notes', folders, notes },
        files,
      )
      setNotice(
        failures.length
          ? `Backup ready, but ${failures.length} attachment(s) failed; see manifest.txt in the ZIP.`
          : 'Notes backup created with all attachments.',
      )
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Notes backup could not be created.'))
    } finally {
      setBackupBusy(false)
    }
  }

  function startNewNote() {
    setSelectedNoteId('')
    setTitle('')
    setBody('')
    setInk('')
    setNoteFormOpen(true)
    setNotice('')
  }

  function selectNote(note: PrivateNote) {
    setSelectedNoteId(note.id)
    setTitle(note.title)
    const parsed = splitNoteBody(note.body)
    setBody(parsed.text)
    setInk(parsed.ink)
    setNoteFormOpen(true)
    setNotice('')
  }

  async function saveNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedFolderId) return
    setPending(true)
    setError('')
    setNotice('')
    try {
      const input = { title, body: combineNoteBody(body, ink), folderId: selectedFolderId }
      if (selectedNoteId) await updatePrivateNote(selectedNoteId, input)
      else {
        const saved = await createPrivateNote(input)
        setSelectedNoteId(saved.id)
      }
      await reload()
      setNotice('Note saved.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Note could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function removeNote() {
    if (!selectedNoteId) return
    setPending(true)
    setError('')
    try {
      await deletePrivateNote(selectedNoteId)
      setSelectedNoteId('')
      setTitle('')
      setBody('')
      setNoteFormOpen(false)
      await reload()
      setNotice('Note deleted.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Note could not be deleted.'))
    } finally {
      setPending(false)
    }
  }

  async function addFolder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const folder = await createNoteFolder(newFolderName, selectedFolderId || null)
      setNewFolderName('')
      setFolderFormOpen(false)
      await reload()
      setSelectedFolderId(folder.id)
      setNotice('Folder created.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Folder could not be created.'))
    } finally {
      setPending(false)
    }
  }

  async function uploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    if (!selected.length || !selectedFolderId) return
    setPending(true)
    setError('')
    setNotice('')
    setUploadProgress(0)
    let uploaded = 0
    try {
      for (const [index, file] of selected.entries()) {
        setNotice(`Uploading ${index + 1} of ${selected.length}: ${file.name}`)
        await uploadWorkspaceFile(
          file,
          { noteFolderId: selectedFolderId },
          setUploadProgress,
        )
        uploaded += 1
      }
      await reload()
      setNotice(`${uploaded} file${uploaded === 1 ? '' : 's'} uploaded.`)
    } catch (cause) {
      setError(studyErrorMessage(cause, 'File upload failed.'))
      if (uploaded > 0)
        setNotice(
          `${uploaded} file${uploaded === 1 ? '' : 's'} uploaded before the next file failed.`,
        )
      await reload()
    } finally {
      setPending(false)
      setUploadProgress(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function openFile(file: WorkspaceFile) {
    setError('')
    if (file.mime_type === 'application/epub+zip' || /\.epub$/i.test(file.file_name)) {
      try {
        const url = await openWorkspaceFile(file)
        setEpubReader({ fileName: file.file_name, url })
      } catch (cause) {
        setError(studyErrorMessage(cause, 'Ebook could not be opened.'))
      }
      return
    }
    if (file.mime_type === 'application/pdf' || /\.pdf$/i.test(file.file_name)) {
      try {
        const url = await openWorkspaceFile(file)
        setPdfReader({ fileName: file.file_name, url })
      } catch (cause) {
        setError(studyErrorMessage(cause, 'PDF could not be opened.'))
      }
      return
    }
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      setError('Allow pop-ups for MEDORA to open your private file.')
      return
    }
    tab.opener = null
    try {
      const url = await openWorkspaceFile(file)
      tab.location.replace(url)
    } catch (cause) {
      tab.close()
      setError(studyErrorMessage(cause, 'File could not be opened.'))
    }
  }

  async function removeFile(file: WorkspaceFile) {
    setPending(true)
    setError('')
    try {
      await deleteWorkspaceFile(file.id)
      await reload()
      setNotice('File removed.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'File could not be removed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <DataState error={error} loading={loading} onRetry={() => void reload()}>
      <PageHeading
        description="Your private academic library. MEDORA prepares a separate folder path for every subject in the ChuvSU General Medicine programme, with lecture, practical, revision and official-course sections."
        eyebrow="Your academic library"
        title="Notes & files."
      />
      {notice ? (
        <p
          aria-live="polite"
          className="mb-5 rounded-xl border border-muted-teal/20 bg-soft-teal px-4 py-3 text-sm text-clinical-navy"
        >
          {notice}
        </p>
      ) : null}
      {uploadProgress !== null ? (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-border bg-white p-3">
          <div
            aria-label="File upload progress"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={uploadProgress}
            className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
          >
            <div
              className="h-full rounded-full bg-muted-teal transition-[width]"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <span className="w-12 text-right text-xs font-semibold tabular-nums text-clinical-navy">
            {uploadProgress}%
          </span>
        </div>
      ) : null}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Input
            label="Search all notes and folders"
            placeholder="Search your entire Notes workspace"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Button
          disabled={loading || backupBusy}
          onClick={() => void backupNotes()}
          variant="secondary"
        >
          <FileDown className="size-4" />
          {backupBusy ? 'Preparing backup…' : 'Backup Notes'}
        </Button>
      </div>
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Notes workspace sections"
      >
        <Button
          role="tab"
          aria-selected={workspaceTab === 'all'}
          variant={workspaceTab === 'all' ? 'primary' : 'secondary'}
          onClick={() => setWorkspaceTab('all')}
        >
          All
        </Button>
        <Button
          role="tab"
          aria-selected={workspaceTab === 'content'}
          variant={workspaceTab === 'content' ? 'primary' : 'secondary'}
          onClick={() => setWorkspaceTab('content')}
        >
          Notes & files
        </Button>
        <Button
          role="tab"
          aria-selected={workspaceTab === 'folders'}
          variant={workspaceTab === 'folders' ? 'primary' : 'secondary'}
          onClick={() => setWorkspaceTab('folders')}
        >
          Folders
        </Button>
      </div>
      <div className="grid min-w-0 gap-4 sm:gap-5">
        <div hidden={workspaceTab !== 'all' && workspaceTab !== 'folders'}>
          <Card>
            <CardHeader className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-clinical-navy">Folders</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Organised by subject and purpose
                </p>
              </div>
              <Button
                aria-label="Create a folder"
                onClick={() => setFolderFormOpen((open) => !open)}

                variant="secondary"
              >
                <FolderPlus className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="max-h-[min(42vh,24rem)] space-y-2 overflow-y-auto overscroll-contain xl:max-h-[38rem]">
              {folderFormOpen ? (
                <form
                  className="space-y-2 rounded-xl bg-warm-ivory p-3"
                  onSubmit={addFolder}
                >
                  <Input
                    autoFocus
                    label="Folder name"
                    value={newFolderName}
                    onChange={(event) => setNewFolderName(event.target.value)}
                    required
                  />
                  <p className="text-xs text-ink-muted">
                    New folder inside {selectedFolder?.name ?? 'the root'}.
                  </p>
                  <div className="flex gap-2">
                    <Button disabled={pending} type="submit">
                      Create
                    </Button>
                    <Button
                      onClick={() => setFolderFormOpen(false)}

                      type="button"
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : null}
              {folderRows.map(({ folder, depth }) => (
                <button
                  aria-current={selectedFolderId === folder.id ? 'page' : undefined}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-muted-teal ${selectedFolderId === folder.id ? 'bg-soft-teal font-semibold text-clinical-navy' : 'text-ink-muted hover:bg-warm-ivory'}`}
                  key={folder.id}
                  onClick={() => {
                    setSelectedFolderId(folder.id)
                    setSelectedNoteId('')
                    setTitle('')
                    setBody('')
                    setNoteFormOpen(false)
                  }}
                  style={{ paddingLeft: `${12 + depth * 16}px` }}
                  type="button"
                >
                  <Folder aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  <span className="text-xs">
                    {notes.filter((note) => note.folder_id === folder.id).length +
                      files.filter((file) => file.note_folder_id === folder.id).length}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <div
          className="space-y-5"
          hidden={workspaceTab !== 'all' && workspaceTab !== 'content'}
        >
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                  Selected folder
                </p>
                <h2 className="mt-1 break-words text-lg font-semibold text-clinical-navy">
                  {selectedFolder?.name ?? 'Choose a folder'}
                </h2>
                {selectedProgrammeSubject ? (
                  <a
                    className="mt-2 inline-flex text-xs font-semibold text-muted-teal underline-offset-4 hover:underline"
                    href={selectedProgrammeSourceUrl ?? chuvsu2025PlanSource.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {selectedProgrammeSubject.rpdId
                      ? 'Open official course RPD'
                      : 'Open official programme entry'}
                  </a>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={!selectedFolderId || pending} onClick={startNewNote}>
                  <Plus className="size-4" /> New note
                </Button>
                <Button
                  disabled={!selectedFolderId || pending}
                  onClick={() => fileInput.current?.click()}

                  variant="secondary"
                >
                  <Upload className="size-4" /> Upload files
                </Button>
                <input
                  accept=".pdf,.epub,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.csv,.rtf,.zip,.jpg,.jpeg,.png,.webp,.mp3"
                  className="sr-only"
                  multiple
                  onChange={(event) => void uploadFiles(event)}
                  ref={fileInput}
                  type="file"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Search all notes"
                placeholder="Search title or content"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {noteFormOpen ? (
                <form
                  className="space-y-3 rounded-2xl border border-muted-teal/20 bg-white p-4"
                  onSubmit={saveNote}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-clinical-navy">
                      {selectedNoteId ? 'Edit note' : 'New note'}
                    </h3>
                    {selectedNoteId ? (
                      <Button
                        disabled={pending}
                        onClick={() => void removeNote()}

                        type="button"
                        variant="ghost"
                      >
                        <Trash2 className="size-4" /> Delete
                      </Button>
                    ) : null}
                  </div>
                  <Input
                    label="Note title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                  />
                  <Textarea
                    className="min-h-64"
                    label="Your notes"
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    placeholder="Write your lecture notes, key concepts, diagrams to revisit, or exam summaries…"
                    rows={12}
                  />
                  <HandwritingPad value={ink} onChange={setInk} />
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={pending} type="submit">
                      <Save className="size-4" /> {pending ? 'Saving…' : 'Save note'}
                    </Button>
                    <Button
                      disabled={pending}
                      onClick={() => setNoteFormOpen(false)}
                      type="button"
                      variant="ghost"
                    >
                      Close
                    </Button>
                  </div>
                </form>
              ) : null}
              {!noteFormOpen && visibleNotes.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {visibleNotes.map((note) => (
                    <button
                      className="rounded-xl border border-border p-4 text-left transition-colors hover:border-muted-teal hover:bg-warm-ivory focus-visible:outline-2 focus-visible:outline-muted-teal"
                      key={note.id}
                      onClick={() => selectNote(note)}
                      type="button"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-clinical-navy">
                        <NotebookPen className="size-4 text-muted-teal" />
                        {note.title}
                      </span>
                      <span className="mt-2 line-clamp-3 block whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                        {note.body || 'No text yet.'}
                      </span>
                      <span className="mt-3 block text-[0.7rem] text-ink-muted">
                        Updated {new Date(note.updated_at).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
              {!noteFormOpen && !visibleNotes.length ? (
                <EmptyState
                  action={
                    <Button onClick={startNewNote}>
                      <Plus className="size-4" /> Create a note
                    </Button>
                  }
                  description="Write notes for lectures, practicals, revision and your own explanations. Your notes stay private to your account."
                  icon={NotebookPen}
                  title="No notes in this folder yet"
                />
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex items-center gap-3">
              <Paperclip className="size-5 text-muted-teal" />
              <div>
                <h2 className="font-semibold text-clinical-navy">
                  Files in this folder
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Private uploads · up to 50 MB per file
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {visibleFiles.length ? (
                visibleFiles.map((file) => (
                  <div
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3"
                    key={file.id}
                  >
                    <FilePlus2 className="size-5 shrink-0 text-muted-teal" />
                    <div className="min-w-0 flex-1">
                      <p className="break-all text-sm font-medium text-clinical-navy">
                        {file.file_name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {readableSize(file.byte_size)} · {file.mime_type}
                      </p>
                    </div>
                    <Button
                      onClick={() => void openFile(file)}

                      variant="secondary"
                    >
                      <FileDown className="size-4" /> Open
                    </Button>
                    <Button
                      disabled={pending}
                      onClick={() => void removeFile(file)}

                      variant="ghost"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink-muted">
                  No uploaded files in this folder yet. PDFs and EPUB ebooks open in
                  MEDORA. Other private files remain available as downloads.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {epubReader ? (
        <EpubReader
          fileName={epubReader.fileName}
          onClose={() => setEpubReader(null)}
          url={epubReader.url}
        />
      ) : null}
      {pdfReader ? (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 grid place-items-center bg-clinical-navy/90 text-sm text-white">
              Opening PDF reader…
            </div>
          }
        >
          <PdfReader
            fileName={pdfReader.fileName}
            onClose={() => setPdfReader(null)}
            url={pdfReader.url}
          />
        </Suspense>
      ) : null}
    </DataState>
  )
}

