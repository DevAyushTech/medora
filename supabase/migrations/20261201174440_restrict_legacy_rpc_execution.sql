-- Trigger-only function must not be callable through the Data API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
