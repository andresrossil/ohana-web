create schema if not exists web_contact_private;
revoke all on schema web_contact_private from public, anon, authenticated;
grant usage on schema web_contact_private to service_role;

create table if not exists web_contact_private.submission_limits (
  sender_key text not null,
  message_key text not null,
  created_at timestamptz not null default now()
);
alter table web_contact_private.submission_limits enable row level security;
revoke all on web_contact_private.submission_limits from public, anon, authenticated;
grant select, insert, delete on web_contact_private.submission_limits to service_role;

create or replace function public.web_contact_claim(p_sender text, p_message text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(20261222, 68203);
  delete from web_contact_private.submission_limits
    where created_at < now() - interval '1 hour';

  if (select count(*) from web_contact_private.submission_limits) >= 30
    or (select count(*) from web_contact_private.submission_limits where sender_key = p_sender) >= 3
    or exists (
      select 1 from web_contact_private.submission_limits
      where message_key = p_message and created_at >= now() - interval '2 minutes'
    )
  then
    return false;
  end if;

  insert into web_contact_private.submission_limits (sender_key, message_key)
    values (p_sender, p_message);
  return true;
end;
$$;

revoke all on function public.web_contact_claim(text, text) from public, anon, authenticated;
grant execute on function public.web_contact_claim(text, text) to service_role;
