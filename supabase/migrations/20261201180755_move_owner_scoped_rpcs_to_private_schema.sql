-- Keep the client-facing RPC names in public, but move privileged implementations
-- into the non-exposed medora_private schema. Public wrappers are invoker-only.
grant usage on schema medora_private to authenticated;

alter function public.duplicate_quiz(uuid, uuid) set schema medora_private;
alter function public.get_quiz_attempt(uuid) set schema medora_private;
alter function public.record_flashcard_review(uuid, uuid, uuid, text, integer) set schema medora_private;
alter function public.save_quiz_answers(uuid, jsonb, integer) set schema medora_private;
alter function public.start_quiz_attempt(uuid, uuid) set schema medora_private;
alter function public.submit_quiz_attempt(uuid, jsonb) set schema medora_private;

revoke all on function medora_private.duplicate_quiz(uuid, uuid) from public, anon;
revoke all on function medora_private.get_quiz_attempt(uuid) from public, anon;
revoke all on function medora_private.record_flashcard_review(uuid, uuid, uuid, text, integer) from public, anon;
revoke all on function medora_private.save_quiz_answers(uuid, jsonb, integer) from public, anon;
revoke all on function medora_private.start_quiz_attempt(uuid, uuid) from public, anon;
revoke all on function medora_private.submit_quiz_attempt(uuid, jsonb) from public, anon;

grant execute on function medora_private.duplicate_quiz(uuid, uuid) to authenticated;
grant execute on function medora_private.get_quiz_attempt(uuid) to authenticated;
grant execute on function medora_private.record_flashcard_review(uuid, uuid, uuid, text, integer) to authenticated;
grant execute on function medora_private.save_quiz_answers(uuid, jsonb, integer) to authenticated;
grant execute on function medora_private.start_quiz_attempt(uuid, uuid) to authenticated;
grant execute on function medora_private.submit_quiz_attempt(uuid, jsonb) to authenticated;

create function public.duplicate_quiz(target_quiz uuid, request_id uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select medora_private.duplicate_quiz(target_quiz, request_id); $$;

create function public.get_quiz_attempt(target_attempt uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select medora_private.get_quiz_attempt(target_attempt); $$;

create function public.record_flashcard_review(
  target_card uuid, event_key uuid, review_session uuid,
  review_outcome text, expected_version integer
)
returns public.review_events language sql security invoker set search_path = ''
as $$ select medora_private.record_flashcard_review(
  target_card, event_key, review_session, review_outcome, expected_version
); $$;

create function public.save_quiz_answers(target_attempt uuid, answers jsonb, expected_version integer)
returns integer language sql security invoker set search_path = ''
as $$ select medora_private.save_quiz_answers(target_attempt, answers, expected_version); $$;

create function public.start_quiz_attempt(target_quiz uuid, request_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select medora_private.start_quiz_attempt(target_quiz, request_id); $$;

create function public.submit_quiz_attempt(target_attempt uuid, answers jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select medora_private.submit_quiz_attempt(target_attempt, answers); $$;

revoke all on function public.duplicate_quiz(uuid, uuid) from public, anon;
revoke all on function public.get_quiz_attempt(uuid) from public, anon;
revoke all on function public.record_flashcard_review(uuid, uuid, uuid, text, integer) from public, anon;
revoke all on function public.save_quiz_answers(uuid, jsonb, integer) from public, anon;
revoke all on function public.start_quiz_attempt(uuid, uuid) from public, anon;
revoke all on function public.submit_quiz_attempt(uuid, jsonb) from public, anon;

grant execute on function public.duplicate_quiz(uuid, uuid) to authenticated;
grant execute on function public.get_quiz_attempt(uuid) to authenticated;
grant execute on function public.record_flashcard_review(uuid, uuid, uuid, text, integer) to authenticated;
grant execute on function public.save_quiz_answers(uuid, jsonb, integer) to authenticated;
grant execute on function public.start_quiz_attempt(uuid, uuid) to authenticated;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;