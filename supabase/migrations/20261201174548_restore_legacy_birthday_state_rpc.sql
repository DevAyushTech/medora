-- Keep the legacy own-account state endpoint available for compatibility.
-- Birthday Space is removed from the UI; this function reveals no other user's data.
grant execute on function public.get_birthday_release_state() to authenticated;
