import JSZip from 'jszip'
import { openWorkspaceFile } from './notesProjects'
import type { WorkspaceFile } from '../../types/database'

export async function exportWorkspaceZip(
  filename: string,
  records: Record<string, unknown>,
  files: WorkspaceFile[],
) {
  const zip = new JSZip()
  zip.file(
    'workspace.json',
    JSON.stringify({ ...records, exportedAt: new Date().toISOString() }, null, 2),
  )
  const attachmentDir = zip.folder('attachments')
  const failures: string[] = []
  for (const file of files) {
    try {
      const signedUrl = await openWorkspaceFile(file)
      const response = await fetch(signedUrl)
      if (!response.ok) throw new Error(String(response.status))
      attachmentDir?.file(file.file_name, await response.blob(), {
        createFolders: true,
      })
    } catch {
      failures.push(file.file_name + ' [' + file.id + ']')
    }
  }
  zip.file(
    'manifest.txt',
    'Records included in workspace.json. Attachments requested: ' +
      files.length +
      '. Attachments included: ' +
      (files.length - failures.length) +
      '.\n' +
      (failures.length
        ? 'FAILED ATTACHMENTS:\n' + failures.join('\n')
        : 'All attachment downloads succeeded.'),
  )
  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return failures
}
