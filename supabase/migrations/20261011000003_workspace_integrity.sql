-- Repair inherited timestamp triggers and scope grants to actual supported actions.
-- No data is deleted. Quiz writes stay closed until a scored transaction exists.
drop trigger if exists review_events_updated_at on public.review_events;
drop trigger if exists quiz_responses_updated_at on public.quiz_responses;
revoke all on all tables in schema public from public, anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences, public.subjects,
  public.topics, public.study_tasks, public.private_notes, public.flashcards,
  public.quizzes, public.quiz_questions, public.memories, public.letters,
  public.birthday_settings, public.media_assets to authenticated;
grant select, insert on public.review_events to authenticated;
grant select on public.quiz_attempts, public.quiz_responses to authenticated;

-- Validate actual IANA names at the database boundary (not just in a select list).
create function public.validate_preference_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Invalid timezone' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger preferences_valid_timezone before insert or update on public.user_preferences
for each row execute function public.validate_preference_timezone();
revoke all on function public.validate_preference_timezone() from public, anon;

-- Reorder one complete active topic list atomically. Invoker rights preserve RLS.
create function public.reorder_topics(target_subject uuid, ordered_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare expected_count integer;
begin
  perform 1 from public.subjects where id = target_subject and user_id = auth.uid() for update;
  if not found then raise exception 'Subject unavailable' using errcode = '42501'; end if;
  select count(*) into expected_count from public.topics
    where subject_id = target_subject and user_id = auth.uid() and not archived;
  if ordered_ids is null or cardinality(ordered_ids) <> expected_count
     or (select count(distinct id) from unnest(ordered_ids) id) <> expected_count
     or (select count(*) from public.topics where subject_id = target_subject
       and user_id = auth.uid() and not archived and id = any(ordered_ids)) <> expected_count then
    raise exception 'Topic list changed; reload before reordering' using errcode = '22023';
  end if;
  update public.topics t set position = ordering.ordinality - 1
    from unnest(ordered_ids) with ordinality ordering(id, ordinality)
    where t.id = ordering.id and t.subject_id = target_subject and t.user_id = auth.uid();
end;
$$;
revoke all on function public.reorder_topics(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_topics(uuid, uuid[]) to authenticated;

-- Profile and preferences must either both save, or neither save.
create function public.save_workspace_preferences(
  new_display_name text, new_timezone text, new_date_format text, new_week_start integer
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.profiles set display_name = trim(new_display_name) where id = auth.uid();
  if not found then raise exception 'Profile unavailable' using errcode = '42501'; end if;
  update public.user_preferences set timezone = new_timezone,
    date_format = new_date_format, week_start = new_week_start where user_id = auth.uid();
  if not found then raise exception 'Preferences unavailable' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.save_workspace_preferences(text, text, text, integer) from public, anon;
grant execute on function public.save_workspace_preferences(text, text, text, integer) to authenticated;
