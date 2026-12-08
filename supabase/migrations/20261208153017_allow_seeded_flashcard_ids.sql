-- Allow deterministic IDs for idempotent per-user starter flashcard provisioning.
-- Ownership remains enforced by the existing RLS policy and user_id column grant.
grant insert (id, user_id, front, back, subject_id, topic_id, tags, flagged)
  on public.flashcards to authenticated;
