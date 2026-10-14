-- Trusted setup template only. Do not run this file unchanged and do not commit
-- an edited copy. Run the edited statements once in the Supabase SQL editor as a
-- project owner/service-role process, using the intended provisioned user's UUID.
-- This file contains no real account identifier, date, or personal content.

begin;

do $$
declare
  target_user uuid := null; -- replace with the intended auth.users.id
  release_at timestamptz := null; -- replace with the canonical instant, including offset
  target_timezone text := null; -- replace with the explicitly selected IANA timezone
  letter_title text := ''; -- prepare the intended title outside Git
  letter_body text := ''; -- prepare the intended plain-text letter outside Git
  letter_author text := '';
  letter_subtitle text := '';
  target_letter uuid;
begin
  if target_user is null or release_at is null or target_timezone is null
     or char_length(trim(letter_title)) = 0 or char_length(letter_body) = 0 then
    raise exception 'Replace the trusted birthday setup values before running this template';
  end if;

  insert into public.birthday_settings(user_id, reveal_at, timezone)
    values (target_user, release_at, target_timezone)
  on conflict (user_id) do update
    set reveal_at = excluded.reveal_at, timezone = excluded.timezone;

  select id into target_letter
  from public.letters
  where user_id = target_user
  order by created_at
  limit 1;

  if target_letter is null then
    insert into public.letters(user_id, title, body, author, subtitle)
      values (target_user, letter_title, letter_body, letter_author, letter_subtitle);
  else
    update public.letters
    set title = letter_title,
        body = letter_body,
        author = letter_author,
        subtitle = letter_subtitle,
        unlock_at = null,
        completed_at = null
    where id = target_letter and user_id = target_user;
  end if;
end;
$$;

commit;
