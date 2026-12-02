import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  NoteFolder,
  PrivateNote,
  Project,
  ProjectDocument,
  ProjectFolder,
  WorkspaceFile,
} from '../../src/types/database'

const mocks = vi.hoisted(() => ({
  loadNotesWorkspace: vi.fn(),
  createNoteFolder: vi.fn(),
  createPrivateNote: vi.fn(),
  updatePrivateNote: vi.fn(),
  deletePrivateNote: vi.fn(),
  uploadWorkspaceFile: vi.fn(),
  openWorkspaceFile: vi.fn(),
  deleteWorkspaceFile: vi.fn(),
  loadProjectsWorkspace: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  createProjectFolder: vi.fn(),
  createProjectDocument: vi.fn(),
  updateProjectDocument: vi.fn(),
  deleteProjectDocument: vi.fn(),
}))

vi.mock('../../src/lib/data/notesProjects', () => mocks)
vi.mock('../../src/features/notes/components/EpubReader', () => ({
  EpubReader: ({ fileName, onClose }: { fileName: string; onClose: () => void }) => (
    <div aria-label={`EPUB reader: ${fileName}`} role="dialog">
      <h2>{fileName}</h2>
      <button onClick={onClose} type="button">
        Close reader
      </button>
    </div>
  ),
}))

import { NotesPage } from '../../src/features/notes/NotesPage'
import { ProjectsPage } from '../../src/features/projects/ProjectsPage'

const userId = '11111111-1111-4111-8111-111111111111'
const generalFolder = {
  id: '22222222-2222-4222-8222-222222222222',
  user_id: userId,
  parent_id: null,
  name: 'General Notes',
  position: 1,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}
const notesState = {
  folders: [generalFolder] as NoteFolder[],
  notes: [] as PrivateNote[],
  files: [] as WorkspaceFile[],
}
const project = {
  id: '33333333-3333-4333-8333-333333333333',
  user_id: userId,
  title: 'Anatomy Research Review',
  description: 'A structured literature review.',
  status: 'in_progress' as const,
  due_date: null,
  position: 0,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}
const projectBrief = {
  id: '44444444-4444-4444-8444-444444444444',
  user_id: userId,
  project_id: project.id,
  parent_id: null,
  name: 'Project Brief',
  position: 0,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}
const projectState = {
  projects: [] as Project[],
  folders: [] as ProjectFolder[],
  documents: [] as ProjectDocument[],
  files: [] as WorkspaceFile[],
  owner: userId,
}

function uploadedFile(fileName: string, folderId: string, scope: 'note' | 'project') {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    user_id: userId,
    note_folder_id: scope === 'note' ? folderId : null,
    project_folder_id: scope === 'project' ? folderId : null,
    file_name: fileName,
    mime_type: fileName.toLocaleLowerCase().endsWith('.epub')
      ? 'application/epub+zip'
      : 'application/pdf',
    byte_size: 7,
    storage_path: `${userId}/55555555-5555-4555-8555-555555555555.${fileName.split('.').pop() ?? 'pdf'}`,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

describe('MEDORA Notes and Projects workspace', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/')
    vi.clearAllMocks()
    notesState.folders = [generalFolder]
    notesState.notes = []
    notesState.files = []
    projectState.projects = []
    projectState.folders = []
    projectState.documents = []
    projectState.files = []

    mocks.loadNotesWorkspace.mockImplementation(async () => ({
      folders: notesState.folders,
      notes: notesState.notes,
      files: notesState.files,
    }))
    mocks.createNoteFolder.mockImplementation(
      async (name: string, parentId: string | null) => {
        const folder = {
          ...generalFolder,
          id: '66666666-6666-4666-8666-666666666666',
          parent_id: parentId,
          name,
        }
        notesState.folders.push(folder)
        return folder
      },
    )
    mocks.createPrivateNote.mockImplementation(
      async (input: { title: string; body: string; folderId: string }) => {
        const note = {
          id: '77777777-7777-4777-8777-777777777777',
          user_id: userId,
          subject_id: null,
          folder_id: input.folderId,
          title: input.title,
          body: input.body,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        }
        notesState.notes.push(note)
        return note
      },
    )
    mocks.uploadWorkspaceFile.mockImplementation(
      async (
        file: File,
        destination: { noteFolderId?: string; projectFolderId?: string },
      ) => {
        const folderId = destination.noteFolderId ?? destination.projectFolderId ?? ''
        const uploaded = uploadedFile(
          file.name,
          folderId,
          destination.noteFolderId ? 'note' : 'project',
        )
        if (destination.noteFolderId) notesState.files.push(uploaded)
        else projectState.files.push(uploaded)
        return uploaded
      },
    )
    mocks.loadProjectsWorkspace.mockImplementation(async () => ({
      projects: projectState.projects,
      folders: projectState.folders,
      documents: projectState.documents,
      files: projectState.files,
      owner: userId,
    }))
    mocks.createProject.mockImplementation(
      async (input: {
        title: string
        description: string
        status: typeof project.status
        dueDate: string | null
      }) => {
        const created = {
          ...project,
          title: input.title,
          description: input.description,
          status: input.status,
          due_date: input.dueDate,
        }
        projectState.projects.push(created)
        projectState.folders.push(projectBrief)
        return created
      },
    )
    mocks.createProjectDocument.mockImplementation(
      async (input: {
        projectId: string
        folderId: string | null
        title: string
        body: string
      }) => {
        const document = {
          id: '88888888-8888-4888-8888-888888888888',
          user_id: userId,
          project_id: input.projectId,
          folder_id: input.folderId,
          title: input.title,
          body: input.body,
          position: 0,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        }
        projectState.documents.push(document)
        return document
      },
    )
  })

  it('keeps existing notes visible in General Notes when a subject catalogue is present', async () => {
    const subjectRoot = {
      ...generalFolder,
      id: '77777777-7777-4777-8777-777777777777',
      name: 'My Subjects',
      position: 0,
    }
    const anatomy = {
      ...generalFolder,
      id: '88888888-8888-4888-8888-888888888888',
      parent_id: subjectRoot.id,
      name: 'Anatomy',
      position: 0,
    }
    notesState.folders = [subjectRoot, anatomy, generalFolder]
    notesState.notes = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        user_id: userId,
        subject_id: null,
        folder_id: generalFolder.id,
        title: 'Existing private note',
        body: 'This note was saved before the subject library was added.',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ]
    render(<NotesPage />)

    await screen.findByRole('heading', { name: 'General Notes' })
    expect(
      await screen.findByRole('button', { name: /Existing private note/ }),
    ).toBeInTheDocument()
  })

  it('opens the correct preloaded subject path from a curriculum deep link', async () => {
    const subjectRoot = {
      ...generalFolder,
      id: '77777777-7777-4777-8777-777777777777',
      name: 'My Subjects',
      position: 0,
    }
    const anatomy = {
      ...generalFolder,
      id: '88888888-8888-4888-8888-888888888888',
      parent_id: subjectRoot.id,
      name: 'Anatomy',
      position: 0,
    }
    const lectureNotes = {
      ...generalFolder,
      id: '99999999-9999-4999-8999-999999999999',
      parent_id: anatomy.id,
      name: 'Lecture Notes',
      position: 0,
    }
    notesState.folders = [subjectRoot, anatomy, lectureNotes, generalFolder]
    notesState.notes = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        user_id: userId,
        subject_id: null,
        folder_id: lectureNotes.id,
        title: 'Year 1 starter study guide · Anatomy',
        body: 'Anatomy foundation guide',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ]
    window.history.replaceState({}, '', '/app/notes?subject=Anatomy')
    const user = userEvent.setup()
    render(<NotesPage />)

    await screen.findByRole('heading', { name: 'Anatomy' })
    await user.click(screen.getByRole('button', { name: /Lecture Notes/ }))
    expect(
      await screen.findByRole('button', {
        name: /Year 1 starter study guide · Anatomy/,
      }),
    ).toBeInTheDocument()
  })

  it('creates and saves a private note in the selected folder', async () => {
    const user = userEvent.setup()
    render(<NotesPage />)

    await screen.findByRole('heading', { name: 'General Notes' })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'New note' })).toBeEnabled(),
    )
    await user.click(screen.getByRole('button', { name: 'New note' }))
    await user.type(
      await screen.findByRole('textbox', { name: 'Note title' }),
      'Cell membrane notes',
    )
    await user.type(
      await screen.findByRole('textbox', { name: 'Your notes' }),
      'The plasma membrane is selectively permeable.',
    )
    await user.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() =>
      expect(mocks.createPrivateNote).toHaveBeenCalledWith({
        title: 'Cell membrane notes',
        body: 'The plasma membrane is selectively permeable.',
        folderId: generalFolder.id,
      }),
    )
    expect(await screen.findByText('Note saved.')).toBeInTheDocument()
  })

  it('uploads a supported lecture file into the selected private notes folder', async () => {
    const user = userEvent.setup()
    const { container } = render(<NotesPage />)
    const file = new File(['lecture'], 'lecture.pdf', { type: 'application/pdf' })

    await screen.findByRole('heading', { name: 'General Notes' })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Upload files' })).toBeEnabled(),
    )
    const input = container.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    await user.upload(input as HTMLInputElement, file)

    await waitFor(() =>
      expect(mocks.uploadWorkspaceFile).toHaveBeenCalledWith(
        file,
        { noteFolderId: generalFolder.id },
        expect.any(Function),
      ),
    )
    expect(await screen.findByText('lecture.pdf')).toBeInTheDocument()
  })

  it('uploads and opens an EPUB ebook in the integrated reader', async () => {
    const user = userEvent.setup()
    const { container } = render(<NotesPage />)
    const file = new File(['ebook'], 'Anatomy-Physiology.epub', {
      type: 'application/epub+zip',
    })
    mocks.openWorkspaceFile.mockResolvedValue('https://private.example/anatomy.epub')

    await screen.findByRole('heading', { name: 'General Notes' })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Upload files' })).toBeEnabled(),
    )
    const input = container.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    await user.upload(input as HTMLInputElement, file)

    await waitFor(() =>
      expect(mocks.uploadWorkspaceFile).toHaveBeenCalledWith(
        file,
        { noteFolderId: generalFolder.id },
        expect.any(Function),
      ),
    )
    expect(await screen.findByText('Anatomy-Physiology.epub')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open' }))

    expect(
      await screen.findByRole('dialog', {
        name: 'EPUB reader: Anatomy-Physiology.epub',
      }),
    ).toBeInTheDocument()
    expect(mocks.openWorkspaceFile).toHaveBeenCalledWith(
      expect.objectContaining({ file_name: 'Anatomy-Physiology.epub' }),
    )
  })

  it('creates nested folders under the selected subject or notes folder', async () => {
    const user = userEvent.setup()
    render(<NotesPage />)

    await screen.findByRole('heading', { name: 'General Notes' })
    await user.click(screen.getByRole('button', { name: 'Create a folder' }))
    await user.type(
      await screen.findByRole('textbox', { name: 'Folder name' }),
      'Exam preparation',
    )
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() =>
      expect(mocks.createNoteFolder).toHaveBeenCalledWith(
        'Exam preparation',
        generalFolder.id,
      ),
    )
    expect(await screen.findByText('Folder created.')).toBeInTheDocument()
  })

  it('creates a project with its own folder tree and saves a project document', async () => {
    const user = userEvent.setup()
    render(<ProjectsPage />)

    await screen.findByText('Your project space is ready')
    await user.click(screen.getByRole('button', { name: 'Create first project' }))
    await user.type(
      await screen.findByRole('textbox', { name: 'Project title' }),
      'Anatomy Research Review',
    )
    await user.type(
      await screen.findByRole('textbox', { name: 'Project brief' }),
      'A structured literature review.',
    )
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await screen.findByRole('button', { name: 'Project Brief' })
    await user.click(screen.getByRole('button', { name: 'New document' }))
    await user.type(
      await screen.findByRole('textbox', { name: 'Document title' }),
      'Literature review',
    )
    await user.type(
      await screen.findByRole('textbox', { name: 'Document content' }),
      'Research question and key findings.',
    )
    await user.click(screen.getByRole('button', { name: 'Save document' }))

    await waitFor(() =>
      expect(mocks.createProjectDocument).toHaveBeenCalledWith({
        projectId: project.id,
        folderId: projectBrief.id,
        title: 'Literature review',
        body: 'Research question and key findings.',
      }),
    )
    expect(await screen.findByText('Project document saved.')).toBeInTheDocument()
  })

  it('uploads files into the active project folder, not the global notes library', async () => {
    const user = userEvent.setup()
    const { container } = render(<ProjectsPage />)
    await screen.findByText('Your project space is ready')
    await user.click(screen.getByRole('button', { name: 'Create first project' }))
    await user.type(
      await screen.findByRole('textbox', { name: 'Project title' }),
      'Research workspace',
    )
    await user.click(screen.getByRole('button', { name: 'Create project' }))
    await screen.findByRole('button', { name: 'Project Brief' })

    const file = new File(['research'], 'research.pdf', { type: 'application/pdf' })
    const input = container.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    await user.upload(input as HTMLInputElement, file)

    await waitFor(() =>
      expect(mocks.uploadWorkspaceFile).toHaveBeenCalledWith(
        file,
        { projectFolderId: projectBrief.id },
        expect.any(Function),
      ),
    )
    expect(await screen.findByText('research.pdf')).toBeInTheDocument()
  })
})
