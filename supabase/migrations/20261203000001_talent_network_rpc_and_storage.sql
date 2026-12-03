-- ==============================================================================
-- LeadVerify Talent Network — Private Storage Bucket & Transactional Submission
-- ==============================================================================

-- 1. Private Storage Bucket for Applicant Documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'applicant-documents',
  'applicant-documents',
  false,
  10485760, -- 10MB
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: deny public access; only authenticated talent reviewers/super_admins can read directly
drop policy if exists "Talent admins read applicant documents" on storage.objects;
create policy "Talent admins read applicant documents"
  on storage.objects for select
  using (
    bucket_id = 'applicant-documents'
    and public.has_talent_role('reviewer')
  );

-- 2. Atomic Application Submission RPC
-- Executes inside a single PostgreSQL transaction so partial records cannot persist.
create or replace function public.submit_talent_application(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_applicant_id uuid;
  v_reference text;
  v_cat_name text;
  v_cat_id int;
  v_skill_name text;
  v_skill_id int;
  v_ind_name text;
  v_ind_id int;
  v_cert jsonb;
  v_ip_hash text;
begin
  v_ip_hash := nullif(payload->>'ipHash', '');

  -- 1. Insert applicant (reference auto-generated via talent_reference_seq)
  insert into applicants (
    first_name,
    last_name,
    email,
    phone,
    city,
    province,
    country,
    status,
    magic_token_hash,
    magic_token_expires_at
  ) values (
    payload->'personal'->>'firstName',
    payload->'personal'->>'lastName',
    lower(trim(payload->'personal'->>'email')),
    nullif(payload->'personal'->>'phone', ''),
    nullif(payload->'personal'->>'city', ''),
    nullif(payload->'personal'->>'province', ''),
    coalesce(nullif(payload->'personal'->>'country', ''), 'South Africa'),
    'application_received',
    payload->>'tokenHash',
    (payload->>'tokenExpires')::timestamptz
  )
  returning id, reference into v_applicant_id, v_reference;

  -- 2. Professional profile
  insert into professional_profiles (
    applicant_id,
    job_title,
    headline,
    biography,
    years_experience,
    employment_status,
    linkedin_url,
    portfolio_url
  ) values (
    v_applicant_id,
    payload->'professional'->>'jobTitle',
    nullif(payload->'professional'->>'headline', ''),
    nullif(payload->'professional'->>'biography', ''),
    payload->'professional'->>'yearsExperience',
    payload->'professional'->>'employmentStatus',
    nullif(payload->'professional'->>'linkedinUrl', ''),
    nullif(payload->'professional'->>'portfolioUrl', '')
  );

  -- 3. Work preferences
  insert into work_preferences (
    applicant_id,
    engagement_types,
    work_modes,
    weekly_availability,
    preferred_hours,
    earliest_availability,
    compensation_structure,
    compensation_expectation,
    languages,
    tools
  ) values (
    v_applicant_id,
    coalesce(array(select jsonb_array_elements_text(payload->'preferences'->'workTypes')), '{}'::text[]),
    coalesce(array(select jsonb_array_elements_text(payload->'preferences'->'workModes')), '{}'::text[]),
    payload->'preferences'->>'weeklyAvailability',
    nullif(payload->'preferences'->>'preferredHours', ''),
    coalesce(nullif(payload->'preferences'->>'earliestAvailability', '')::date, current_date),
    nullif(payload->'preferences'->>'compensationStructure', ''),
    nullif(payload->'preferences'->>'compensationExpectation', ''),
    coalesce(array(select jsonb_array_elements_text(payload->'expertise'->'languages')), '{}'::text[]),
    coalesce(array(select jsonb_array_elements_text(payload->'expertise'->'tools')), '{}'::text[])
  );

  -- 4. Primary category (match by exact name or parent_group fallback, auto-create if new)
  v_cat_name := payload->'expertise'->>'primaryCategory';
  if v_cat_name is not null and v_cat_name <> '' then
    select id into v_cat_id
    from professional_categories
    where lower(name) = lower(v_cat_name)
       or lower(parent_group) = lower(v_cat_name)
    order by sort_order asc, id asc
    limit 1;

    if v_cat_id is null then
      insert into professional_categories (slug, name, parent_group, sort_order)
      values (regexp_replace(lower(v_cat_name), '[^a-z0-9]+', '-', 'g'), v_cat_name, v_cat_name, 99)
      on conflict (slug) do update set name = excluded.name
      returning id into v_cat_id;
    end if;

    insert into applicant_categories (applicant_id, category_id, is_primary)
    values (v_applicant_id, v_cat_id, true)
    on conflict do nothing;
  end if;

  -- Secondary categories
  for v_cat_name in
    select jsonb_array_elements_text(coalesce(payload->'expertise'->'secondaryCategories', '[]'::jsonb))
  loop
    select id into v_cat_id
    from professional_categories
    where lower(name) = lower(v_cat_name)
       or lower(parent_group) = lower(v_cat_name)
    order by sort_order asc, id asc
    limit 1;

    if v_cat_id is null then
      insert into professional_categories (slug, name, parent_group, sort_order)
      values (regexp_replace(lower(v_cat_name), '[^a-z0-9]+', '-', 'g'), v_cat_name, v_cat_name, 99)
      on conflict (slug) do update set name = excluded.name
      returning id into v_cat_id;
    end if;

    insert into applicant_categories (applicant_id, category_id, is_primary)
    values (v_applicant_id, v_cat_id, false)
    on conflict do nothing;
  end loop;

  -- 5. Skills
  for v_skill_name in
    select jsonb_array_elements_text(coalesce(payload->'expertise'->'skills', '[]'::jsonb))
  loop
    select id into v_skill_id
    from skills
    where lower(name) = lower(v_skill_name)
    limit 1;

    if v_skill_id is null then
      insert into skills (slug, name, active)
      values (regexp_replace(lower(v_skill_name), '[^a-z0-9]+', '-', 'g'), v_skill_name, true)
      on conflict (slug) do update set name = excluded.name
      returning id into v_skill_id;
    end if;

    insert into applicant_skills (applicant_id, skill_id)
    values (v_applicant_id, v_skill_id)
    on conflict do nothing;
  end loop;

  -- 6. Industries
  for v_ind_name in
    select jsonb_array_elements_text(coalesce(payload->'expertise'->'industries', '[]'::jsonb))
  loop
    select id into v_ind_id
    from industries
    where lower(name) = lower(v_ind_name)
    limit 1;

    if v_ind_id is null then
      insert into industries (slug, name, active)
      values (regexp_replace(lower(v_ind_name), '[^a-z0-9]+', '-', 'g'), v_ind_name, true)
      on conflict (slug) do update set name = excluded.name
      returning id into v_ind_id;
    end if;

    insert into applicant_industries (applicant_id, industry_id)
    values (v_applicant_id, v_ind_id)
    on conflict do nothing;
  end loop;

  -- 7. Supporting Documents (CV + optional portfolio/certificates)
  insert into documents (
    applicant_id,
    kind,
    storage_path,
    original_name,
    mime_type,
    size_bytes,
    scan_status
  ) values (
    v_applicant_id,
    (payload->'documents'->'cv'->>'kind')::document_kind,
    payload->'documents'->'cv'->>'storagePath',
    payload->'documents'->'cv'->>'originalName',
    payload->'documents'->'cv'->>'mimeType',
    (payload->'documents'->'cv'->>'sizeBytes')::bigint,
    'clean'
  );

  if payload->'documents'->'portfolio' is not null and payload->'documents'->'portfolio'->>'storagePath' is not null then
    insert into documents (
      applicant_id, kind, storage_path, original_name, mime_type, size_bytes, scan_status
    ) values (
      v_applicant_id,
      (payload->'documents'->'portfolio'->>'kind')::document_kind,
      payload->'documents'->'portfolio'->>'storagePath',
      payload->'documents'->'portfolio'->>'originalName',
      payload->'documents'->'portfolio'->>'mimeType',
      (payload->'documents'->'portfolio'->>'sizeBytes')::bigint,
      'clean'
    );
  end if;

  for v_cert in
    select jsonb_array_elements(coalesce(payload->'documents'->'certificates', '[]'::jsonb))
  loop
    insert into documents (
      applicant_id, kind, storage_path, original_name, mime_type, size_bytes, scan_status
    ) values (
      v_applicant_id,
      (v_cert->>'kind')::document_kind,
      v_cert->>'storagePath',
      v_cert->>'originalName',
      v_cert->>'mimeType',
      (v_cert->>'sizeBytes')::bigint,
      'clean'
    );
  end loop;

  -- 8. Consent Records (3 separate purposes)
  insert into consent_records (applicant_id, purpose, granted, policy_version, wording_version, ip_hash)
  values
    (v_applicant_id, 'application_processing', (payload->'consent'->>'consentProcessing')::boolean, '1.0', '1.0', v_ip_hash),
    (v_applicant_id, 'future_client_sharing', coalesce((payload->'consent'->>'consentSharing')::boolean, false), '1.0', '1.0', v_ip_hash),
    (v_applicant_id, 'marketing', coalesce((payload->'consent'->>'consentMarketing')::boolean, false), '1.0', '1.0', v_ip_hash);

  -- 9. Initial Status History & Audit Log
  insert into application_status_history (applicant_id, from_status, to_status, changed_by, note)
  values (v_applicant_id, null, 'application_received', 'Applicant', 'Application submitted online');

  insert into talent_audit_logs (actor_id, actor_type, action, entity, entity_id, metadata)
  values (
    v_applicant_id::text,
    'applicant',
    'application.submitted',
    'applicant',
    v_applicant_id::text,
    jsonb_build_object('reference', v_reference)
  );

  return jsonb_build_object(
    'id', v_applicant_id,
    'reference', v_reference
  );
end;
$$;
