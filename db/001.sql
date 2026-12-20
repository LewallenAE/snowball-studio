begin;
create schema studio;
create table studio.progress(
 user_id text, chunk_id text, primary key(user_id,chunk_id),
 locked_in boolean not null default false, competency int not null default 0 check(competency between 0 and 6),
 reps_completed int not null default 0, mistakes_count int not null default 0,
 last_practiced_at timestamptz, next_review_at timestamptz,
 check(mistakes_count between 0 and reps_completed));
create index due on studio.progress(user_id,next_review_at);
create table studio.attempts(
 user_id text, id uuid default gen_random_uuid(), primary key(user_id,id),
 chunk_id text not null, mode text not null, prompt text not null, answer text not null,
 terminal_output text, passed boolean not null, feedback jsonb not null,
 hints int default 0 check(hints>=0), elapsed_ms int check(elapsed_ms>=0),
 created_at timestamptz not null default now());
create index history on studio.attempts(user_id,chunk_id,created_at desc);
create table studio.deficiencies(
 user_id text,id uuid default gen_random_uuid(),primary key(user_id,id),
 chunk_id text not null, mistake_type text not null,unique(user_id,chunk_id,mistake_type),
 severity text not null check(severity in ('low','moderate','critical')),
 status text not null default 'open' check(status in ('open','deferred','training','resolved','reopened')),
 first_seen timestamptz default now(), last_seen timestamptz default now());
create table studio.recommendations(
 user_id text,id uuid default gen_random_uuid(),primary key(user_id,id),
 deficiency_id uuid not null,attempt_id uuid not null,
 foreign key(user_id,deficiency_id) references studio.deficiencies,
 foreign key(user_id,attempt_id) references studio.attempts,
 advice text not null, evidence jsonb not null, created_at timestamptz not null default now());
create index queue on studio.recommendations(user_id,deficiency_id,created_at desc);
create table studio.remediation_events(
 user_id text,id uuid default gen_random_uuid(),primary key(user_id,id),
 recommendation_id uuid not null,session_id uuid,attempt_id uuid,
 foreign key(user_id,recommendation_id) references studio.recommendations,
 foreign key(user_id,attempt_id) references studio.attempts,
 action text not null check(action in ('save','continue','drill','attempt','resolve','reopen','requalify')),
 created_at timestamptz not null default now());
create table studio.assessments(
 user_id text,id uuid default gen_random_uuid(),primary key(user_id,id),
 kind text not null check(kind in ('readiness','competency','simulation','boss')),
 subject text not null,attempt_id uuid,foreign key(user_id,attempt_id) references studio.attempts,
 report jsonb not null,qualified boolean,created_at timestamptz default now());
do $$
declare t text;
begin
 foreach t in array array['progress','attempts','deficiencies','recommendations','remediation_events','assessments'] loop
 execute format('alter table studio.%I enable row level security',t);
 execute format('alter table studio.%I force row level security',t);
 execute format('create policy own on studio.%I using (user_id=nullif(current_setting(''studio.uid'',true),'''')) with check (user_id=nullif(current_setting(''studio.uid'',true),''''))',t);
 end loop;
end $$;
commit;
