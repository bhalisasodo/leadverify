-- Status-tracker lookup that does not depend on Row Level Security.
-- SECURITY DEFINER: runs with the function owner's rights (same approach as submit_talent_application).
-- The caller must already hold the secret token (only its SHA-256 hash is stored and compared).

create or replace function public.get_talent_application_by_token(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.applicants%rowtype;
  v_hist jsonb;
begin
  if p_token_hash is null or length(p_token_hash) < 32 then
    return null;
  end if;

  select * into v_app
  from public.applicants
  where magic_token_hash = p_token_hash
    and magic_token_expires_at > now()
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(h) order by h.changed_at desc), '[]'::jsonb)
  into v_hist
  from public.application_status_history h
  where h.applicant_id = v_app.id;

  return jsonb_build_object('applicant', to_jsonb(v_app), 'history', v_hist);
end;
$$;

revoke all on function public.get_talent_application_by_token(text) from public;
grant execute on function public.get_talent_application_by_token(text) to anon, authenticated, service_role;
