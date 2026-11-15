// Genuine PostgreSQL policy checks with synthetic identities, not hosted API tests.
import assert from 'node:assert/strict'
import test from 'node:test'
import { testDatabase } from '../support/database.mjs'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const SUBJECT = '33333333-3333-4333-8333-333333333333'
const TOPIC = '44444444-4444-4444-8444-444444444444'
const CARD = '55555555-5555-4555-8555-555555555555'
const QUIZ = '66666666-6666-4666-8666-666666666666'
const QUESTION = '77777777-7777-4777-8777-777777777777'
const ATTEMPT = '88888888-8888-4888-8888-888888888888'
const EVENT = '99999999-9999-4999-8999-999999999999'
const ASSET = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const PATH = `${A}/${ASSET}.png`
const COUPLE_SPACE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const COUPLE_MEMORY = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const COUPLE_HEART = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const COUPLE_COUNTDOWN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'

// Public table inventory is asserted against pg_catalog so new tables cannot be
// silently omitted from the isolation audit. Column grants matter as well as RLS.
const tables = {
  profiles: { owner: 'id', patch: "display_name='Updated fixture'", delete: false },
  user_preferences: { patch: "timezone='UTC'" },
  subjects: { patch: "description='Updated fixture'" },
  topics: { patch: "status='in_progress'" },
  study_tasks: { patch: "status='completed'" },
  private_notes: { patch: "body='Updated fixture'" },
  flashcards: { patch: "front='Updated fixture'" },
  review_events: {},
  quizzes: { patch: "description='Updated fixture'" },
  quiz_questions: { patch: "explanation='Updated fixture'" },
  quiz_attempts: {},
  quiz_responses: {},
  birthday_settings: {},
  letters: {},
  memories: { patch: "body='Updated fixture'" },
  media_assets: { patch: "extension='png'" },
  tutor_access: {},
  tutor_usage_daily: { serverOnly: true },
  tutor_requests: { serverOnly: true },
  couple_spaces: { owner: 'created_by', shared: true },
  couple_space_members: { owner: 'user_id' },
  couple_memories: { owner: 'author_id', shared: true },
  couple_hearts: { owner: 'sender_id', shared: true },
  couple_countdowns: {
    owner: 'created_by',
    patch: "title='Updated countdown'",
    shared: true,
  },
}

// Only client-supported inserts. Derived histories/settings are tested as denied.
const inserts = [
  ['subjects', 'name', "'Additional fixture'"],
  ['topics', 'subject_id,title', `'${SUBJECT}','Additional fixture'`],
  ['study_tasks', 'subject_id,topic_id,title', `'${SUBJECT}','${TOPIC}','Fixture'`],
  ['private_notes', 'subject_id,title,body', `'${SUBJECT}','Fixture','Disposable'`],
  ['flashcards', 'subject_id,topic_id,front,back', `'${SUBJECT}','${TOPIC}','Q','A'`],
  ['quizzes', 'subject_id,title', `'${SUBJECT}','Fixture'`],
  [
    'quiz_questions',
    'quiz_id,topic_id,prompt,options,correct_index,correct_indices',
    `'${QUIZ}','${TOPIC}','Fixture','["A","B"]',0,'{0}'`,
  ],
  [
    'memories',
    'title,body,occurred_on,media_asset_id',
    `'Fixture','','2026-01-01','${ASSET}'`,
  ],
  [
    'media_assets',
    'purpose,extension,storage_path',
    `'study','png','${A}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png'`,
  ],
]

test('every private table: RLS, grants, A/B/anonymous isolation and immutable ownership', async () => {
  const db = await testDatabase()
  const asUser = (id) =>
    db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${id}';`)
  try {
    const catalog = await db.query(`select c.relname, c.relrowsecurity
      from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r' order by c.relname`)
    assert.deepEqual(
      catalog.rows.map((row) => row.relname),
      Object.keys(tables).sort(),
    )
    for (const row of catalog.rows) assert.equal(row.relrowsecurity, true, row.relname)

    await db.exec(`
      insert into auth.users(id) values ('${A}'),('${B}');
      insert into public.subjects(id,user_id,name) values('${SUBJECT}','${A}','Fixture subject');
      insert into public.topics(id,user_id,subject_id,title) values('${TOPIC}','${A}','${SUBJECT}','Fixture topic');
      insert into public.study_tasks(user_id,subject_id,topic_id,title) values('${A}','${SUBJECT}','${TOPIC}','Fixture task');
      insert into public.private_notes(user_id,subject_id,title,body) values('${A}','${SUBJECT}','Fixture note','Disposable text');
      insert into public.flashcards(id,user_id,subject_id,topic_id,front,back) values('${CARD}','${A}','${SUBJECT}','${TOPIC}','Fixture Q','Fixture A');
      insert into public.quizzes(id,user_id,subject_id,title) values('${QUIZ}','${A}','${SUBJECT}','Fixture quiz');
      insert into public.quiz_questions(id,user_id,quiz_id,topic_id,prompt,options,correct_index,correct_indices)
        values('${QUESTION}','${A}','${QUIZ}','${TOPIC}','Fixture','["A","B"]',0,'{0}');
      insert into public.birthday_settings(user_id,reveal_at,timezone) values('${A}',now()-interval '1 day','UTC'),('${B}',now()-interval '1 day','UTC');
      insert into public.letters(user_id,title,body) values('${A}','Fixture letter','Disposable text');
      insert into public.media_assets(id,user_id,purpose,extension,storage_path) values('${ASSET}','${A}','personal','png','${PATH}');
      insert into public.memories(user_id,title,body,occurred_on,media_asset_id) values('${A}','Fixture memory','','2026-01-01','${ASSET}');
      insert into public.tutor_access(user_id,enabled) values('${A}',true);
      insert into public.tutor_usage_daily(user_id,usage_date) values('${A}',current_date);
      insert into public.tutor_requests(user_id,request_id) values('${A}','${EVENT}');
      insert into public.couple_spaces(id,name,created_by) values('${COUPLE_SPACE}','Fixture couple space','${A}');
      insert into public.couple_space_members(space_id,user_id,role) values('${COUPLE_SPACE}','${A}','owner'),('${COUPLE_SPACE}','${B}','member');
      insert into public.couple_memories(id,space_id,author_id,title,occurred_on) values('${COUPLE_MEMORY}','${COUPLE_SPACE}','${A}','Fixture shared memory','2030-01-01');
      insert into public.couple_hearts(id,space_id,sender_id) values('${COUPLE_HEART}','${COUPLE_SPACE}','${A}');
      insert into public.couple_countdowns(id,space_id,created_by,title,target_at,timezone) values('${COUPLE_COUNTDOWN}','${COUPLE_SPACE}','${A}','Fixture countdown','2030-02-01T12:00:00Z','Asia/Kolkata');
    `)
    await asUser(A)
    await db.query(
      `select public.record_flashcard_review('${CARD}','${EVENT}','${EVENT}','good',0)`,
    )
    await db.query(`select public.start_quiz_attempt('${QUIZ}','${ATTEMPT}')`)
    await db.query(
      `select public.submit_quiz_attempt('${ATTEMPT}','{"${QUESTION}":[0]}')`,
    )

    for (const [table, spec] of Object.entries(tables)) {
      const owner = spec.owner ?? 'user_id'
      const where = `${owner}='${A}'`
      await asUser(A)
      if (spec.serverOnly) {
        await assert.rejects(
          db.query(`select ${owner} from public.${table}`),
          /permission denied/,
          table,
        )
      } else {
        assert.equal(
          (await db.query(`select ${owner} from public.${table} where ${where}`)).rows
            .length,
          1,
          `${table}: A reads own row`,
        )
      }

      await asUser(B)
      if (spec.serverOnly) {
        await assert.rejects(
          db.query(`select ${owner} from public.${table}`),
          /permission denied/,
          table,
        )
      } else {
        assert.equal(
          (await db.query(`select ${owner} from public.${table} where ${where}`)).rows
            .length,
          spec.shared ? 1 : 0,
          spec.shared
            ? `${table}: B can read shared couple data`
            : `${table}: B cannot read A`,
        )
      }
      if (spec.patch) {
        assert.equal(
          (
            await db.query(
              `update public.${table} set ${spec.patch} where ${where} returning ${owner}`,
            )
          ).rows.length,
          0,
          `${table}: B cannot modify A`,
        )
      } else {
        await assert.rejects(
          db.query(`update public.${table} set ${owner}='${B}' where ${where}`),
          /permission denied/,
          table,
        )
      }
      if (spec.patch && spec.delete !== false) {
        assert.equal(
          (
            await db.query(
              `delete from public.${table} where ${where} returning ${owner}`,
            )
          ).rows.length,
          0,
          `${table}: B cannot delete A`,
        )
      } else {
        await assert.rejects(
          db.query(`delete from public.${table} where ${where}`),
          /permission denied/,
          table,
        )
      }

      await asUser(A)
      await assert.rejects(
        db.query(`update public.${table} set ${owner}='${B}' where ${where}`),
        /row-level security|permission denied/,
        `${table}: ownership cannot be reassigned`,
      )
      if (spec.patch) {
        assert.equal(
          (
            await db.query(
              `update public.${table} set ${spec.patch} where ${where} returning ${owner}`,
            )
          ).rows.length,
          1,
          `${table}: A can update allowed fields`,
        )
        if (spec.delete !== false) {
          await db.exec('begin;')
          try {
            assert.equal(
              (
                await db.query(
                  `delete from public.${table} where ${where} returning ${owner}`,
                )
              ).rows.length,
              1,
              `${table}: A can delete own row`,
            )
          } finally {
            await db.exec('rollback;')
          }
        }
      }

      await db.exec("reset role; set role anon; set request.jwt.claim.sub='';")
      await assert.rejects(
        db.query(`select ${owner} from public.${table}`),
        /permission denied/,
        `${table}: anonymous denied`,
      )
    }

    for (const [table, columns, values] of inserts) {
      await asUser(A)
      await db.exec('begin;')
      try {
        assert.equal(
          (
            await db.query(
              `insert into public.${table}(user_id,${columns}) values('${A}',${values}) returning user_id`,
            )
          ).rows.length,
          1,
          `${table}: permitted own insert`,
        )
      } finally {
        await db.exec('rollback;')
      }
      await asUser(B)
      await assert.rejects(
        db.query(
          `insert into public.${table}(user_id,${columns}) values('${A}',${values})`,
        ),
        /row-level security/,
        `${table}: forged ownership denied`,
      )
      if (!['subjects', 'media_assets'].includes(table)) {
        await assert.rejects(
          db.query(
            `insert into public.${table}(user_id,${columns}) values('${B}',${values})`,
          ),
          /foreign key/,
          `${table}: cross-owner parent denied`,
        )
      }
    }

    // Provisioned preferences are user-owned, but cannot be reassigned or forged.
    await asUser(B)
    await assert.rejects(
      db.query(`insert into public.user_preferences(user_id) values('${A}')`),
      /row-level security/,
    )
    for (const table of [
      'profiles',
      'review_events',
      'quiz_attempts',
      'quiz_responses',
      'birthday_settings',
      'letters',
      'tutor_access',
      'tutor_usage_daily',
      'tutor_requests',
    ]) {
      await assert.rejects(
        db.exec(`insert into public.${table} default values`),
        /permission denied/,
        `${table}: direct insert denied`,
      )
    }

    // Executable security-definer functions are never available to anon. Only
    // service_role may reserve/finalize tutor usage, even for the caller's UUID.
    await db.exec('reset role;')
    const functions = await db.query(`select p.oid, p.proname,
      has_function_privilege('anon', p.oid, 'execute') as anon_execute
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','medora_private') and p.prosecdef`)
    for (const fn of functions.rows) assert.equal(fn.anon_execute, false, fn.proname)
    await asUser(A)
    await assert.rejects(
      db.query(`select public.reserve_tutor_request('${A}','${EVENT}',100,20,3)`),
      /permission denied/,
    )
    await assert.rejects(
      db.query(
        `select public.finish_tutor_request('${A}','${EVENT}','succeeded',0,0,0)`,
      ),
      /permission denied/,
    )
  } finally {
    await db.close()
  }
})
