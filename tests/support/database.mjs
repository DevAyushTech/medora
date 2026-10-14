// PostgreSQL engine (WASM) with minimal Supabase schema fixtures.
// This is not a Supabase Auth, PostgREST, Storage API, or signed-URL emulator.
import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'

export async function testDatabase() {
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth,public,storage to anon,authenticated;
      grant execute on function auth.uid() to anon,authenticated;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,owner_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,update,delete on storage.objects to authenticated;
      create function storage.foldername(text) returns text[] language sql immutable as
        $$select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1]$$;
      create function storage.extension(text) returns text language sql immutable as
        $$select reverse(split_part(reverse($1),'.',1))$$;
    `)
    const directory = new URL('../../supabase/migrations/', import.meta.url)
    for (const filename of (await readdir(directory))
      .filter((file) => file.endsWith('.sql'))
      .sort()) {
      // PGlite has gen_random_uuid but does not package pgcrypto.
      const sql = (await readFile(new URL(filename, directory), 'utf8')).replace(
        'create extension if not exists pgcrypto;',
        '',
      )
      try {
        await db.exec(sql)
      } catch (error) {
        throw new Error(`${filename}: ${error.message}`, { cause: error })
      }
    }
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}
