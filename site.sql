-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists members (
  phone text primary key,
  key_hash text,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

create table if not exists payments (
  checkout_id text primary key,
  phone text,
  amount integer,
  status text default 'pending',
  receipt text,
  access_key text,
  note text,
  created_at timestamptz default now()
);

create table if not exists tracks (
  id bigint generated always as identity primary key,
  title text not null,
  artist text,
  audio_url text not null,
  cover_url text,
  created_at timestamptz default now()
);

alter table members disable row level security;
alter table payments disable row level security;
alter table tracks disable row level security;
