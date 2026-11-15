import assert from 'node:assert/strict'
import test from 'node:test'
import { testDatabase } from '../support/database.mjs'

const AYUSH = '11111111-1111-4111-8111-111111111111'
const POOJA = '22222222-2222-4222-8222-222222222222'
const STRANGER = '33333333-3333-4333-8333-333333333333'
const SPACE = '44444444-4444-4444-8444-444444444444'
const MEMORY = '55555555-5555-4555-8555-555555555555'
const HEART = '66666666-6666-4666-8666-666666666666'
const COUNTDOWN = '77777777-7777-4777-8777-777777777777'
const PHOTO = '88888888-8888-4888-8888-888888888888'
const PHOTO_PATH = `${SPACE}/99999999-9999-4999-8999-999999999999.jpg`

test('couple space RLS shares only between its two provisioned members', async () => {
  const db = await testDatabase()
  try {
    await db.exec(`
      insert into auth.users(id) values ('${AYUSH}'), ('${POOJA}'), ('${STRANGER}');
      insert into public.couple_spaces(id, name, created_by)
        values ('${SPACE}', 'Pooja × Ayush', '${AYUSH}');
      insert into public.couple_space_members(space_id, user_id, role)
        values ('${SPACE}', '${AYUSH}', 'owner'), ('${SPACE}', '${POOJA}', 'member');
    `)

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${AYUSH}';`)
    assert.equal((await db.query('select * from public.couple_spaces')).rows.length, 1)
    assert.equal(
      (await db.query('select * from public.couple_space_members')).rows.length,
      1,
    )
    await db.query(`
      insert into public.couple_memories(id, space_id, author_id, title, body, occurred_on)
      values ('${MEMORY}', '${SPACE}', '${AYUSH}', 'First trip', 'A shared note', '2030-01-01')
    `)
    await db.query(`
      insert into public.couple_hearts(id, space_id, sender_id)
      values ('${HEART}', '${SPACE}', '${AYUSH}')
    `)
    await db.query(`
      insert into public.couple_countdowns(id, space_id, created_by, title, target_at, timezone)
      values ('${COUNTDOWN}', '${SPACE}', '${AYUSH}', 'Next visit', '2030-02-01T12:00:00Z', 'Asia/Kolkata')
    `)
    await db.query(`
      insert into storage.objects(id, bucket_id, owner_id, name)
      values ('${PHOTO}', 'couple-memory-photos', '${AYUSH}', '${PHOTO_PATH}')
    `)

    await db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${POOJA}';`,
    )
    assert.equal((await db.query('select * from public.couple_spaces')).rows.length, 1)
    assert.equal(
      (await db.query('select * from public.couple_memories')).rows.length,
      1,
    )
    assert.equal((await db.query('select * from public.couple_hearts')).rows.length, 1)
    assert.equal(
      (await db.query('select * from public.couple_countdowns')).rows.length,
      1,
    )
    assert.equal((await db.query('select * from storage.objects')).rows.length, 1)
    await db.query(`
      insert into public.couple_memories(space_id, author_id, title, occurred_on)
      values ('${SPACE}', '${POOJA}', 'A second memory', '2030-01-02');
    `)

    await db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${STRANGER}';`,
    )
    for (const table of [
      'couple_spaces',
      'couple_space_members',
      'couple_memories',
      'couple_hearts',
      'couple_countdowns',
      'storage.objects',
    ]) {
      assert.equal(
        (
          await db.query(
            `select * from ${table === 'storage.objects' ? table : `public.${table}`}`,
          )
        ).rows.length,
        0,
        table,
      )
    }
    await assert.rejects(
      db.query(
        `insert into public.couple_memories(space_id, author_id, title, occurred_on) values ('${SPACE}', '${STRANGER}', 'Intrusion', '2030-01-03')`,
      ),
      /row-level security/,
    )
    await assert.rejects(
      db.query(
        `insert into public.couple_hearts(space_id, sender_id) values ('${SPACE}', '${STRANGER}')`,
      ),
      /row-level security/,
    )
    await assert.rejects(
      db.query(
        `insert into storage.objects(bucket_id, owner_id, name) values ('couple-memory-photos', '${STRANGER}', '${PHOTO_PATH.replace(SPACE, STRANGER)}')`,
      ),
      /row-level security/,
    )
  } finally {
    await db.close()
  }
})
