-- Stage 5. Apply to a disposable project first. No real content is seeded.
-- Existing tables are extended; all privileged RPCs explicitly bind auth.uid().
create schema if not exists medora_private;
revoke all on schema medora_private from public, anon, authenticated;

alter table public.flashcards
  add column subject_id uuid,
  add column tags text[] not null default '{}',
  add column flagged boolean not null default false,
  add column repetition integer not null default 0 check (repetition between 0 and 10000),
  add column ease_factor numeric(4,2) not null default 2.50 check (ease_factor between 1.30 and 3.50),
  add column next_review_date date,
  add column last_reviewed_at timestamptz,
  add column review_version integer not null default 0 check (review_version >= 0);
update public.flashcards c set subject_id = t.subject_id from public.topics t
  where c.topic_id = t.id and c.user_id = t.user_id;
update public.flashcards c set next_review_date = (c.due_at at time zone coalesce(p.timezone, 'UTC'))::date
  from public.user_preferences p where p.user_id = c.user_id;
update public.flashcards set next_review_date = due_at::date where next_review_date is null;
alter table public.flashcards
  add constraint flashcards_subject_owner_fk foreign key (user_id, subject_id) references public.subjects(user_id, id) on delete cascade,
  add constraint flashcards_topic_subject_fk foreign key (user_id, topic_id, subject_id) references public.topics(user_id, id, subject_id) on delete cascade,
  add constraint flashcards_topic_requires_subject check (topic_id is null or subject_id is not null),
  add constraint flashcards_tags_bounded check (cardinality(tags) <= 30),
  alter column next_review_date set not null,
  alter column next_review_date set default current_date;

alter table public.review_events
  add column client_event_id uuid not null default gen_random_uuid(),
  add column session_id uuid,
  add column reviewed_on date,
  add column previous_interval_days integer check (previous_interval_days >= 0),
  add column next_interval_days integer check (next_interval_days between 1 and 36500),
  add column next_review_date date,
  add column next_repetition integer,
  add column next_ease_factor numeric(4,2),
  add constraint review_events_retry_key unique (user_id, client_event_id);
-- Keep events if a card is removed; the former card UUID is a historical identifier.
alter table public.review_events drop constraint review_events_user_id_flashcard_id_fkey;
create index flashcards_due_calendar_idx on public.flashcards(user_id, next_review_date) where not archived;
create index review_events_session_idx on public.review_events(user_id, session_id);
create index review_events_day_idx on public.review_events(user_id, reviewed_on);

alter table public.quizzes
  add column description text not null default '' check (char_length(description) <= 2000),
  add column pass_threshold numeric(5,4) not null default 0.60 check (pass_threshold between 0 and 1);
alter table public.quiz_questions
  add column question_type text not null default 'single_choice' check (question_type in ('single_choice', 'multiple_select', 'true_false')),
  add column correct_indices smallint[] not null default '{}',
  add column marks numeric(6,2) not null default 1 check (marks > 0 and marks <= 1000),
  add column position integer not null default 0 check (position >= 0);
update public.quiz_questions set correct_indices = array[correct_index];
alter table public.quiz_questions add constraint quiz_correct_nonempty check (cardinality(correct_indices) between 1 and 8);
create index quiz_question_order_idx on public.quiz_questions(user_id, quiz_id, position, id);

-- Snapshot is never granted to the browser, including while taking a quiz.
alter table public.quiz_attempts
  add column started_at timestamptz not null default now(),
  add column score numeric(10,2),
  add column max_score numeric(10,2),
  add column percentage numeric(7,4) check (percentage between 0 and 1),
  add column passed boolean,
  add column quiz_title text not null default '',
  add column threshold_snapshot numeric(5,4),
  add column question_snapshot jsonb not null default '[]',
  add column draft_answers jsonb not null default '{}',
  add column answer_version integer not null default 0;
alter table public.quiz_attempts drop constraint quiz_attempts_user_id_quiz_id_fkey;
alter table public.quiz_attempts alter column quiz_id drop not null;
alter table public.quiz_attempts add constraint quiz_attempt_owner_fk foreign key (user_id, quiz_id)
  references public.quizzes(user_id, id) on delete set null (quiz_id);
-- Remove old relation to mutable questions. Snapshot responses belong to an attempt.
alter table public.quiz_responses drop constraint quiz_responses_user_id_question_id_quiz_id_fkey;
alter table public.quiz_responses drop constraint quiz_responses_user_id_attempt_id_quiz_id_fkey;
alter table public.quiz_responses alter column quiz_id drop not null;
alter table public.quiz_responses alter column selected_index drop not null;
alter table public.quiz_responses
  add constraint response_attempt_owner_fk foreign key (user_id, attempt_id) references public.quiz_attempts(user_id, id) on delete cascade,
  add column selected_indices smallint[] not null default '{}',
  add column prompt_snapshot text not null default '',
  add column options_snapshot jsonb not null default '[]',
  add column correct_indices_snapshot smallint[] not null default '{}',
  add column explanation_snapshot text not null default '',
  add column marks_snapshot numeric(6,2) not null default 1,
  add column position integer not null default 0,
  add column is_correct boolean not null default false,
  add column awarded_marks numeric(6,2) not null default 0;
create index quiz_attempts_recent_idx on public.quiz_attempts(user_id, completed_at desc);

create function medora_private.validate_revision_content() returns trigger
language plpgsql set search_path = '' as $$
declare option_value jsonb;
begin
  if tg_table_name = 'flashcards' then
    if exists(select 1 from unnest(new.tags) t where t is null or length(trim(t)) not between 1 and 40) then
      raise exception 'Invalid tags' using errcode = '22023';
    end if;
  else
    if jsonb_array_length(new.options) not between 2 and 8 then raise exception 'Invalid options' using errcode='22023'; end if;
    for option_value in select * from jsonb_array_elements(new.options) loop
      if jsonb_typeof(option_value) <> 'string' or length(trim(option_value #>> '{}')) not between 1 and 1000 then
        raise exception 'Invalid option text' using errcode='22023';
      end if;
    end loop;
    if exists(select 1 from unnest(new.correct_indices) i where i is null or i < 0 or i >= jsonb_array_length(new.options))
      or cardinality(new.correct_indices) <> (select count(distinct i) from unnest(new.correct_indices) i)
      or (new.question_type <> 'multiple_select' and cardinality(new.correct_indices) <> 1)
      or (new.question_type = 'true_false' and new.options <> '["True","False"]'::jsonb) then
      raise exception 'Invalid answer definition' using errcode='22023';
    end if;
    new.correct_index := new.correct_indices[1];
  end if;
  return new;
end;
$$;
create trigger validate_flashcard_content before insert or update on public.flashcards
  for each row execute function medora_private.validate_revision_content();
create trigger validate_quiz_content before insert or update on public.quiz_questions
  for each row execute function medora_private.validate_revision_content();

-- Histories and schedule state cannot be forged by direct client writes.
revoke all on public.flashcards, public.review_events, public.quiz_attempts, public.quiz_responses from public, anon, authenticated;
grant select, delete on public.flashcards to authenticated;
grant insert(user_id, front, back, subject_id, topic_id, tags, flagged) on public.flashcards to authenticated;
grant update(front, back, subject_id, topic_id, tags, flagged, archived) on public.flashcards to authenticated;
grant select on public.review_events, public.quiz_responses to authenticated;
grant select(id, user_id, quiz_id, created_at, updated_at, started_at, completed_at, score, max_score, percentage, passed, quiz_title) on public.quiz_attempts to authenticated;
grant select, insert, update, delete on public.quizzes, public.quiz_questions to authenticated;

-- Owner-author can edit their bank, but keys cannot be fetched from the bank during
-- an active attempt. Start/get RPCs return stripped snapshots until completion.
create function medora_private.quiz_is_active(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.quiz_attempts where user_id = auth.uid() and quiz_id = target and completed_at is null);
$$;
grant usage on schema medora_private to authenticated;
revoke all on function medora_private.quiz_is_active(uuid) from public, anon;
grant execute on function medora_private.quiz_is_active(uuid) to authenticated;
create policy questions_hide_active_keys on public.quiz_questions as restrictive
  for select to authenticated using (not medora_private.quiz_is_active(quiz_id));

create function public.record_flashcard_review(target_card uuid, event_key uuid, review_session uuid, review_outcome text, expected_version integer)
returns public.review_events language plpgsql security definer set search_path = '' as $$
declare c public.flashcards; e public.review_events; today date; zone text; interval_value integer; reps integer; ease numeric;
begin
  if auth.uid() is null or event_key is null or review_session is null or review_outcome is null or review_outcome not in ('again','hard','good','easy') then
    raise exception 'Invalid review request' using errcode='22023';
  end if;
  -- Serialize identical retry keys, even if a caller changes the target card.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || event_key::text, 0));
  select * into e from public.review_events where user_id=auth.uid() and client_event_id=event_key;
  if found then
    if e.flashcard_id <> target_card or e.outcome <> review_outcome or e.session_id <> review_session then raise exception 'Retry mismatch' using errcode='22023'; end if;
    return e;
  end if;
  select * into c from public.flashcards where id=target_card and user_id=auth.uid() and not archived for update;
  if not found then raise exception 'Card unavailable' using errcode='42501'; end if;
  if expected_version is null or c.review_version <> expected_version then raise exception 'Card changed; reload' using errcode='40001'; end if;
  select timezone into zone from public.user_preferences where user_id=auth.uid();
  today := (now() at time zone coalesce(zone,'UTC'))::date;
  ease := c.ease_factor; reps := least(10000,c.repetition+1);
  case review_outcome
    when 'again' then interval_value := 1; reps := 0; ease := ease-0.20;
    when 'hard' then interval_value := case when c.repetition=0 then 1 else greatest(1,round(c.interval_days*1.2)) end; ease := ease-0.15;
    when 'good' then interval_value := case when c.repetition=0 then 1 when c.repetition=1 then 6 else round(c.interval_days*ease) end;
    when 'easy' then interval_value := case when c.repetition=0 then 4 else round(greatest(1,c.interval_days)*ease*1.3) end; ease := ease+0.15;
  end case;
  interval_value := greatest(1,least(36500,interval_value)); ease := greatest(1.30,least(3.50,ease));
  update public.flashcards set repetition=reps, ease_factor=ease, interval_days=interval_value,
    next_review_date=today+interval_value, due_at=((today+interval_value)::timestamp at time zone coalesce(zone,'UTC')),
    last_reviewed_at=now(), review_version=review_version+1 where id=c.id and user_id=auth.uid();
  insert into public.review_events(user_id, flashcard_id, client_event_id, session_id, outcome, reviewed_at, reviewed_on,
    previous_interval_days, next_interval_days, next_review_date, next_repetition, next_ease_factor)
    values(auth.uid(),c.id,event_key,review_session,review_outcome,now(),today,c.interval_days,interval_value,today+interval_value,reps,ease)
    returning * into e;
  return e;
end;
$$;

create function public.get_quiz_attempt(target_attempt uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts; questions jsonb;
begin
  select * into a from public.quiz_attempts where id=target_attempt and user_id=auth.uid();
  if not found then raise exception 'Attempt unavailable' using errcode='42501'; end if;
  select coalesce(jsonb_agg(q - 'correct_indices' - 'correct_index' - 'explanation' order by ord), '[]')
    into questions from jsonb_array_elements(a.question_snapshot) with ordinality t(q,ord);
  return jsonb_build_object('id',a.id,'quiz_id',a.quiz_id,'title',a.quiz_title,'started_at',a.started_at,
    'completed_at',a.completed_at,'threshold',a.threshold_snapshot,'score',a.score,'max_score',a.max_score,
    'percentage',a.percentage,'passed',a.passed,'answers',a.draft_answers,'answer_version',a.answer_version,
    'questions',case when a.completed_at is null then questions else a.question_snapshot end,
    'responses',case when a.completed_at is null then '[]'::jsonb else
      coalesce((select jsonb_agg(to_jsonb(r) order by r.position) from public.quiz_responses r where r.attempt_id=a.id and r.user_id=auth.uid()), '[]'::jsonb) end);
end;
$$;

create function public.start_quiz_attempt(target_quiz uuid, request_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.quizzes; a public.quiz_attempts; snapshot jsonb;
begin
  if auth.uid() is null or request_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into q from public.quizzes where id=target_quiz and user_id=auth.uid() for update;
  if not found then raise exception 'Quiz unavailable' using errcode='42501'; end if;
  select * into a from public.quiz_attempts where id=request_id and user_id=auth.uid();
  if found then
    if a.quiz_id is distinct from target_quiz then raise exception 'Retry mismatch' using errcode='22023'; end if;
    return public.get_quiz_attempt(a.id);
  end if;
  select * into a from public.quiz_attempts where quiz_id=target_quiz and user_id=auth.uid() and completed_at is null order by created_at desc limit 1;
  if found then return public.get_quiz_attempt(a.id); end if;
  select jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options,'question_type',question_type,
    'correct_indices',correct_indices,'explanation',explanation,'marks',marks) order by position,id) into snapshot
    from public.quiz_questions where quiz_id=target_quiz and user_id=auth.uid();
  if snapshot is null or jsonb_array_length(snapshot) not between 1 and 200 then
    raise exception 'Quiz needs 1 to 200 valid questions' using errcode='22023';
  end if;
  insert into public.quiz_attempts(id,user_id,quiz_id,quiz_title,threshold_snapshot,question_snapshot)
    values(request_id,auth.uid(),target_quiz,q.title,q.pass_threshold,snapshot);
  return public.get_quiz_attempt(request_id);
end;
$$;

create function medora_private.validate_answers(snapshot jsonb, answers jsonb) returns void
language plpgsql set search_path = '' as $$
declare item record; q jsonb;
begin
  if answers is null or jsonb_typeof(answers) <> 'object' or octet_length(answers::text)>100000 then raise exception 'Invalid answers' using errcode='22023'; end if;
  for item in select * from jsonb_each(answers) loop
    select value into q from jsonb_array_elements(snapshot) where value->>'id'=item.key;
    if q is null then raise exception 'Unknown question' using errcode='22023'; end if;
    if jsonb_typeof(item.value) <> 'array' then raise exception 'Invalid answer' using errcode='22023'; end if;
    if jsonb_array_length(item.value)>jsonb_array_length(q->'options')
      or (q->>'question_type'<>'multiple_select' and jsonb_array_length(item.value)>1)
      or exists(select 1 from jsonb_array_elements_text(item.value) x where x !~ '^[0-7]$') then
      raise exception 'Invalid selection' using errcode='22023';
    end if;
    if exists(select 1 from jsonb_array_elements_text(item.value) x where x::integer>=jsonb_array_length(q->'options'))
      or jsonb_array_length(item.value)<>(select count(distinct x) from jsonb_array_elements_text(item.value) x) then
      raise exception 'Invalid option' using errcode='22023';
    end if;
  end loop;
end;
$$;

create function public.save_quiz_answers(target_attempt uuid, answers jsonb, expected_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts;
begin
  select * into a from public.quiz_attempts where id=target_attempt and user_id=auth.uid() for update;
  if not found or a.completed_at is not null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
  perform medora_private.validate_answers(a.question_snapshot,answers);
  if a.draft_answers=answers then return a.answer_version; end if;
  if expected_version is null or expected_version<>a.answer_version then raise exception 'Attempt changed; reload' using errcode='40001'; end if;
  update public.quiz_attempts set draft_answers=answers,answer_version=answer_version+1 where id=a.id;
  return a.answer_version+1;
end;
$$;

create function public.submit_quiz_attempt(target_attempt uuid, answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts; q jsonb; selected smallint[]; expected smallint[]; correct boolean;
  total numeric:=0; earned numeric:=0; weight numeric; position_value integer:=0;
begin
  select * into a from public.quiz_attempts where id=target_attempt and user_id=auth.uid() for update;
  if not found then raise exception 'Attempt unavailable' using errcode='42501'; end if;
  -- Lost response retries return the immutable first completion.
  if a.completed_at is not null then return public.get_quiz_attempt(a.id); end if;
  perform medora_private.validate_answers(a.question_snapshot,answers);
  for q in select * from jsonb_array_elements(a.question_snapshot) loop
    select coalesce(array_agg(x::smallint order by x::smallint),'{}') into selected from jsonb_array_elements_text(coalesce(answers->(q->>'id'),'[]')) x;
    select array_agg(x::smallint order by x::smallint) into expected from jsonb_array_elements_text(q->'correct_indices') x;
    correct := selected=expected; weight := (q->>'marks')::numeric;
    total:=total+weight; if correct then earned:=earned+weight; end if;
    insert into public.quiz_responses(user_id,quiz_id,attempt_id,question_id,selected_indices,prompt_snapshot,options_snapshot,
      correct_indices_snapshot,explanation_snapshot,marks_snapshot,position,is_correct,awarded_marks)
    values(auth.uid(),a.quiz_id,a.id,(q->>'id')::uuid,selected,q->>'prompt',q->'options',expected,q->>'explanation',weight,position_value,correct,case when correct then weight else 0 end);
    position_value:=position_value+1;
  end loop;
  if total<=0 then raise exception 'Empty quiz' using errcode='22023'; end if;
  update public.quiz_attempts set completed_at=now(),score=earned,max_score=total,percentage=earned/total,
    passed=earned/total>=threshold_snapshot,draft_answers=answers where id=a.id;
  return public.get_quiz_attempt(a.id);
end;
$$;

create function public.duplicate_quiz(target_quiz uuid, request_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare q public.quizzes;
begin
  if auth.uid() is null or request_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into q from public.quizzes where id=target_quiz and user_id=auth.uid() for update;
  if not found or medora_private.quiz_is_active(target_quiz) then raise exception 'Quiz unavailable during attempt' using errcode='42501'; end if;
  if exists(select 1 from public.quizzes where id=request_id and user_id=auth.uid()) then return request_id; end if;
  insert into public.quizzes(id,user_id,subject_id,title,description,source,pass_threshold)
    values(request_id,auth.uid(),q.subject_id,left(q.title,230)||' (copy)',q.description,q.source,q.pass_threshold);
  insert into public.quiz_questions(user_id,quiz_id,topic_id,question_type,prompt,options,correct_index,correct_indices,explanation,marks,position)
    select auth.uid(),request_id,topic_id,question_type,prompt,options,correct_index,correct_indices,explanation,marks,position
    from public.quiz_questions where quiz_id=target_quiz and user_id=auth.uid();
  return request_id;
end;
$$;

revoke all on all functions in schema medora_private from public, anon, authenticated;
grant execute on function medora_private.quiz_is_active(uuid) to authenticated;
revoke all on function public.record_flashcard_review(uuid,uuid,uuid,text,integer),
  public.get_quiz_attempt(uuid), public.start_quiz_attempt(uuid,uuid), public.save_quiz_answers(uuid,jsonb,integer),
  public.submit_quiz_attempt(uuid,jsonb), public.duplicate_quiz(uuid,uuid) from public, anon;
grant execute on function public.record_flashcard_review(uuid,uuid,uuid,text,integer),
  public.get_quiz_attempt(uuid), public.start_quiz_attempt(uuid,uuid), public.save_quiz_answers(uuid,jsonb,integer),
  public.submit_quiz_attempt(uuid,jsonb), public.duplicate_quiz(uuid,uuid) to authenticated;
