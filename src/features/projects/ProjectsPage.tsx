import {
  CalendarDays,
  FileDown,
  FilePlus2,
  Folder,
  FolderPlus,
  FolderKanban,
  NotebookPen,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataState } from '../../components/ui/DataState'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import {
  createProject,
  createProjectDocument,
  createProjectFolder,
  deleteProject,
  deleteProjectDocument,
  deleteWorkspaceFile,
  loadProjectsWorkspace,
  openWorkspaceFile,
  updateProject,
  updateProjectDocument,
  uploadWorkspaceFile,
} from '../../lib/data/notesProjects'
import { studyErrorMessage } from '../../lib/errors'
import { exportWorkspaceZip } from '../../lib/data/workspaceBackup'
import type {
  Project,
  ProjectDocument,
  ProjectFolder,
  WorkspaceFile,
} from '../../types/database'

function flattenProjectFolders(folders: ProjectFolder[]) {
  const result: Array<{ folder: ProjectFolder; depth: number }> = []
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

const blankProject = {
  title: '',
  description: '',
  status: 'in_progress' as Project['status'],
  dueDate: '',
}

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [folders, setFolders] = useState<ProjectFolder[]>([])
  const [documents, setDocuments] = useState<ProjectDocument[]>([])
  const [files, setFiles] = useState<WorkspaceFile[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedFolderId, setSelectedFolderId] = useState('')
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [projectForm, setProjectForm] = useState(blankProject)
  const [projectFormOpen, setProjectFormOpen] = useState(false)
  const [folderFormOpen, setFolderFormOpen] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [documentFormOpen, setDocumentFormOpen] = useState(false)
  const [documentTitle, setDocumentTitle] = useState('')
  const [documentBody, setDocumentBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [search, setSearch] = useState('')
  const [workspaceTab, setWorkspaceTab] = useState<'all' | 'projects' | 'workspace'>(
    'all',
  )
  const [backupBusy, setBackupBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const selectedProjectIdRef = useRef(selectedProjectId)

  useEffect(() => {
    selectedProjectIdRef.current = selectedProjectId
  }, [selectedProjectId])

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await loadProjectsWorkspace()
      setProjects(result.projects)
      setFolders(result.folders)
      setDocuments(result.documents)
      setFiles(result.files)
      const currentProjectId = selectedProjectIdRef.current
      const nextProjectId = result.projects.some(
        (project) => project.id === currentProjectId,
      )
        ? currentProjectId
        : (result.projects[0]?.id ?? '')
      setSelectedProjectId(nextProjectId)
      if (currentProjectId !== nextProjectId) {
        const nextProject = result.projects.find(
          (project) => project.id === nextProjectId,
        )
        setProjectForm(
          nextProject
            ? {
                title: nextProject.title,
                description: nextProject.description,
                status: nextProject.status,
                dueDate: nextProject.due_date ?? '',
              }
            : blankProject,
        )
      }
      setSelectedFolderId((current) =>
        result.folders.some(
          (folder) => folder.id === current && folder.project_id === nextProjectId,
        )
          ? current
          : (result.folders.find(
              (folder) =>
                folder.project_id === nextProjectId && folder.name === 'Project Brief',
            )?.id ?? ''),
      )
      return result
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Your projects could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void reload())
  }, [reload])

  const selectedProject = projects.find((project) => project.id === selectedProjectId)
  const projectFolders = folders.filter(
    (folder) => folder.project_id === selectedProjectId,
  )
  const folderRows = useMemo(
    () => flattenProjectFolders(projectFolders),
    [projectFolders],
  )
  const selectedFolder = projectFolders.find((folder) => folder.id === selectedFolderId)
  const normalizedSearch = search.trim().toLocaleLowerCase()
  const visibleDocuments = documents.filter((document) =>
    normalizedSearch
      ? `${document.title} ${document.body} ${projects.find((project) => project.id === document.project_id)?.title ?? ''} ${folders.find((folder) => folder.id === document.folder_id)?.name ?? ''}`
          .toLocaleLowerCase()
          .includes(normalizedSearch)
      : document.project_id === selectedProjectId &&
        document.folder_id === selectedFolderId,
  )
  const visibleFiles = files.filter((file) =>
    normalizedSearch
      ? file.file_name.toLocaleLowerCase().includes(normalizedSearch)
      : file.project_folder_id === selectedFolderId,
  )

  async function backupProjects() {
    setBackupBusy(true)
    setError('')
    try {
      const failures = await exportWorkspaceZip(
        'medora-projects-backup.zip',
        { type: 'projects', projects, folders, documents },
        files,
      )
      setNotice(
        failures.length
          ? `Backup ready, but ${failures.length} attachment(s) failed; see manifest.txt in the ZIP.`
          : 'Projects backup created with all attachments.',
      )
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Projects backup could not be created.'))
    } finally {
      setBackupBusy(false)
    }
  }

  function chooseProject(projectId: string) {
    setSelectedProjectId(projectId)
    const project = projects.find((item) => item.id === projectId)
    if (project) {
      setProjectForm({
        title: project.title,
        description: project.description,
        status: project.status,
        dueDate: project.due_date ?? '',
      })
    }
    setSelectedDocumentId('')
    setDocumentTitle('')
    setDocumentBody('')
    setDocumentFormOpen(false)
    setSelectedFolderId('')
  }

  async function saveProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const value = { ...projectForm, dueDate: projectForm.dueDate || null }
      const project = await createProject(value)
      const refreshed = await reload()
      setSelectedProjectId(project.id)
      setSelectedFolderId(
        refreshed?.folders.find(
          (folder) =>
            folder.project_id === project.id && folder.name === 'Project Brief',
        )?.id ?? '',
      )
      setProjectForm({
        title: project.title,
        description: project.description,
        status: project.status,
        dueDate: project.due_date ?? '',
      })
      setProjectFormOpen(false)
      setNotice('Project created with its own folder structure.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project could not be created.'))
    } finally {
      setPending(false)
    }
  }

  async function saveProjectDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedProject) return
    setPending(true)
    setError('')
    try {
      const updated = await updateProject(selectedProject.id, {
        title: projectForm.title,
        description: projectForm.description,
        status: projectForm.status,
        dueDate: projectForm.dueDate || null,
      })
      setProjectForm({
        title: updated.title,
        description: updated.description,
        status: updated.status,
        dueDate: updated.due_date ?? '',
      })
      await reload()
      setNotice('Project details updated.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project details could not be updated.'))
    } finally {
      setPending(false)
    }
  }

  async function removeProject() {
    if (!selectedProject) return
    if (
      !window.confirm(
        `Delete “${selectedProject.title}” and all of its project documents and uploaded files?`,
      )
    )
      return
    setPending(true)
    setError('')
    try {
      await deleteProject(selectedProject.id)
      setSelectedProjectId('')
      setSelectedFolderId('')
      setSelectedDocumentId('')
      await reload()
      setNotice('Project deleted.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project could not be deleted.'))
    } finally {
      setPending(false)
    }
  }

  async function addFolder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedProjectId) return
    setPending(true)
    setError('')
    try {
      const folder = await createProjectFolder(
        selectedProjectId,
        folderName,
        selectedFolderId || null,
      )
      setFolderName('')
      setFolderFormOpen(false)
      await reload()
      setSelectedFolderId(folder.id)
      setNotice('Project folder created.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Folder could not be created.'))
    } finally {
      setPending(false)
    }
  }

  function startNewDocument() {
    setSelectedDocumentId('')
    setDocumentTitle('')
    setDocumentBody('')
    setDocumentFormOpen(true)
  }

  function selectDocument(document: ProjectDocument) {
    setSelectedDocumentId(document.id)
    setDocumentTitle(document.title)
    setDocumentBody(document.body)
    setDocumentFormOpen(true)
  }

  async function saveDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedProjectId || !selectedFolderId) return
    setPending(true)
    setError('')
    try {
      const input = {
        projectId: selectedProjectId,
        folderId: selectedFolderId,
        title: documentTitle,
        body: documentBody,
      }
      if (selectedDocumentId) await updateProjectDocument(selectedDocumentId, input)
      else {
        const document = await createProjectDocument(input)
        setSelectedDocumentId(document.id)
      }
      await reload()
      setNotice('Project document saved.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project document could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function removeDocument() {
    if (!selectedDocumentId) return
    setPending(true)
    setError('')
    try {
      await deleteProjectDocument(selectedDocumentId)
      setSelectedDocumentId('')
      setDocumentTitle('')
      setDocumentBody('')
      setDocumentFormOpen(false)
      await reload()
      setNotice('Project document deleted.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project document could not be deleted.'))
    } finally {
      setPending(false)
    }
  }

  async function uploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    if (!selected.length || !selectedFolderId) return
    setPending(true)
    setError('')
    setUploadProgress(0)
    let uploaded = 0
    try {
      for (const [index, file] of selected.entries()) {
        setNotice(`Uploading ${index + 1} of ${selected.length}: ${file.name}`)
        await uploadWorkspaceFile(
          file,
          { projectFolderId: selectedFolderId },
          setUploadProgress,
        )
        uploaded += 1
      }
      await reload()
      setNotice(`${uploaded} project file${uploaded === 1 ? '' : 's'} uploaded.`)
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project file upload failed.'))
      if (uploaded > 0)
        setNotice(
          `${uploaded} project file${uploaded === 1 ? '' : 's'} uploaded before the next file failed.`,
        )
      await reload()
    } finally {
      setPending(false)
      setUploadProgress(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function openFile(file: WorkspaceFile) {
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      setError('Allow pop-ups for MEDORA to open your private project file.')
      return
    }
    tab.opener = null
    try {
      const url = await openWorkspaceFile(file)
      tab.location.replace(url)
    } catch (cause) {
      tab.close()
      setError(studyErrorMessage(cause, 'Project file could not be opened.'))
    }
  }

  async function removeFile(file: WorkspaceFile) {
    setPending(true)
    setError('')
    try {
      await deleteWorkspaceFile(file.id)
      await reload()
      setNotice('Project file removed.')
    } catch (cause) {
      setError(studyErrorMessage(cause, 'Project file could not be removed.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <DataState error={error} loading={loading} onRetry={() => void reload()}>
      <PageHeading
        description="Each project has its own workspace, folders, writing documents and private file attachments."
        eyebrow="Research & coursework"
        title="Projects."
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
            aria-label="Project file upload progress"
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
            label="Search all projects and writing"
            placeholder="Search across your Projects workspace"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Button
          disabled={loading || backupBusy}
          onClick={() => void backupProjects()}
          variant="secondary"
        >
          <FileDown className="size-4" />
          {backupBusy ? 'Preparing backup…' : 'Backup Projects'}
        </Button>
      </div>
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Project workspace sections"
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
          aria-selected={workspaceTab === 'workspace'}
          variant={workspaceTab === 'workspace' ? 'primary' : 'secondary'}
          onClick={() => setWorkspaceTab('workspace')}
        >
          Project workspace
        </Button>
        <Button
          role="tab"
          aria-selected={workspaceTab === 'projects'}
          variant={workspaceTab === 'projects' ? 'primary' : 'secondary'}
          onClick={() => setWorkspaceTab('projects')}
        >
          All projects
        </Button>
      </div>
      <div className="grid gap-5">
        <div hidden={workspaceTab !== 'all' && workspaceTab !== 'projects'}>
          <Card>
            <CardHeader className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-clinical-navy">Your projects</h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Separate workspaces for every assignment or research project
                </p>
              </div>
              <Button
                onClick={() => {
                  setProjectForm(blankProject)
                  setProjectFormOpen(true)
                }}
              >
                <Plus className="size-4" /> New
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {projectFormOpen ? (
                <form
                  className="space-y-3 rounded-xl bg-warm-ivory p-3"
                  onSubmit={saveProject}
                >
                  <Input
                    label="Project title"
                    value={projectForm.title}
                    onChange={(event) =>
                      setProjectForm({ ...projectForm, title: event.target.value })
                    }
                    placeholder="e.g. Anatomy research review"
                    required
                  />
                  <Textarea
                    label="Project brief"
                    rows={3}
                    value={projectForm.description}
                    onChange={(event) =>
                      setProjectForm({
                        ...projectForm,
                        description: event.target.value,
                      })
                    }
                    placeholder="What is this project about?"
                  />
                  <Input
                    label="Target date (optional)"
                    type="date"
                    value={projectForm.dueDate}
                    onChange={(event) =>
                      setProjectForm({ ...projectForm, dueDate: event.target.value })
                    }
                  />
                  <div className="flex gap-2">
                    <Button disabled={pending} type="submit">
                      Create project
                    </Button>
                    <Button
                      onClick={() => {
                        setProjectFormOpen(false)
                        if (selectedProject) {
                          setProjectForm({
                            title: selectedProject.title,
                            description: selectedProject.description,
                            status: selectedProject.status,
                            dueDate: selectedProject.due_date ?? '',
                          })
                        }
                      }}
                      type="button"
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : null}
              {projects
                .filter(
                  (project) =>
                    !normalizedSearch ||
                    `${project.title} ${project.description} ${project.status}`
                      .toLocaleLowerCase()
                      .includes(normalizedSearch) ||
                    documents.some(
                      (document) =>
                        document.project_id === project.id &&
                        `${document.title} ${document.body}`
                          .toLocaleLowerCase()
                          .includes(normalizedSearch),
                    ) ||
                    folders.some(
                      (folder) =>
                        folder.project_id === project.id &&
                        folder.name.toLocaleLowerCase().includes(normalizedSearch),
                    ) ||
                    files.some((file) => {
                      const folder = folders.find(
                        (item) => item.id === file.project_folder_id,
                      )
                      return (
                        folder?.project_id === project.id &&
                        file.file_name.toLocaleLowerCase().includes(normalizedSearch)
                      )
                    }),
                )
                .map((project) => (
                  <button
                    aria-pressed={project.id === selectedProjectId}
                    className={`w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-muted-teal ${project.id === selectedProjectId ? 'border-muted-teal bg-soft-teal' : 'border-border hover:bg-warm-ivory'}`}
                    key={project.id}
                    onClick={() => chooseProject(project.id)}
                    type="button"
                  >
                    <span className="flex items-center gap-2 font-semibold text-clinical-navy">
                      <FolderKanban className="size-4 text-muted-teal" />
                      {project.title}
                    </span>
                    <span className="mt-2 block line-clamp-2 text-xs text-ink-muted">
                      {project.description || 'No project brief yet.'}
                    </span>
                    <span className="mt-2 block text-[0.7rem] capitalize text-ink-muted">
                      {project.status.replace('_', ' ')}
                      {project.due_date ? ` · Due ${project.due_date}` : ''}
                    </span>
                  </button>
                ))}
              {!projects.length ? (
                <EmptyState
                  action={
                    <Button onClick={() => setProjectFormOpen(true)}>
                      <Plus className="size-4" /> Create first project
                    </Button>
                  }
                  description="Create a project once. MEDORA automatically prepares folders for the brief, literature review, research notes, drafts, references and final submission."
                  icon={FolderKanban}
                  title="Your project space is ready"
                />
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div
          className="space-y-5"
          hidden={workspaceTab !== 'all' && workspaceTab !== 'workspace'}
        >
          {selectedProject ? (
            <>
              <Card>
                <CardHeader className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                      Project workspace
                    </p>
                    <h2 className="mt-1 break-words text-xl font-semibold text-clinical-navy">
                      {selectedProject.title}
                    </h2>
                  </div>
                  <Button
                    disabled={pending}
                    onClick={() => void removeProject()}

                    variant="ghost"
                  >
                    <Trash2 className="size-4" /> Delete project
                  </Button>
                </CardHeader>
                <CardContent>
                  <form
                    className="grid gap-3 sm:grid-cols-2"
                    onSubmit={saveProjectDetails}
                  >
                    <Input
                      className="sm:col-span-2"
                      label="Project title"
                      value={projectForm.title}
                      onChange={(event) =>
                        setProjectForm({ ...projectForm, title: event.target.value })
                      }
                      required
                    />
                    <Textarea
                      className="sm:col-span-2"
                      label="Project brief"
                      rows={3}
                      value={projectForm.description}
                      onChange={(event) =>
                        setProjectForm({
                          ...projectForm,
                          description: event.target.value,
                        })
                      }
                    />
                    <Select
                      label="Status"
                      value={projectForm.status}
                      onChange={(event) =>
                        setProjectForm({
                          ...projectForm,
                          status: event.target.value as Project['status'],
                        })
                      }
                    >
                      <option value="planning">Planning</option>
                      <option value="in_progress">In progress</option>
                      <option value="review">Review</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </Select>
                    <Input
                      label="Target date"
                      type="date"
                      value={projectForm.dueDate}
                      onChange={(event) =>
                        setProjectForm({ ...projectForm, dueDate: event.target.value })
                      }
                    />
                    <div className="sm:col-span-2">
                      <Button disabled={pending} type="submit">
                        <Save className="size-4" /> Save project details
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-clinical-navy">
                      Project folders
                    </h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      Each project has its own independent folder tree.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => setFolderFormOpen((open) => !open)}

                      variant="secondary"
                    >
                      <FolderPlus className="size-4" /> Folder
                    </Button>
                    <Button
                      disabled={!selectedFolderId || pending}
                      onClick={() => fileInput.current?.click()}

                      variant="secondary"
                    >
                      <Upload className="size-4" /> Upload
                    </Button>
                    <input
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.csv,.rtf,.zip,.jpg,.jpeg,.png,.webp,.mp3"
                      className="sr-only"
                      multiple
                      onChange={(event) => void uploadFiles(event)}
                      ref={fileInput}
                      type="file"
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {folderFormOpen ? (
                    <form
                      className="flex flex-wrap items-end gap-2 rounded-xl bg-warm-ivory p-3"
                      onSubmit={addFolder}
                    >
                      <div className="min-w-0 flex-1">
                        <Input
                          label="Folder name"
                          value={folderName}
                          onChange={(event) => setFolderName(event.target.value)}
                          required
                        />
                      </div>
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
                    </form>
                  ) : null}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {folderRows.map(({ folder, depth }) => (
                      <button
                        aria-pressed={selectedFolderId === folder.id}
                        className={`flex min-h-11 items-center gap-2 rounded-xl border p-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-muted-teal ${selectedFolderId === folder.id ? 'border-muted-teal bg-soft-teal text-clinical-navy' : 'border-border text-ink-muted hover:bg-warm-ivory'}`}
                        key={folder.id}
                        onClick={() => {
                          setSelectedFolderId(folder.id)
                          setSelectedDocumentId('')
                          setDocumentFormOpen(false)
                        }}
                        style={{ paddingLeft: `${12 + depth * 12}px` }}
                        type="button"
                      >
                        <Folder className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                      </button>
                    ))}
                  </div>
                  {selectedFolder ? (
                    <div className="space-y-3 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-clinical-navy">
                            {selectedFolder.name}
                          </h4>
                          <p className="text-xs text-ink-muted">
                            Writing and files for this folder
                          </p>
                        </div>
                        <Button onClick={startNewDocument}>
                          <Plus className="size-4" /> New document
                        </Button>
                      </div>
                      {documentFormOpen ? (
                        <form
                          className="space-y-3 rounded-xl border border-muted-teal/20 p-4"
                          onSubmit={saveDocument}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h5 className="font-semibold text-clinical-navy">
                              {selectedDocumentId
                                ? 'Edit document'
                                : 'New project document'}
                            </h5>
                            {selectedDocumentId ? (
                              <Button
                                disabled={pending}
                                onClick={() => void removeDocument()}

                                type="button"
                                variant="ghost"
                              >
                                <Trash2 className="size-4" /> Delete
                              </Button>
                            ) : null}
                          </div>
                          <Input
                            label="Document title"
                            value={documentTitle}
                            onChange={(event) => setDocumentTitle(event.target.value)}
                            required
                          />
                          <Textarea
                            className="min-h-72"
                            label="Document content"
                            rows={14}
                            value={documentBody}
                            onChange={(event) => setDocumentBody(event.target.value)}
                            placeholder="Write your research question, introduction, literature review, methodology, findings or assignment draft…"
                          />
                          <div className="flex gap-2">
                            <Button disabled={pending} type="submit">
                              <Save className="size-4" /> Save document
                            </Button>
                            <Button
                              disabled={pending}
                              onClick={() => setDocumentFormOpen(false)}
                              type="button"
                              variant="ghost"
                            >
                              Close
                            </Button>
                          </div>
                        </form>
                      ) : null}
                      {!documentFormOpen && visibleDocuments.length
                        ? visibleDocuments.map((document) => (
                            <button
                              className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border p-3 text-left hover:bg-warm-ivory"
                              key={document.id}
                              onClick={() => selectDocument(document)}
                              type="button"
                            >
                              <NotebookPen className="size-4 text-muted-teal" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-clinical-navy">
                                  {document.title}
                                </span>
                                <span className="block text-xs text-ink-muted">
                                  {document.body.length.toLocaleString()} characters
                                </span>
                              </span>
                            </button>
                          ))
                        : null}
                      {!documentFormOpen && !visibleDocuments.length ? (
                        <p className="text-sm text-ink-muted">
                          No writing in this folder yet. Start a document or upload your
                          project files.
                        </p>
                      ) : null}
                      {visibleFiles.map((file) => (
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
                              {readableSize(file.byte_size)}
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
                      ))}
                    </div>
                  ) : null}
                  {!folderRows.length ? (
                    <p className="text-sm text-ink-muted">
                      The project folder structure is being prepared. Reload in a
                      moment.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent>
                <EmptyState
                  description="Create a project to get its own brief, research, draft, reference and submission folders automatically."
                  icon={CalendarDays}
                  title="Choose or create a project"
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DataState>
  )
}
