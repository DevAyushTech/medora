import { z } from 'zod'

import type {
  BirthdayReleaseState,
  Letter,
  MediaAsset,
  Memory,
} from '../../types/database'
import { StudyDataError, studyErrorMessage } from '../errors'
import { supabase } from '../supabase/client'

const uuid = z.string().uuid()

export const birthdayMemoryInputSchema = z.object({
  title: z
    .string()
    .trim()
    .max(240)
    .transform((value) => value || 'Memory'),
  body: z.string().max(100000),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date.'),
})

const releaseStateSchema = z.object({
  configured: z.boolean(),
  reveal_at: z.string().nullable(),
  timezone: z.string().nullable(),
  released: z.boolean(),
})

const allowedImageTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const

const maxImageBytes = 10 * 1024 * 1024

export type BirthdayMemory = Memory
export type BirthdayLetter = Letter
export type BirthdayMediaAsset = MediaAsset

export type BirthdayContent = {
  letter: BirthdayLetter | null
  memories: BirthdayMemory[]
  assets: BirthdayMediaAsset[]
}

function client() {
  if (!supabase) throw new Error('MEDORA is not configured for birthday data.')
  return supabase
}

async function userId() {
  const { data, error } = await client().auth.getUser()
  if (error || !data.user)
    throw new Error('A verified session is required for this action.')
  return data.user.id
}

export async function loadBirthdayReleaseState(): Promise<BirthdayReleaseState> {
  const { data, error } = await client().rpc('get_birthday_release_state')
  if (error || !data) throw new Error('Birthday release state could not be loaded.')
  return releaseStateSchema.parse(data)
}

export async function loadBirthdayContent(): Promise<BirthdayContent> {
  const release = await loadBirthdayReleaseState()
  if (!release.released) {
    throw new Error('Birthday content is not available before its release time.')
  }
  const [letterResult, memoriesResult, assetsResult] = await Promise.all([
    client()
      .from('letters')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1),
    client()
      .from('memories')
      .select('*')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
    client().from('media_assets').select('*').eq('purpose', 'personal'),
  ])
  if (letterResult.error || memoriesResult.error || assetsResult.error) {
    throw new Error('Birthday content could not be loaded.')
  }
  return {
    letter: letterResult.data[0] ?? null,
    memories: memoriesResult.data,
    assets: assetsResult.data,
  }
}

export async function createMemory(
  input: unknown,
  retryId: string = crypto.randomUUID(),
) {
  const value = birthdayMemoryInputSchema.parse(input)
  const memoryId = uuid.parse(retryId)
  const ownerId = await userId()
  // A retry must not overwrite a committed row (especially its media pointer).
  const { data, error } = await client()
    .from('memories')
    .upsert(
      {
        id: memoryId,
        user_id: ownerId,
        title: value.title,
        body: value.body,
        occurred_on: value.occurredOn,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    .select('*')
    .maybeSingle()
  if (error) throw new Error('Memory could not be created.')
  if (data) return data

  const { data: existing, error: existingError } = await client()
    .from('memories')
    .select('*')
    .eq('id', memoryId)
    .single()
  if (existingError || !existing || existing.user_id !== ownerId) {
    throw new Error('Memory could not be created.')
  }
  if (
    existing.title !== value.title ||
    existing.body !== value.body ||
    existing.occurred_on !== value.occurredOn
  ) {
    throw new StudyDataError(
      'An earlier save already created this memory. Refresh the private space and edit that memory to change it.',
    )
  }
  return existing
}

async function deleteMediaAssetMetadata(assetId: string) {
  const { data, error } = await client()
    .from('media_assets')
    .delete()
    .eq('id', uuid.parse(assetId))
    .select('id')
    .single()
  if (error || !data) {
    throw new Error('The private image metadata could not be removed.')
  }
}

async function removeMediaObjectAndMetadata(
  assetId: string,
  storagePath: string,
  deletingMemoryId?: string,
) {
  // The schema permits sharing an asset between memories. Do not remove an
  // image still in use. This is a best-effort check, not a cross-service lock.
  const references = client()
    .from('memories')
    .select('id')
    .eq('media_asset_id', assetId)
  const { data, error } = deletingMemoryId
    ? await references.neq('id', deletingMemoryId).limit(1)
    : await references.limit(1)
  if (error || !data) throw new Error('Private image references could not be checked.')
  if (data.length) return
  await deleteStorageObject(storagePath)
  await deleteMediaAssetMetadata(assetId)
}

export async function updateMemory(id: string, input: unknown) {
  const value = birthdayMemoryInputSchema.parse(input)
  const { data, error } = await client()
    .from('memories')
    .update({
      title: value.title,
      body: value.body,
      occurred_on: value.occurredOn,
    })
    .eq('id', uuid.parse(id))
    .select('*')
    .single()
  if (error || !data) throw new Error('Memory could not be updated.')
  return data
}

export function memoryImageExtension(file: Pick<File, 'type' | 'size'>) {
  if (!Object.hasOwn(allowedImageTypes, file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.')
  }
  if (file.size <= 0 || file.size > maxImageBytes) {
    throw new Error('Images must be smaller than 10 MiB.')
  }
  return allowedImageTypes[file.type as keyof typeof allowedImageTypes]
}

async function deleteStorageObject(path: string) {
  const { data, error } = await client().storage.from('private-media').remove([path])
  if (error || data?.length !== 1 || data[0].name !== path) {
    throw new StudyDataError(
      'Image removal could not be confirmed. Its metadata has been kept for cleanup.',
    )
  }
}

export async function replaceMemoryImage(
  memoryId: string,
  file: File,
  _previousAssetId?: string | null,
) {
  const id = uuid.parse(memoryId)
  const extension = memoryImageExtension(file)
  const ownerId = await userId()
  const { data: memory, error: memoryError } = await client()
    .from('memories')
    .select('media_asset_id')
    .eq('id', id)
    .single()
  if (memoryError || !memory) throw new Error('Memory could not be found.')
  const previousAssetId = memory.media_asset_id
  const assetId = crypto.randomUUID()
  const storagePath = `${ownerId}/${crypto.randomUUID()}.${extension}`
  const { data: asset, error: assetError } = await client()
    .from('media_assets')
    .insert({
      id: assetId,
      user_id: ownerId,
      purpose: 'personal',
      extension,
      storage_path: storagePath,
    })
    .select('*')
    .single()
  if (assetError || !asset)
    throw new Error('Private image metadata could not be prepared.')

  let upload: { error: unknown }
  try {
    upload = await client().storage.from('private-media').upload(storagePath, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false,
    })
  } catch {
    // The upload may still be in flight. Leave the durable cleanup pointer.
    throw new StudyDataError(
      'The image upload could not be confirmed. Its metadata has been kept for cleanup. Refresh before retrying.',
    )
  }
  if (upload.error) {
    try {
      await removeMediaObjectAndMetadata(assetId, storagePath)
    } catch {
      throw new StudyDataError(
        'Private image upload failed and cleanup could not be confirmed. The cleanup record has been kept where possible.',
      )
    }
    throw new Error('Private image upload failed. The memory was not duplicated.')
  }

  let link = client().from('memories').update({ media_asset_id: assetId }).eq('id', id)
  link = previousAssetId
    ? link.eq('media_asset_id', previousAssetId)
    : link.is('media_asset_id', null)
  const linkUnconfirmed = () =>
    new StudyDataError(
      'The image link could not be confirmed. Both images have been kept. Refresh the private space before retrying.',
    )
  let linkResult: { data: { id: string } | null; error: { code?: string } | null }
  try {
    linkResult = await link.select('id').maybeSingle()
  } catch {
    throw linkUnconfirmed()
  }
  const { data: linkedMemory, error: linkError } = linkResult
  if (linkError && linkError.code !== 'PGRST116') {
    // A failed response does not prove rollback. Keep both cleanup pointers.
    throw linkUnconfirmed()
  }
  if (!linkedMemory) {
    try {
      await removeMediaObjectAndMetadata(assetId, storagePath)
    } catch {
      throw new StudyDataError(
        'The uploaded image could not be linked and cleanup could not be confirmed. Its metadata was retained for cleanup.',
      )
    }
    throw new Error('The uploaded image could not be linked to the memory.')
  }

  let cleanupPending = false
  if (previousAssetId) {
    try {
      const { data: previous, error: previousError } = await client()
        .from('media_assets')
        .select('storage_path')
        .eq('id', previousAssetId)
        .single()
      if (previousError || !previous) {
        throw new Error('The old private image could not be found.')
      }
      await removeMediaObjectAndMetadata(previousAssetId, previous.storage_path)
    } catch {
      // The new image is saved. Report cleanup separately so retrying does not
      // upload another copy or mistake a successful link for a failed save.
      cleanupPending = true
    }
  }
  return { asset, cleanupPending }
}

export async function deleteMemory(id: string) {
  const memoryId = uuid.parse(id)
  const { data: memory, error: memoryError } = await client()
    .from('memories')
    .select('media_asset_id')
    .eq('id', memoryId)
    .single()
  if (memoryError || !memory) throw new Error('Memory could not be found.')

  if (memory.media_asset_id) {
    const { data: asset, error: assetError } = await client()
      .from('media_assets')
      .select('storage_path')
      .eq('id', memory.media_asset_id)
      .single()
    if (assetError || !asset) throw new Error('The private image could not be found.')
    await removeMediaObjectAndMetadata(
      memory.media_asset_id,
      asset.storage_path,
      memoryId,
    )
  }

  const { data: deletedMemory, error } = await client()
    .from('memories')
    .delete()
    .eq('id', memoryId)
    .select('id')
    .single()
  if (error || !deletedMemory) throw new Error('Memory could not be deleted.')
}

export async function signedMemoryImageUrl(path: string) {
  const { data, error } = await client()
    .storage.from('private-media')
    .createSignedUrl(path, 300)
  if (error || !data?.signedUrl)
    throw new Error('Private image could not be displayed.')
  return data.signedUrl
}

export function birthdayErrorMessage(cause: unknown, fallback: string) {
  return studyErrorMessage(cause, fallback)
}
