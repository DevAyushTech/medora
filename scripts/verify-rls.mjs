import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const required = [
  'MEDORA_TEST_SUPABASE_URL',
  'MEDORA_TEST_SUPABASE_PUBLISHABLE_KEY',
  'MEDORA_TEST_USER_A_EMAIL',
  'MEDORA_TEST_USER_A_PASSWORD',
  'MEDORA_TEST_USER_B_EMAIL',
  'MEDORA_TEST_USER_B_PASSWORD',
]
const missing = required.filter((name) => !process.env[name])
const requiredMode =
  process.argv.includes('--required') ||
  process.env.MEDORA_REQUIRE_HOSTED_SECURITY_TESTS === 'true'
if (missing.length) {
  const message = `set ${missing.join(', ')} to run disposable-project RLS tests.`
  if (requiredMode) {
    console.error(`FAILED: hosted security tests are required; ${message}`)
    process.exit(1)
  }
  console.log(`SKIPPED: ${message}`)
  process.exit(0)
}

const env = process.env
const makeClient = () =>
  createClient(env.MEDORA_TEST_SUPABASE_URL, env.MEDORA_TEST_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const a = makeClient()
const b = makeClient()
const anonymous = makeClient()

async function signIn(client, email, password) {
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  assert.ifError(error)
  assert.ok(data.user?.id, 'test account must be provisioned and verified')
  return data.user
}

const userA = await signIn(
  a,
  env.MEDORA_TEST_USER_A_EMAIL,
  env.MEDORA_TEST_USER_A_PASSWORD,
)
const userB = await signIn(
  b,
  env.MEDORA_TEST_USER_B_EMAIL,
  env.MEDORA_TEST_USER_B_PASSWORD,
)
assert.notEqual(userA.id, userB.id)

const unique = randomUUID()
let subjectId = null
let noteId = null
let mediaAssetId = null
let path = null
let cleanupFailed = false
let testError = null

try {
  const subjectResult = await a
    .from('subjects')
    .insert({ user_id: userA.id, name: `RLS subject ${unique}`, position: 0 })
    .select('id')
    .single()
  assert.ifError(subjectResult.error)
  subjectId = subjectResult.data.id

  const noteResult = await a
    .from('private_notes')
    .insert({
      user_id: userA.id,
      title: `RLS note ${unique}`,
      body: 'disposable authorization fixture',
    })
    .select('id')
    .single()
  assert.ifError(noteResult.error)
  noteId = noteResult.data.id

  const otherRead = await b.from('private_notes').select('id').eq('id', noteId)
  assert.ifError(otherRead.error)
  assert.equal(otherRead.data.length, 0, 'user B must not read user A note')

  const otherUpdate = await b
    .from('private_notes')
    .update({ title: 'unauthorized' })
    .eq('id', noteId)
    .select('id')
  assert.ifError(otherUpdate.error)
  assert.equal(otherUpdate.data.length, 0, 'user B must not update user A note')

  const otherDelete = await b
    .from('private_notes')
    .delete()
    .eq('id', noteId)
    .select('id')
  assert.ifError(otherDelete.error)
  assert.equal(otherDelete.data.length, 0, 'user B must not delete user A note')

  const forgedInsert = await b
    .from('subjects')
    .insert({ user_id: userA.id, name: `forged ${unique}`, position: 0 })
  assert.ok(
    forgedInsert.error,
    'user B must not insert a row claiming user A ownership',
  )

  const crossOwnerTopic = await b.from('topics').insert({
    user_id: userB.id,
    subject_id: subjectId,
    title: `cross owner ${unique}`,
    position: 0,
  })
  assert.ok(crossOwnerTopic.error, 'a topic must not attach to another owner subject')

  path = `${userA.id}/${unique}.png`
  const mediaAsset = await a
    .from('media_assets')
    .insert({
      user_id: userA.id,
      purpose: 'study',
      extension: 'png',
      storage_path: path,
    })
    .select('id')
    .single()
  assert.ifError(mediaAsset.error)
  mediaAssetId = mediaAsset.data.id

  const upload = await a.storage
    .from('private-media')
    .upload(path, Buffer.from([137, 80, 78, 71]), {
      contentType: 'image/png',
      upsert: false,
    })
  assert.ifError(upload.error)
  const ownSignedUrl = await a.storage.from('private-media').createSignedUrl(path, 60)
  assert.ifError(ownSignedUrl.error)
  assert.ok(
    ownSignedUrl.data?.signedUrl,
    'user A must receive a short-lived signed URL',
  )
  const ownResponse = await fetch(ownSignedUrl.data.signedUrl)
  assert.equal(ownResponse.ok, true, 'user A signed URL must download the object')
  await ownResponse.arrayBuffer()

  const otherDownload = await b.storage.from('private-media').download(path)
  assert.ok(otherDownload.error, 'user B must not download user A private media')
  const otherSignedUrl = await b.storage.from('private-media').createSignedUrl(path, 60)
  assert.ok(
    otherSignedUrl.error,
    'user B must not create a signed URL for user A media',
  )
  const anonymousDownload = await anonymous.storage.from('private-media').download(path)
  assert.ok(
    anonymousDownload.error,
    'anonymous clients must not download private media',
  )

  const birthdayState = await a.rpc('get_birthday_release_state')
  assert.ifError(birthdayState.error)
  assert.equal(birthdayState.data.configured, false, 'birthday must start unconfigured')
  const birthdayWrite = await a.from('birthday_settings').insert({ user_id: userA.id })
  assert.ok(
    birthdayWrite.error,
    'recipient must not provision birthday release settings',
  )
} catch (error) {
  testError = error
} finally {
  if (path) {
    try {
      const result = await a.storage.from('private-media').remove([path])
      if (result.error || result.data?.length !== 1 || result.data[0]?.name !== path)
        cleanupFailed = true
    } catch {
      cleanupFailed = true
    }
  }
  if (mediaAssetId) {
    try {
      const result = await a.from('media_assets').delete().eq('id', mediaAssetId)
      if (result.error) cleanupFailed = true
    } catch {
      cleanupFailed = true
    }
  }
  if (noteId) {
    try {
      const result = await a.from('private_notes').delete().eq('id', noteId)
      if (result.error) cleanupFailed = true
    } catch {
      cleanupFailed = true
    }
  }
  if (subjectId) {
    try {
      const result = await a.from('subjects').delete().eq('id', subjectId)
      if (result.error) cleanupFailed = true
    } catch {
      cleanupFailed = true
    }
  }
}

if (testError) throw testError
if (cleanupFailed) {
  throw new Error(
    'Hosted security checks passed, but disposable-fixture cleanup was not confirmed.',
  )
}
console.log('PASSED: disposable two-user database and private-storage RLS checks.')
