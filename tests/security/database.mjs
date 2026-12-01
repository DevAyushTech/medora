// Real PostgreSQL engine (WASM), with minimal Supabase schema fixtures.
// This is NOT a hosted Supabase Auth, PostgREST, or Storage API test.
import assert from 'node:assert/strict'
import test from 'node:test'
import { testDatabase } from '../support/database.mjs'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'
const Q = '44444444-4444-4444-8444-444444444444'
const P = '55555555-5555-4555-8555-555555555555'
const E = '66666666-6666-4666-8666-666666666666'
const S = '77777777-7777-4777-8777-777777777777'
const T = '88888888-8888-4888-8888-888888888888'
const BIRTHDAY = '99999999-9999-4999-8999-999999999999'
const LETTER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const MEMORY = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ASSET = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const OBJECT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const ASSET_PATH = `${A}/${ASSET}.jpg`
const REQUEST = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const REQUEST_TWO = 'ffffffff-ffff-4fff-8fff-ffffffffffff'

test('migrations, ownership, atomic reviews, answer privacy and historical scoring in PostgreSQL', async () => {
  const db = await testDatabase()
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
    await db.exec(`insert into auth.users(id) values ('${A}'),('${B}');`)
    const asUser = async (id) =>
      db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${id}';`)
    await db.exec(`insert into public.subjects(id,user_id,name) values('${S}','${A}','Disposable subject');
      insert into public.topics(id,user_id,subject_id,title) values('${T}','${A}','${S}','Disposable topic');
      insert into public.flashcards(id,user_id,front,back,subject_id,topic_id) values('${C}','${A}','Fixture prompt','Fixture answer','${S}','${T}');
      insert into public.quizzes(id,user_id,title) values('${Q}','${A}','Fixture quiz');
      insert into public.quiz_questions(id,user_id,quiz_id,prompt,options,correct_index,correct_indices) values('${P}','${A}','${Q}','Fixture question','["A","B"]',0,'{0}');
      insert into public.birthday_settings(id,user_id,reveal_at,timezone) values('${BIRTHDAY}','${A}','2099-01-01T00:00:00Z','UTC');
      insert into public.letters(id,user_id,title,body,author,subtitle) values('${LETTER}','${A}','Fixture letter','Fixture private letter body','Fixture author','Fixture subtitle');
      insert into public.media_assets(id,user_id,purpose,extension,storage_path) values('${ASSET}','${A}','personal','jpg','${ASSET_PATH}');
      insert into public.memories(id,user_id,title,body,occurred_on,media_asset_id) values('${MEMORY}','${A}','Fixture memory','Fixture private caption','2030-01-01','${ASSET}');
      insert into storage.objects(id,bucket_id,owner_id,name) values('${OBJECT}','private-media','${A}','${ASSET_PATH}');`)
    await db.exec(
      `insert into public.tutor_access(user_id,enabled) values('${A}',true);`,
    )
    await db.exec('set role service_role;')
    assert.equal(
      (
        await db.query(
          `select public.reserve_tutor_request('${A}','${REQUEST}',100,2,2)`,
        )
      ).rows[0].reserve_tutor_request,
      'accepted',
    )
    assert.equal(
      (
        await db.query(
          `select public.reserve_tutor_request('${A}','${REQUEST_TWO}',100,2,2)`,
        )
      ).rows[0].reserve_tutor_request,
      'busy',
    )
    await db.query(
      `select public.finish_tutor_request('${A}','${REQUEST}','succeeded',20,3,4)`,
    )
    assert.equal(
      (
        await db.query(
          `select public.reserve_tutor_request('${B}','${REQUEST_TWO}',100,2,2)`,
        )
      ).rows[0].reserve_tutor_request,
      'not_enabled',
    )
    await asUser(A)
    await assert.rejects(
      db.exec(`update public.flashcards set repetition=999 where id='${C}'`),
      /permission denied/,
    )
    await asUser(B)
    for (const table of [
      'flashcards',
      'quizzes',
      'quiz_questions',
      'review_events',
      'quiz_responses',
    ]) {
      assert.equal(
        (await db.query(`select * from public.${table}`)).rows.length,
        0,
        table,
      )
    }
    await assert.rejects(
      db.exec(
        `insert into public.flashcards(user_id,front,back) values('${A}','x','y')`,
      ),
      /row-level security/,
    )
    await assert.rejects(
      db.exec(
        `insert into public.flashcards(user_id,front,back,subject_id) values('${B}','x','y','${S}')`,
      ),
      /foreign key/,
    )
    await asUser(A)
    assert.equal((await db.query('select * from public.letters')).rows.length, 0)
    assert.equal((await db.query('select * from public.memories')).rows.length, 0)
    assert.equal((await db.query('select * from public.media_assets')).rows.length, 0)
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
    const lockedState = (
      await db.query('select public.get_birthday_release_state() as state')
    ).rows[0].state
    assert.equal(lockedState.released, false)
    assert.equal(lockedState.configured, true)
    await assert.rejects(
      db.exec(
        `update public.birthday_settings set reveal_at='2000-01-01T00:00:00Z' where id='${BIRTHDAY}'`,
      ),
      /permission denied/,
    )
    await asUser(B)
    await assert.rejects(
      db.exec(`select public.record_flashcard_review('${C}','${E}','${S}','good',0)`),
      /Card unavailable/,
    )
    assert.equal(
      (
        await db.query(
          `update public.quizzes set title='forbidden' where id='${Q}' returning id`,
        )
      ).rows.length,
      0,
    )
    assert.equal(
      (await db.query(`delete from public.flashcards where id='${C}' returning id`))
        .rows.length,
      0,
    )
    await asUser(A)
    const review = `select public.record_flashcard_review('${C}','${E}','${S}','good',0)`
    await db.query(review)
    await db.query(review)
    assert.equal((await db.query('select * from public.review_events')).rows.length, 1)
    assert.equal(
      (await db.query('select repetition from public.flashcards')).rows[0].repetition,
      1,
    )
    await assert.rejects(
      db.query(`select public.record_flashcard_review('${C}','${E}','${S}','easy',0)`),
      /Retry mismatch/,
    )
    await assert.rejects(
      db.exec(`delete from public.review_events`),
      /permission denied/,
    )
    const attempt = (
      await db.query(`select public.start_quiz_attempt('${Q}','${E}') as a`)
    ).rows[0].a
    assert.equal(attempt.questions.length, 1)
    assert.equal('correct_indices' in attempt.questions[0], false)
    assert.equal('explanation' in attempt.questions[0], false)
    assert.equal(
      (await db.query(`select * from public.quiz_questions where quiz_id='${Q}'`)).rows
        .length,
      0,
    )
    await assert.rejects(
      db.query(`select question_snapshot from public.quiz_attempts`),
      /permission denied/,
    )
    await assert.rejects(
      db.exec(`update public.quiz_attempts set score=100`),
      /permission denied/,
    )
    await db.exec(
      `reset role; update public.birthday_settings set reveal_at='2000-01-01T00:00:00Z' where id='${BIRTHDAY}';`,
    )
    await asUser(A)
    const releasedState = (
      await db.query('select public.get_birthday_release_state() as state')
    ).rows[0].state
    assert.equal(releasedState.released, true)
    assert.equal((await db.query('select * from public.letters')).rows.length, 1)
    assert.equal((await db.query('select * from public.memories')).rows.length, 1)
    assert.equal((await db.query('select * from public.media_assets')).rows.length, 1)
    assert.equal((await db.query('select * from storage.objects')).rows.length, 1)
    await asUser(B)
    assert.equal((await db.query('select * from public.letters')).rows.length, 0)
    assert.equal((await db.query('select * from public.memories')).rows.length, 0)
    assert.equal((await db.query('select * from public.media_assets')).rows.length, 0)
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
    await assert.rejects(
      db.query(`select public.get_quiz_attempt('${E}')`),
      /Attempt unavailable/,
    )
    await assert.rejects(
      db.query(`select public.submit_quiz_attempt('${E}','{}')`),
      /Attempt unavailable/,
    )
    await asUser(A)
    await assert.rejects(
      db.query(`select public.save_quiz_answers('${E}','{"${P}":[5]}',0)`),
      /Invalid option/,
    )
    await db.query(`select public.save_quiz_answers('${E}','{"${P}":[0]}',0)`)
    const result = (
      await db.query(`select public.submit_quiz_attempt('${E}','{"${P}":[0]}') as a`)
    ).rows[0].a
    assert.equal(result.percentage, 1)
    const retry = (
      await db.query(`select public.submit_quiz_attempt('${E}','{}') as a`)
    ).rows[0].a
    assert.equal(retry.percentage, 1)
    assert.equal((await db.query('select * from public.quiz_responses')).rows.length, 1)
    await db.exec(
      `update public.quiz_questions set prompt='Edited', correct_indices='{1}' where id='${P}'; delete from public.quiz_questions where id='${P}'; delete from public.quizzes where id='${Q}';`,
    )
    const historical = (await db.query(`select public.get_quiz_attempt('${E}') as a`))
      .rows[0].a
    assert.equal(historical.questions[0].prompt, 'Fixture question')
    assert.equal(historical.percentage, 1)
    assert.equal((await db.query('select * from public.quiz_responses')).rows.length, 1)
    await db.exec(`delete from public.flashcards where id='${C}'`)
    assert.equal((await db.query('select * from public.review_events')).rows.length, 1)
    await db.exec(`reset role; set role anon; set request.jwt.claim.sub='';`)
    await assert.rejects(
      db.query(`select public.get_quiz_attempt('${E}')`),
      /permission denied/,
    )
    await assert.rejects(db.query('select * from public.letters'), /permission denied/)
    await assert.rejects(
      db.query('select public.get_birthday_release_state()'),
      /permission denied/,
    )
    await assert.rejects(
      db.query('select * from public.tutor_usage_daily'),
      /permission denied/,
    )
    await assert.rejects(
      db.query(`select public.reserve_tutor_request('${A}','${REQUEST_TWO}',100,2,2)`),
      /permission denied/,
    )
  } finally {
    await db.close()
  }
})
