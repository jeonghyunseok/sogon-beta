-- ============================================================================
-- 소곤 · Sogon — 무료 베타 크레딧 스키마 (Supabase / PostgreSQL)
-- ============================================================================
-- 설계 원칙: 상담 원문은 절대 DB에 저장하지 않습니다 (Zero-Retention).
--
--   저장하는 것 : 계정 프로필, 무료 크레딧 잔액, 사용 "횟수"와 모델·초·토큰 수
--   저장하지 않는 것: 음성, 축어록, 상담일지 본문, 사례개념화 본문, 내담자 정보
--
--   요약 문장·발화·파일명을 담을 컬럼이 이 스키마에 없다는 것이 곧 보장입니다.
--   로그에 남는 audio_seconds / input_tokens 같은 수치는 "얼마나 썼는가"만 말합니다.
--
-- 앱은 이 스키마 없이도 동작합니다(카운터는 브라우저 localStorage).
-- 계정·과금·남용 방지를 붙일 때 이 파일을 Supabase SQL Editor에서 한 번 실행하세요.
-- ============================================================================

create extension if not exists pgcrypto;

-- ── 1. 프로필 ────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  locale       text not null default 'ko' check (locale in ('ko', 'en')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.profiles is '베타 이용자 프로필. 상담 기록은 이 스키마 어디에도 저장하지 않습니다.';

-- ── 2. 무료 베타 크레딧 ──────────────────────────────────────────────────────
create table if not exists public.beta_credits (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  balance    integer not null default 3 check (balance >= 0),
  granted    integer not null default 3,
  updated_at timestamptz not null default now()
);

comment on table public.beta_credits is '무료 베타 실행 횟수. 기본 3회 지급. 금액·결제 정보는 두지 않습니다.';

-- ── 3. 사용 로그 (본문 없음) ─────────────────────────────────────────────────
create table if not exists public.usage_logs (
  id            bigint generated always as identity primary key,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  kind          text not null check (kind in ('transcribe', 'analyze', 'coach')),
  model         text,
  audio_seconds integer,
  input_tokens  integer,
  output_tokens integer,
  status        text not null default 'ok' check (status in ('ok', 'error')),
  error_code    text
);

comment on table public.usage_logs is
  '사용 횟수·모델·길이만 기록합니다. 음성·축어록·일지 본문 컬럼은 의도적으로 없습니다(무보관).';

create index if not exists usage_logs_profile_time_idx
  on public.usage_logs (profile_id, created_at desc);

-- ── 4. 신규 가입 시 프로필 + 무료 3회 자동 지급 ─────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.beta_credits (profile_id) values (new.id) on conflict (profile_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── 5. 크레딧 차감 / 지급 ────────────────────────────────────────────────────
-- 서버(서비스 롤 키)에서만 호출하세요. 차감은 원자적으로 일어납니다.
create or replace function public.consume_beta_credit(p_kind text default 'analyze')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  left_balance integer;
begin
  update public.beta_credits
     set balance = balance - 1,
         updated_at = now()
   where profile_id = auth.uid()
     and balance > 0
  returning balance into left_balance;

  if left_balance is null then
    raise exception 'NO_CREDITS' using errcode = 'P0001';
  end if;

  insert into public.usage_logs (profile_id, kind, status)
  values (auth.uid(), p_kind, 'ok');

  return left_balance;
end;
$$;

create or replace function public.grant_beta_credits(p_profile uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_balance integer;
begin
  update public.beta_credits
     set balance = balance + p_amount,
         granted = granted + p_amount,
         updated_at = now()
   where profile_id = p_profile
  returning balance into new_balance;
  return new_balance;
end;
$$;

revoke all on function public.grant_beta_credits(uuid, integer) from public, anon, authenticated;
revoke all on function public.consume_beta_credit(text) from anon;
grant execute on function public.consume_beta_credit(text) to authenticated;

-- ── 6. 행 수준 보안 (RLS) ────────────────────────────────────────────────────
alter table public.profiles     enable row level security;
alter table public.beta_credits enable row level security;
alter table public.usage_logs   enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile write"  on public.profiles;
drop policy if exists "own credits read"   on public.beta_credits;
drop policy if exists "own usage read"     on public.usage_logs;

create policy "own profile read"
  on public.profiles for select
  using (auth.uid() = id);

create policy "own profile write"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "own credits read"
  on public.beta_credits for select
  using (auth.uid() = profile_id);

create policy "own usage read"
  on public.usage_logs for select
  using (auth.uid() = profile_id);

-- 클라이언트는 크레딧을 직접 올리거나 사용 로그를 위조할 수 없습니다.
revoke insert, update, delete on public.beta_credits from anon, authenticated;
revoke insert, update, delete on public.usage_logs from anon, authenticated;

-- ── 7. 운영 메모 ─────────────────────────────────────────────────────────────
-- · 베타 운영자는 대시보드에서 다음을 확인하면 됩니다.
--     select count(*) as users from public.profiles;
--     select sum(granted - balance) as runs_used from public.beta_credits;
-- · 무료 3회를 늘리려면:  update public.beta_credits set balance = 10;
-- · 계정 기능을 켜지 않으면 이 스키마는 아무 것도 하지 않습니다. 앱은 계속 동작합니다.
-- · 상담 기록을 이 DB에 넣으려는 요구가 생기면, 그 전에 개인정보 처리방침을 먼저 고치세요.
