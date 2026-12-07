import crypto from 'crypto';
import { getSupabase } from '@/lib/supabase/client';
import { emailService } from '@/lib/services/email';
import type { FullApplicationInput } from '@/lib/validation/application';
import type {
  FullApplicationRecord,
  VerificationRecord,
  ApplicationStatus,
  VerificationType,
  VerificationStatus,
} from '@/lib/types/talent';

export class DuplicateApplicationError extends Error {
  constructor(message = 'An application with this email address already exists.') {
    super(message);
    this.name = 'DuplicateApplicationError';
  }
}

function isUuid(value?: string): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// ── In-Memory Fallback Store (Used strictly in non-production when Supabase is unconfigured) ──
class TalentStore {
  private static instance: TalentStore;
  private seq = 100;
  public records: Map<string, FullApplicationRecord> = new Map();

  private constructor() {
    this.seedSample();
  }

  public static getInstance(): TalentStore {
    if (!TalentStore.instance) {
      TalentStore.instance = new TalentStore();
    }
    return TalentStore.instance;
  }

  public nextReference(): string {
    this.seq += 1;
    return `LV-TN-${String(this.seq).padStart(6, '0')}`;
  }

  private seedSample() {
    const id = '00000000-0000-0000-0000-000000000001';
    const ref = 'LV-TN-000100';
    const now = new Date().toISOString();

    const sample: FullApplicationRecord = {
      applicant: {
        id,
        reference: ref,
        firstName: 'Sipho',
        lastName: 'Dlamini',
        email: 'sipho.dlamini@example.co.za',
        phone: '+27 82 555 1234',
        city: 'Johannesburg',
        province: 'Gauteng',
        country: 'South Africa',
        status: 'under_review',
        createdAt: now,
        updatedAt: now,
      },
      profile: {
        id: 'prof-001',
        applicantId: id,
        jobTitle: 'Senior B2B Sales Executive',
        headline: '10+ years closing enterprise SaaS and ICT solutions across Southern Africa',
        biography:
          'Experienced sales professional specializing in high-ticket enterprise contracts, pipeline generation, and strategic objection handling.',
        yearsExperience: '6 to 10',
        employmentStatus: 'Between roles',
        linkedinUrl: 'https://linkedin.com/in/siphodlamini',
        createdAt: now,
        updatedAt: now,
      },
      categories: [
        { name: 'Sales', isPrimary: true },
        { name: 'Business development', isPrimary: false },
      ],
      skills: ['Cold calling', 'Closing deals', 'Pipeline management'],
      industries: ['Software, Cloud & Technology', 'Financial Services, Fintech & Insurance'],
      preferences: {
        id: 'pref-001',
        applicantId: id,
        engagementTypes: ['Full-time contract', 'Permanent placement'],
        workModes: ['Remote', 'Hybrid'],
        weeklyAvailability: '40+ hours (Full-time)',
        preferredHours: 'Standard SAST business hours',
        earliestAvailability: '2026-12-01',
        compensationStructure: 'Base plus commission',
        compensationExpectation: 'R45,000 base + performance incentives',
        languages: ['English', 'isiZulu'],
        tools: ['HubSpot', 'Salesforce', 'LinkedIn Sales Navigator'],
        createdAt: now,
        updatedAt: now,
      },
      documents: [
        {
          id: 'doc-001',
          applicantId: id,
          kind: 'cv',
          storagePath: 'cv/sipho_dlamini.pdf',
          originalName: 'Sipho_Dlamini_Executive_CV.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024 * 450,
          scanStatus: 'clean',
          uploadedAt: now,
        },
      ],
      verifications: [
        {
          id: 'ver-001',
          applicantId: id,
          type: 'contact',
          status: 'verified',
          reviewerId: 'admin-001',
          completedAt: now,
          evidenceReference: 'Phone verification with applicant completed on 2026-11-12',
          notes: 'Direct phone number and email confirmed responsive.',
          createdAt: now,
          updatedAt: now,
        },
      ],
      consents: [
        {
          id: 'con-001',
          applicantId: id,
          purpose: 'application_processing',
          granted: true,
          policyVersion: '1.0',
          wordingVersion: '1.0',
          grantedAt: now,
        },
      ],
      history: [
        {
          id: 'hist-001',
          applicantId: id,
          toStatus: 'application_received',
          changedBy: 'System',
          note: 'Online talent application submitted',
          changedAt: now,
        },
      ],
    };

    this.records.set(id, sample);
  }
}

const memoryStore = TalentStore.getInstance();

function requireLiveOrMemoryClient() {
  const supabase = getSupabase();
  if (!supabase && process.env.NODE_ENV === 'production') {
    throw new Error('Supabase server configuration is required in production.');
  }
  return supabase;
}

function mapApplicantRow(row: any): FullApplicationRecord['applicant'] {
  return {
    id: row.id,
    reference: row.reference,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone ?? undefined,
    city: row.city ?? undefined,
    province: row.province ?? undefined,
    country: row.country,
    authUserId: row.auth_user_id ?? undefined,
    status: row.status,
    magicTokenHash: row.magic_token_hash ?? undefined,
    magicTokenExpiresAt: row.magic_token_expires_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    withdrawnAt: row.withdrawn_at ?? undefined,
    deletedAt: row.deleted_at ?? undefined,
  };
}

export const applicationService = {
  async submit(
    input: FullApplicationInput,
    ipHash?: string
  ): Promise<{ ok: boolean; reference: string; statusToken: string }> {
    const supabase = requireLiveOrMemoryClient();
    const statusToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(statusToken).digest('hex');
    const tokenExpires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    if (supabase) {
      const payload = {
        ...input,
        tokenHash,
        tokenExpires,
        ipHash: ipHash || null,
      };

      const { data, error } = await supabase.rpc('submit_talent_application', { payload });
      if (error) {
        if (error.code === '23505') {
          throw new DuplicateApplicationError();
        }
        throw new Error(`Failed to persist application: ${error.message}`);
      }

      const created = data as { id: string; reference: string };
      const reference = created.reference;

      // Belt and braces: make sure the status-link token is really stored against this applicant.
      // (Guards against an older copy of the RPC in the database that ignores the token fields.)
      const { data: tokenRows, error: tokenError } = await supabase
        .from('applicants')
        .update({ magic_token_hash: tokenHash, magic_token_expires_at: tokenExpires })
        .eq('id', created.id)
        .select('id');
      if (tokenError || !tokenRows || tokenRows.length === 0) {
        console.error(
          `[Applications] Could not store status token for ${reference}:`,
          tokenError?.message || 'update matched no rows (check SUPABASE_SERVICE_ROLE_KEY / RLS)'
        );
      }

      await emailService.sendApplicationReceived(input.personal.email, reference, statusToken);
      return { ok: true, reference, statusToken };
    }

    // Offline / unit-test in-memory fallback
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const reference = memoryStore.nextReference();

    const newRecord: FullApplicationRecord = {
      applicant: {
        id,
        reference,
        firstName: input.personal.firstName,
        lastName: input.personal.lastName,
        email: input.personal.email,
        phone: input.personal.phone,
        city: input.personal.city,
        province: input.personal.province,
        country: input.personal.country,
        status: 'application_received',
        magicTokenHash: tokenHash,
        magicTokenExpiresAt: tokenExpires,
        createdAt: now,
        updatedAt: now,
      },
      profile: {
        id: crypto.randomUUID(),
        applicantId: id,
        jobTitle: input.professional.jobTitle,
        headline: input.professional.headline || '',
        biography: input.professional.biography || '',
        yearsExperience: input.professional.yearsExperience,
        employmentStatus: input.professional.employmentStatus,
        linkedinUrl: input.professional.linkedinUrl || '',
        portfolioUrl: input.professional.portfolioUrl || '',
        createdAt: now,
        updatedAt: now,
      },
      categories: [
        { name: input.expertise.primaryCategory, isPrimary: true },
        ...input.expertise.secondaryCategories.map((c) => ({ name: c, isPrimary: false })),
      ],
      skills: input.expertise.skills,
      industries: input.expertise.industries,
      preferences: {
        id: crypto.randomUUID(),
        applicantId: id,
        engagementTypes: input.preferences.workTypes,
        workModes: input.preferences.workModes,
        weeklyAvailability: input.preferences.weeklyAvailability,
        preferredHours: input.preferences.preferredHours || '',
        earliestAvailability: input.preferences.earliestAvailability,
        compensationStructure: input.preferences.compensationStructure,
        compensationExpectation: input.preferences.compensationExpectation || '',
        languages: input.expertise.languages,
        tools: [],
        createdAt: now,
        updatedAt: now,
      },
      documents: [
        {
          id: crypto.randomUUID(),
          applicantId: id,
          kind: 'cv',
          storagePath: input.documents.cv.storagePath,
          originalName: input.documents.cv.originalName,
          mimeType: input.documents.cv.mimeType,
          sizeBytes: input.documents.cv.sizeBytes,
          scanStatus: 'clean',
          uploadedAt: now,
        },
      ],
      verifications: [],
      consents: [
        {
          id: crypto.randomUUID(),
          applicantId: id,
          purpose: 'application_processing',
          granted: input.consent.consentProcessing,
          policyVersion: '1.0',
          wordingVersion: '1.0',
          grantedAt: now,
        },
        {
          id: crypto.randomUUID(),
          applicantId: id,
          purpose: 'future_client_sharing',
          granted: input.consent.consentSharing,
          policyVersion: '1.0',
          wordingVersion: '1.0',
          grantedAt: now,
        },
        {
          id: crypto.randomUUID(),
          applicantId: id,
          purpose: 'marketing',
          granted: input.consent.consentMarketing,
          policyVersion: '1.0',
          wordingVersion: '1.0',
          grantedAt: now,
        },
      ],
      history: [
        {
          id: crypto.randomUUID(),
          applicantId: id,
          toStatus: 'application_received',
          changedBy: 'Applicant',
          note: 'Application successfully received online',
          changedAt: now,
        },
      ],
    };

    memoryStore.records.set(id, newRecord);
    await emailService.sendApplicationReceived(input.personal.email, reference, statusToken);

    return { ok: true, reference, statusToken };
  },

  async list(filters?: { search?: string; status?: string; province?: string }): Promise<FullApplicationRecord[]> {
    const supabase = requireLiveOrMemoryClient();

    if (supabase) {
      let query = supabase
        .from('applicants')
        .select(
          `
          *,
          professional_profiles (*),
          applicant_categories (
            is_primary,
            professional_categories (name)
          )
        `
        )
        .order('created_at', { ascending: false });

      if (filters?.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }

      if (filters?.province && filters.province !== 'all') {
        query = query.eq('province', filters.province);
      }

      if (filters?.search?.trim()) {
        const q = filters.search.trim().replace(/[%_,]/g, '');
        if (q) {
          query = query.or(
            `reference.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%`
          );
        }
      }

      const { data, error } = await query;
      if (error) {
        throw new Error(`Failed to list applications: ${error.message}`);
      }

      return (data || []).map((row: any) => {
        const prof = Array.isArray(row.professional_profiles)
          ? row.professional_profiles[0]
          : row.professional_profiles;
        const cats = (row.applicant_categories || []).map((c: any) => ({
          name: c.professional_categories?.name || 'Unknown',
          isPrimary: Boolean(c.is_primary),
        }));

        return {
          applicant: mapApplicantRow(row),
          profile: prof
            ? {
                id: prof.id,
                applicantId: row.id,
                jobTitle: prof.job_title,
                headline: prof.headline ?? undefined,
                biography: prof.biography ?? undefined,
                yearsExperience: prof.years_experience,
                employmentStatus: prof.employment_status,
                linkedinUrl: prof.linkedin_url ?? undefined,
                portfolioUrl: prof.portfolio_url ?? undefined,
                createdAt: prof.created_at,
                updatedAt: prof.updated_at,
              }
            : {
                id: '',
                applicantId: row.id,
                jobTitle: '—',
                yearsExperience: '—',
                employmentStatus: '—',
                createdAt: row.created_at,
                updatedAt: row.updated_at,
              },
          categories: cats,
          skills: [],
          industries: [],
          preferences: {
            id: '',
            applicantId: row.id,
            engagementTypes: [],
            workModes: [],
            weeklyAvailability: '',
            earliestAvailability: '',
            languages: [],
            tools: [],
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
          documents: [],
          verifications: [],
          consents: [],
          history: [],
        };
      });
    }

    let list = Array.from(memoryStore.records.values());

    if (filters?.search) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.applicant.reference.toLowerCase().includes(q) ||
          r.applicant.firstName.toLowerCase().includes(q) ||
          r.applicant.lastName.toLowerCase().includes(q) ||
          r.applicant.email.toLowerCase().includes(q) ||
          r.profile.jobTitle.toLowerCase().includes(q)
      );
    }

    if (filters?.status && filters.status !== 'all') {
      list = list.filter((r) => r.applicant.status === filters.status);
    }

    if (filters?.province && filters.province !== 'all') {
      list = list.filter((r) => r.applicant.province === filters.province);
    }

    return list;
  },

  async getById(id: string): Promise<FullApplicationRecord | null> {
    const supabase = requireLiveOrMemoryClient();

    if (supabase) {
      if (!isUuid(id)) return null;

      const { data: appRow, error } = await supabase
        .from('applicants')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw new Error(`Failed to load applicant: ${error.message}`);
      if (!appRow) return null;

      const [
        profRes,
        catsRes,
        skillsRes,
        indsRes,
        prefRes,
        docsRes,
        verRes,
        consentsRes,
        histRes,
      ] = await Promise.all([
        supabase.from('professional_profiles').select('*').eq('applicant_id', id).maybeSingle(),
        supabase
          .from('applicant_categories')
          .select('is_primary, professional_categories(name)')
          .eq('applicant_id', id),
        supabase.from('applicant_skills').select('skills(name)').eq('applicant_id', id),
        supabase.from('applicant_industries').select('industries(name)').eq('applicant_id', id),
        supabase.from('work_preferences').select('*').eq('applicant_id', id).maybeSingle(),
        supabase.from('documents').select('*').eq('applicant_id', id).is('deleted_at', null),
        supabase
          .from('verification_records')
          .select('*')
          .eq('applicant_id', id)
          .order('updated_at', { ascending: false }),
        supabase.from('consent_records').select('*').eq('applicant_id', id),
        supabase
          .from('application_status_history')
          .select('*')
          .eq('applicant_id', id)
          .order('changed_at', { ascending: false }),
      ]);

      const prof = profRes.data;
      const pref = prefRes.data;

      return {
        applicant: mapApplicantRow(appRow),
        profile: prof
          ? {
              id: prof.id,
              applicantId: id,
              jobTitle: prof.job_title,
              headline: prof.headline ?? undefined,
              biography: prof.biography ?? undefined,
              yearsExperience: prof.years_experience,
              employmentStatus: prof.employment_status,
              linkedinUrl: prof.linkedin_url ?? undefined,
              portfolioUrl: prof.portfolio_url ?? undefined,
              createdAt: prof.created_at,
              updatedAt: prof.updated_at,
            }
          : {
              id: '',
              applicantId: id,
              jobTitle: '—',
              yearsExperience: '—',
              employmentStatus: '—',
              createdAt: appRow.created_at,
              updatedAt: appRow.updated_at,
            },
        categories: (catsRes.data || []).map((c: any) => ({
          name: c.professional_categories?.name || 'Unknown',
          isPrimary: Boolean(c.is_primary),
        })),
        skills: (skillsRes.data || []).map((s: any) => s.skills?.name).filter(Boolean),
        industries: (indsRes.data || []).map((i: any) => i.industries?.name).filter(Boolean),
        preferences: pref
          ? {
              id: pref.id,
              applicantId: id,
              engagementTypes: pref.engagement_types || [],
              workModes: pref.work_modes || [],
              weeklyAvailability: pref.weekly_availability,
              preferredHours: pref.preferred_hours ?? undefined,
              earliestAvailability: pref.earliest_availability,
              compensationStructure: pref.compensation_structure ?? undefined,
              compensationExpectation: pref.compensation_expectation ?? undefined,
              languages: pref.languages || [],
              tools: pref.tools || [],
              createdAt: pref.created_at,
              updatedAt: pref.updated_at,
            }
          : {
              id: '',
              applicantId: id,
              engagementTypes: [],
              workModes: [],
              weeklyAvailability: '',
              earliestAvailability: '',
              languages: [],
              tools: [],
              createdAt: appRow.created_at,
              updatedAt: appRow.updated_at,
            },
        documents: (docsRes.data || []).map((d: any) => ({
          id: d.id,
          applicantId: d.applicant_id,
          kind: d.kind,
          storagePath: d.storage_path,
          originalName: d.original_name,
          mimeType: d.mime_type,
          sizeBytes: Number(d.size_bytes),
          scanStatus: d.scan_status,
          uploadedAt: d.uploaded_at,
          deletedAt: d.deleted_at ?? undefined,
        })),
        verifications: (verRes.data || []).map((v: any) => ({
          id: v.id,
          applicantId: v.applicant_id,
          type: v.type,
          status: v.status,
          reviewerId: v.reviewer_id ?? undefined,
          completedAt: v.completed_at ?? undefined,
          evidenceReference: v.evidence_reference ?? undefined,
          notes: v.notes ?? undefined,
          createdAt: v.created_at,
          updatedAt: v.updated_at,
        })),
        consents: (consentsRes.data || []).map((c: any) => ({
          id: c.id,
          applicantId: c.applicant_id,
          purpose: c.purpose,
          granted: c.granted,
          policyVersion: c.policy_version,
          wordingVersion: c.wording_version,
          grantedAt: c.granted_at,
          withdrawnAt: c.withdrawn_at ?? undefined,
          ipHash: c.ip_hash ?? undefined,
        })),
        history: (histRes.data || []).map((h: any) => ({
          id: h.id,
          applicantId: h.applicant_id,
          fromStatus: h.from_status ?? undefined,
          toStatus: h.to_status,
          changedBy: h.changed_by,
          note: h.note ?? undefined,
          changedAt: h.changed_at,
        })),
      };
    }

    return memoryStore.records.get(id) || null;
  },

  async getByToken(token: string): Promise<FullApplicationRecord | null> {
    const supabase = requireLiveOrMemoryClient();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    if (supabase) {
      let appRow: any = null;
      let histRows: any[] = [];

      // Preferred path: a SECURITY DEFINER database function (same mechanism that saves applications),
      // so the lookup works regardless of Row Level Security on the applicants table.
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_talent_application_by_token', {
        p_token_hash: tokenHash,
      });

      if (!rpcError) {
        if (!rpcData || !(rpcData as any).applicant) {
          console.warn('[Applications] Status lookup: no applicant matches this link (or it has expired)');
          return null;
        }
        appRow = (rpcData as any).applicant;
        histRows = (rpcData as any).history || [];
      } else {
        // Function not installed yet (or failed): fall back to reading the tables directly.
        console.warn(`[Applications] get_talent_application_by_token unavailable (${rpcError.message}); using direct table read`);

        const { data: directRow, error } = await supabase
          .from('applicants')
          .select('*')
          .eq('magic_token_hash', tokenHash)
          .gt('magic_token_expires_at', new Date().toISOString())
          .maybeSingle();

        if (error) {
          console.error('[Applications] Status lookup failed:', error.code, error.message);
          return null;
        }
        if (!directRow) {
          // Diagnose WHY (never logs the token itself): unknown link vs expired link.
          const { data: anyRow, error: anyError } = await supabase
            .from('applicants')
            .select('id')
            .eq('magic_token_hash', tokenHash)
            .maybeSingle();
          console.warn(
            anyError
              ? `[Applications] Status lookup: diagnostic query failed (${anyError.message})`
              : anyRow
                ? '[Applications] Status lookup: link found but expired'
                : '[Applications] Status lookup: no applicant matches this link'
          );
          return null;
        }
        appRow = directRow;

        const { data: direct } = await supabase
          .from('application_status_history')
          .select('*')
          .eq('applicant_id', appRow.id)
          .order('changed_at', { ascending: false });
        histRows = direct || [];
      }

      return {
        applicant: mapApplicantRow(appRow),
        profile: {
          id: '',
          applicantId: appRow.id,
          jobTitle: '',
          yearsExperience: '',
          employmentStatus: '',
          createdAt: appRow.created_at,
          updatedAt: appRow.updated_at,
        },
        categories: [],
        skills: [],
        industries: [],
        preferences: {
          id: '',
          applicantId: appRow.id,
          engagementTypes: [],
          workModes: [],
          weeklyAvailability: '',
          earliestAvailability: '',
          languages: [],
          tools: [],
          createdAt: appRow.created_at,
          updatedAt: appRow.updated_at,
        },
        documents: [],
        verifications: [],
        consents: [],
        history: histRows.map((h: any) => ({
          id: h.id,
          applicantId: h.applicant_id,
          fromStatus: h.from_status ?? undefined,
          toStatus: h.to_status,
          changedBy: h.changed_by,
          note: h.note ?? undefined,
          changedAt: h.changed_at,
        })),
      };
    }

    for (const record of memoryStore.records.values()) {
      if (record.applicant.magicTokenHash === tokenHash) {
        return record;
      }
    }
    return null;
  },

  async updateStatus(
    id: string,
    toStatus: ApplicationStatus,
    changedBy: string,
    note?: string,
    actorId?: string
  ): Promise<boolean> {
    const supabase = requireLiveOrMemoryClient();

    if (supabase) {
      if (!isUuid(id)) return false;

      const { data: current, error: fetchError } = await supabase
        .from('applicants')
        .select('id, status, email, reference')
        .eq('id', id)
        .maybeSingle();

      if (fetchError || !current) return false;

      const now = new Date().toISOString();
      const { error: updateError } = await supabase
        .from('applicants')
        .update({ status: toStatus, updated_at: now })
        .eq('id', id);

      if (updateError) {
        throw new Error(`Failed to update status: ${updateError.message}`);
      }

      await supabase.from('application_status_history').insert({
        applicant_id: id,
        from_status: current.status,
        to_status: toStatus,
        changed_by: changedBy,
        note: note || null,
      });

      await supabase.from('talent_audit_logs').insert({
        actor_id: actorId || changedBy,
        actor_type: 'admin',
        action: 'application.status_updated',
        entity: 'applicant',
        entity_id: id,
        metadata: { fromStatus: current.status, toStatus, note: note || null },
      });

      await emailService.sendStatusUpdated(current.email, current.reference, toStatus, note);
      return true;
    }

    const record = memoryStore.records.get(id);
    if (!record) return false;

    const fromStatus = record.applicant.status;
    record.applicant.status = toStatus;
    record.applicant.updatedAt = new Date().toISOString();

    record.history.unshift({
      id: crypto.randomUUID(),
      applicantId: id,
      fromStatus,
      toStatus,
      changedBy,
      note,
      changedAt: new Date().toISOString(),
    });

    await emailService.sendStatusUpdated(record.applicant.email, record.applicant.reference, toStatus, note);
    return true;
  },

  async recordVerification(
    applicantId: string,
    type: VerificationType,
    status: VerificationStatus,
    reviewerId: string,
    evidenceReference?: string,
    notes?: string
  ): Promise<boolean> {
    if (status === 'verified' && !evidenceReference?.trim()) {
      throw new Error('Evidence reference is required when marking a verification as verified.');
    }

    const supabase = requireLiveOrMemoryClient();

    if (supabase) {
      if (!isUuid(applicantId)) return false;

      const now = new Date().toISOString();
      const { error } = await supabase.from('verification_records').upsert(
        {
          applicant_id: applicantId,
          type,
          status,
          reviewer_id: isUuid(reviewerId) ? reviewerId : null,
          completed_at: status === 'verified' ? now : null,
          evidence_reference: evidenceReference || null,
          notes: notes || null,
          updated_at: now,
        },
        { onConflict: 'applicant_id,type' }
      );

      if (error) {
        throw new Error(`Failed to record verification: ${error.message}`);
      }

      await supabase.from('talent_audit_logs').insert({
        actor_id: reviewerId,
        actor_type: 'admin',
        action: 'verification.recorded',
        entity: 'applicant',
        entity_id: applicantId,
        metadata: { type, status, evidenceReference: evidenceReference || null },
      });

      return true;
    }

    const record = memoryStore.records.get(applicantId);
    if (!record) return false;

    const existingIndex = record.verifications.findIndex((v) => v.type === type);
    const now = new Date().toISOString();

    const verification: VerificationRecord = {
      id: crypto.randomUUID(),
      applicantId,
      type,
      status,
      reviewerId,
      completedAt: status === 'verified' ? now : undefined,
      evidenceReference,
      notes,
      createdAt: now,
      updatedAt: now,
    };

    if (existingIndex >= 0) {
      record.verifications[existingIndex] = verification;
    } else {
      record.verifications.push(verification);
    }

    return true;
  },

  async withdrawByToken(token: string): Promise<boolean> {
    const supabase = requireLiveOrMemoryClient();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    if (supabase) {
      const { data: current, error: fetchError } = await supabase
        .from('applicants')
        .select('id, status, email, reference')
        .eq('magic_token_hash', tokenHash)
        .gt('magic_token_expires_at', new Date().toISOString())
        .maybeSingle();

      if (fetchError || !current) return false;
      if (current.status === 'withdrawn') return true;

      const now = new Date().toISOString();
      const deleteScheduledAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

      const { error: updateError } = await supabase
        .from('applicants')
        .update({
          status: 'withdrawn',
          withdrawn_at: now,
          deleted_at: deleteScheduledAt,
          updated_at: now,
        })
        .eq('id', current.id);

      if (updateError) {
        throw new Error(`Failed to withdraw application: ${updateError.message}`);
      }

      await supabase.from('application_status_history').insert({
        applicant_id: current.id,
        from_status: current.status,
        to_status: 'withdrawn',
        changed_by: 'Applicant',
        note: 'Voluntary withdrawal via secure link',
      });

      await supabase.from('talent_audit_logs').insert({
        actor_id: current.id,
        actor_type: 'applicant',
        action: 'application.withdrawn',
        entity: 'applicant',
        entity_id: current.id,
        metadata: { reference: current.reference, scheduledDeletionAt: deleteScheduledAt },
      });

      await emailService.sendWithdrawalConfirmed(current.email, current.reference);
      return true;
    }

    const record = await this.getByToken(token);
    if (!record) return false;

    const previousStatus = record.applicant.status;
    record.applicant.status = 'withdrawn';
    record.applicant.withdrawnAt = new Date().toISOString();
    record.applicant.deletedAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

    record.history.unshift({
      id: crypto.randomUUID(),
      applicantId: record.applicant.id,
      fromStatus: previousStatus,
      toStatus: 'withdrawn',
      changedBy: 'Applicant',
      note: 'Voluntary withdrawal via secure link',
      changedAt: new Date().toISOString(),
    });

    await emailService.sendWithdrawalConfirmed(record.applicant.email, record.applicant.reference);
    return true;
  },

  async getOverviewMetrics() {
    const supabase = requireLiveOrMemoryClient();

    if (supabase) {
      const { data, error } = await supabase.from('applicants').select('status');
      if (error) {
        throw new Error(`Failed to compute overview metrics: ${error.message}`);
      }

      const rows = data || [];
      return {
        totalRegistrations: rows.length,
        newApplications: rows.filter((r: any) => r.status === 'application_received').length,
        underReview: rows.filter((r: any) => r.status === 'under_review').length,
        verified: rows.filter((r: any) => r.status === 'verified').length,
        additionalInfo: rows.filter((r: any) => r.status === 'additional_information_required').length,
      };
    }

    const all = Array.from(memoryStore.records.values());
    return {
      totalRegistrations: all.length,
      newApplications: all.filter((r) => r.applicant.status === 'application_received').length,
      underReview: all.filter((r) => r.applicant.status === 'under_review').length,
      verified: all.filter((r) => r.applicant.status === 'verified').length,
      additionalInfo: all.filter((r) => r.applicant.status === 'additional_information_required').length,
    };
  },

  async recordAuditLog(params: {
    actorId: string;
    actorType: string;
    action: string;
    entity: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const supabase = getSupabase();
    if (!supabase) return;

    await supabase.from('talent_audit_logs').insert({
      actor_id: params.actorId,
      actor_type: params.actorType,
      action: params.action,
      entity: params.entity,
      entity_id: params.entityId,
      metadata: params.metadata || {},
    });
  },
};
