// PostgreSQL/RLS fixtures only. This does not exercise hosted Supabase Storage,
// signed URLs, PostgREST response semantics, or actual object bytes.
import assert from 'node:assert/strict'
import test from 'node:test'
import { testDatabase } from '../support/database.mjs'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ASSET = '33333333-3333-4333-8333-333333333333'
const MEMORY = '44444444-4444-4444-8444-444444444444'
const PATH = `${A}/${ASSET}.jpg`

test('birthday release, owner boundaries and additive media FK repair', async () => {
  const db = await testDatabase()
  const asUser = (id) =>
    db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${id}';`)
  try {
    assert.equal(
      (
        await db.query(
          "select has_function_privilege('authenticated','public.get_birthday_release_state()','EXECUTE') as allowed",
        )
      ).rows[0].allowed,
      false,
    )
    // Re-grant only inside this disposable fixture to exercise historical release logic.
    await db.exec(
      'grant execute on function public.get_birthday_release_state() to authenticated',
    )
    await db.exec(`
      insert into auth.users(id) values ('${A}'), ('${B}');
      insert into public.birthday_settings(user_id,reveal_at,timezone)
        values ('${A}', now() + interval '1 day', 'UTC'), ('${B}', null, 'UTC');
      insert into public.letters(user_id,title,body)
        values ('${A}', 'SQL fixture', 'Private SQL fixture');
      insert into public.media_assets(id,user_id,purpose,extension,storage_path)
        values ('${ASSET}', '${A}', 'personal', 'jpg', '${PATH}');
      insert into public.memories(id,user_id,title,body,occurred_on,media_asset_id)
        values ('${MEMORY}', '${A}', 'SQL fixture', '', '2026-10-13', '${ASSET}');
      insert into storage.objects(bucket_id,owner_id,name)
        values ('private-media', '${A}', '${PATH}');
    `)

    // Reproduce Stage 6's failure in a rolled-back fixture transaction, then
    // exercise the actually migrated constraint below. No real data is changed.
    await db.exec(`begin;
      alter table public.memories drop constraint memories_media_asset_owner_fk,
        add constraint memories_media_asset_owner_fk
        foreign key (user_id,media_asset_id) references public.media_assets(user_id,id)
        on delete set null;`)
    await assert.rejects(
      db.exec(`delete from public.media_assets where id='${ASSET}'`),
      /null value in column "user_id".*not-null constraint/,
    )
    await db.exec('rollback;')

    for (const id of [A, B]) {
      await asUser(id)
      const state = (await db.query('select public.get_birthday_release_state() as s'))
        .rows[0].s
      assert.equal(state.released, false)
      assert.equal(state.configured, id === A)
      for (const table of [
        'public.letters',
        'public.memories',
        'public.media_assets',
        'storage.objects',
      ]) {
        assert.equal((await db.query(`select * from ${table}`)).rows.length, 0, table)
        if (table !== 'public.letters') {
          assert.equal(
            (await db.query(`delete from ${table} returning *`)).rows.length,
            0,
            table,
          )
        }
      }
      await assert.rejects(
        db.exec(
          `insert into public.memories(user_id,title,body,occurred_on) values ('${id}','blocked','','2026-10-13')`,
        ),
        /row-level security/,
      )
      await assert.rejects(
        db.exec(
          `update public.birthday_settings set reveal_at=now() - interval '1 day'`,
        ),
        /permission denied/,
      )
    }

    // One microsecond before release remains locked, in the same transaction.
    await db.exec(`reset role; begin;
      update public.birthday_settings set reveal_at=now() + interval '1 microsecond'
      where user_id='${A}';`)
    await asUser(A)
    assert.equal(
      (await db.query('select public.get_birthday_release_state() as s')).rows[0].s
        .released,
      false,
    )
    assert.equal((await db.query('select * from public.letters')).rows.length, 0)
    await db.exec('rollback;')

    // Canonical instants do not change when the display timezone crosses midnight.
    for (const timezone of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
      await db.exec(`reset role; begin;
        update public.birthday_settings set reveal_at=now() - interval '1 second',
          timezone='${timezone}' where user_id='${A}';`)
      await asUser(A)
      const state = (await db.query('select public.get_birthday_release_state() as s'))
        .rows[0].s
      assert.equal(state.released, true)
      assert.equal(state.timezone, timezone)
      assert.equal((await db.query('select * from public.letters')).rows.length, 1)
      await db.exec('rollback;')
    }

    // Exact boundary uses the same transaction timestamp as birthday_released.
    await db.exec(`reset role; begin;
      update public.birthday_settings set reveal_at=now() where user_id='${A}';`)
    await asUser(A)
    assert.equal(
      (await db.query('select public.get_birthday_release_state() as s')).rows[0].s
        .released,
      true,
    )
    for (const table of [
      'public.letters',
      'public.memories',
      'public.media_assets',
      'storage.objects',
    ]) {
      assert.equal((await db.query(`select * from ${table}`)).rows.length, 1, table)
    }
    await db.exec('commit;')
    await assert.rejects(
      db.exec(`update public.letters set body='recipient overwrite'`),
      /permission denied/,
    )

    await db.exec(
      `reset role; update public.birthday_settings set reveal_at=now() - interval '1 day' where user_id='${B}';`,
    )
    await asUser(B)
    for (const table of [
      'public.letters',
      'public.memories',
      'public.media_assets',
      'storage.objects',
    ]) {
      assert.equal((await db.query(`select * from ${table}`)).rows.length, 0, table)
    }
    await assert.rejects(
      db.exec(
        `insert into public.memories(user_id,title,body,occurred_on,media_asset_id) values ('${B}','foreign','','2026-10-13','${ASSET}')`,
      ),
      /foreign key/,
    )
    assert.equal(
      (
        await db.query(
          `update public.memories set media_asset_id=null where id='${MEMORY}' returning id`,
        )
      ).rows.length,
      0,
    )
    assert.equal(
      (await db.query(`delete from storage.objects where name='${PATH}' returning id`))
        .rows.length,
      0,
    )

    await asUser(A)
    // Same request ID does not overwrite a committed memory or its attachment.
    await db.exec(`insert into public.memories(id,user_id,title,body,occurred_on)
      values ('${MEMORY}','${A}','retry payload','','2026-10-13') on conflict(id) do nothing;`)
    assert.deepEqual(
      (
        await db.query(
          `select title,media_asset_id from public.memories where id='${MEMORY}'`,
        )
      ).rows[0],
      {
        title: 'SQL fixture',
        media_asset_id: ASSET,
      },
    )
    // Storage fixture removal must precede removing the metadata used by RLS.
    assert.equal(
      (await db.query(`delete from storage.objects where name='${PATH}' returning id`))
        .rows.length,
      1,
    )
    assert.equal(
      (
        await db.query(
          `delete from public.media_assets where id='${ASSET}' returning id`,
        )
      ).rows.length,
      1,
    )
    assert.deepEqual(
      (
        await db.query(
          `select user_id,media_asset_id from public.memories where id='${MEMORY}'`,
        )
      ).rows[0],
      {
        user_id: A,
        media_asset_id: null,
      },
    )
    assert.equal(
      (await db.query(`delete from public.memories where id='${MEMORY}' returning id`))
        .rows.length,
      1,
    )

    await db.exec(`reset role; set role anon; set request.jwt.claim.sub='';`)
    await assert.rejects(
      db.query('select public.get_birthday_release_state()'),
      /permission denied/,
    )
    for (const table of [
      'public.letters',
      'public.memories',
      'public.media_assets',
      'storage.objects',
    ]) {
      await assert.rejects(db.query(`select * from ${table}`), /permission denied/)
    }
  } finally {
    await db.close()
  }
})
