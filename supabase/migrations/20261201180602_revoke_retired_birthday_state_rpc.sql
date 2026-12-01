-- Birthday Space is retired from the application; its own-account RPC is no longer needed.
revoke all on function public.get_birthday_release_state() from public, anon, authenticated;
