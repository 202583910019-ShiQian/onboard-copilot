-- Run this in Supabase SQL Editor to initialize the schema

-- Enable pgvector extension
create extension if not exists vector;

-- Documents table
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  content text not null,
  created_at timestamptz default now()
);

-- Chunks table with vector embedding
create table if not exists chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  created_at timestamptz default now()
);

-- Conversations table
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  role text check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb,
  created_at timestamptz default now()
);

-- Gap questions table
create table if not exists gap_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  asked_at timestamptz default now(),
  resolved boolean default false,
  resolved_at timestamptz
);

-- RLS: enable on all tables
alter table documents enable row level security;
alter table chunks enable row level security;
alter table conversations enable row level security;
alter table gap_questions enable row level security;

-- Permissive policies for demo (tighten before real production)
create policy "allow_all_documents" on documents for all using (true);
create policy "allow_all_chunks" on chunks for all using (true);
create policy "allow_all_conversations" on conversations for all using (true);
create policy "allow_all_gaps" on gap_questions for all using (true);

-- Vector similarity search function
create or replace function match_chunks(
  query_embedding vector(1536),
  match_threshold float default 0.75,
  match_count int default 5
)
returns table (id uuid, content text, similarity float)
language sql stable
as $$
  select id, content, 1 - (embedding <=> query_embedding) as similarity
  from chunks
  where 1 - (embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
$$;
