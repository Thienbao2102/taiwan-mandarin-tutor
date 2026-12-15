-- Traditional Chinese (Taiwan) AI Conversational Tutor — Initial Schema
-- Follows Supabase Postgres Best Practices:
-- - extensions.vector for pgvector
-- - bigint identity PKs for sequential tables, uuid FK to auth.users
-- - lowercase snake_case identifiers & timestamptz
-- - explicit indexes on all foreign keys and RLS predicates
-- - RLS enabled on all exposed tables with TO authenticated + (select auth.uid())

create extension if not exists vector with schema extensions;

-- 1. Helper trigger function for updated_at (SECURITY INVOKER, pinned search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Learner Profiles (1:1 with auth.users)
create table if not exists public.learner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Bạn học mới',
  tocfl_level text not null default 'beginner'
    check (tocfl_level in ('beginner', 'intermediate', 'advanced')),
  phonetic_mode text not null default 'pinyin'
    check (phonetic_mode in ('pinyin', 'zhuyin', 'none')),
  voice_accent text not null default 'zh-TW'
    check (voice_accent in ('zh-TW', 'zh-CN')),
  voice_speed numeric(3,2) not null default 0.90
    check (voice_speed >= 0.50 and voice_speed <= 1.50),
  auto_translate boolean not null default true,
  daily_goal_minutes integer not null default 10
    check (daily_goal_minutes > 0 and daily_goal_minutes <= 180),
  streak_days integer not null default 1 check (streak_days >= 0),
  xp_points integer not null default 0 check (xp_points >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists learner_profiles_set_updated_at on public.learner_profiles;
create trigger learner_profiles_set_updated_at
  before update on public.learner_profiles
  for each row execute function public.set_updated_at();

-- 3. Chat Sessions (Multi-Turn conversations + auto-summaries)
create table if not exists public.chat_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario_id text not null,
  title text not null,
  tocfl_level text not null default 'beginner'
    check (tocfl_level in ('beginner', 'intermediate', 'advanced')),
  summary_vi text,
  summary_traditional text,
  next_session_hook text,
  missions_completed jsonb not null default '[]'::jsonb,
  turn_count integer not null default 0 check (turn_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_sessions_user_updated_idx
  on public.chat_sessions (user_id, updated_at desc);

drop trigger if exists chat_sessions_set_updated_at on public.chat_sessions;
create trigger chat_sessions_set_updated_at
  before update on public.chat_sessions
  for each row execute function public.set_updated_at();

-- 4. Chat Messages (Traditional Chinese + inline grammar feedback + UX ratings)
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  session_id bigint not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content_traditional text not null,
  translation_vi text,
  feedback_json jsonb,
  user_rating text check (
    user_rating is null or user_rating in (
      'helpful', 'too_hard', 'too_easy', 'not_taiwanese', 'simplified_leak'
    )
  ),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_session_created_idx
  on public.chat_messages (session_id, created_at asc);

create index if not exists chat_messages_user_id_idx
  on public.chat_messages (user_id);

-- 5. Learner Long-Term Memories (Personal facts, Error Bank, Session hooks + pgvector)
create table if not exists public.learner_memories (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_type text not null
    check (memory_type in ('fact', 'weakness', 'preference', 'session_summary')),
  content text not null,
  embedding extensions.vector(1536),
  last_referenced_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists learner_memories_user_created_idx
  on public.learner_memories (user_id, created_at desc);

create index if not exists learner_memories_embedding_hnsw_idx
  on public.learner_memories
  using hnsw (embedding extensions.vector_cosine_ops);

-- 6. Flashcards with SM-2 Spaced Repetition (SRS)
create table if not exists public.flashcards (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  hanzi text not null,
  pinyin text not null,
  zhuyin text not null default '',
  meaning_vi text not null,
  example_sentence text,
  source_session_id bigint references public.chat_sessions(id) on delete set null,
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor >= 1.30),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  next_review_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists flashcards_user_hanzi_uidx
  on public.flashcards (user_id, hanzi);

create index if not exists flashcards_user_due_idx
  on public.flashcards (user_id, next_review_at asc);

create index if not exists flashcards_source_session_idx
  on public.flashcards (source_session_id);

drop trigger if exists flashcards_set_updated_at on public.flashcards;
create trigger flashcards_set_updated_at
  before update on public.flashcards
  for each row execute function public.set_updated_at();

-- 7. Semantic Recall RPC (SECURITY INVOKER so RLS applies automatically)
create or replace function public.match_learner_memories (
  query_embedding extensions.vector(1536),
  match_threshold double precision default 0.65,
  match_count integer default 6
)
returns table (
  id bigint,
  memory_type text,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    m.id,
    m.memory_type,
    m.content,
    1 - (m.embedding extensions.<=> query_embedding) as similarity
  from public.learner_memories m
  where m.user_id = (select auth.uid())
    and m.embedding is not null
    and (m.embedding extensions.<=> query_embedding) < (1 - match_threshold)
  order by m.embedding extensions.<=> query_embedding asc
  limit least(greatest(match_count, 1), 20);
$$;

-- 8. Row Level Security (RLS) on every exposed table
alter table public.learner_profiles enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.learner_memories enable row level security;
alter table public.flashcards enable row level security;

-- learner_profiles policies
create policy "learner_profiles_select_own"
  on public.learner_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "learner_profiles_insert_own"
  on public.learner_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_profiles_update_own"
  on public.learner_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "learner_profiles_delete_own"
  on public.learner_profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

-- chat_sessions policies
create policy "chat_sessions_select_own"
  on public.chat_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "chat_sessions_insert_own"
  on public.chat_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "chat_sessions_update_own"
  on public.chat_sessions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "chat_sessions_delete_own"
  on public.chat_sessions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- chat_messages policies (also enforces session ownership)
create policy "chat_messages_select_own"
  on public.chat_messages for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "chat_messages_insert_own"
  on public.chat_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and s.user_id = (select auth.uid())
    )
  );

create policy "chat_messages_update_own"
  on public.chat_messages for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "chat_messages_delete_own"
  on public.chat_messages for delete to authenticated
  using ((select auth.uid()) = user_id);

-- learner_memories policies
create policy "learner_memories_select_own"
  on public.learner_memories for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "learner_memories_insert_own"
  on public.learner_memories for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_memories_update_own"
  on public.learner_memories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "learner_memories_delete_own"
  on public.learner_memories for delete to authenticated
  using ((select auth.uid()) = user_id);

-- flashcards policies
create policy "flashcards_select_own"
  on public.flashcards for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "flashcards_insert_own"
  on public.flashcards for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "flashcards_update_own"
  on public.flashcards for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "flashcards_delete_own"
  on public.flashcards for delete to authenticated
  using ((select auth.uid()) = user_id);
