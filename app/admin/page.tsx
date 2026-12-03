'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface Metrics {
  totalRegistrations: number;
  newApplications: number;
  underReview: number;
  verified: number;
  additionalInfo: number;
}

const statusBadgeStyles: Record<string, { bg: string; text: string }> = {
  application_received: { bg: '#E3EEFC', text: '#1D5FB8' },
  under_review: { bg: '#FFF1D6', text: '#7A4B00' },
  additional_information_required: { bg: '#FDE3E3', text: '#8A1C1C' },
  verification_pending: { bg: '#FEF3C7', text: '#92400E' },
  verified: { bg: '#DDF3E4', text: '#14532D' },
  unsuccessful: { bg: '#EDF2F7', text: '#4A5568' },
  withdrawn: { bg: '#EDF2F7', text: '#4A5568' },
};

export default function AdminOverviewPage() {
  const router = useRouter();
  const [metrics, setMetrics] = useState<Metrics>({
    totalRegistrations: 0,
    newApplications: 0,
    underReview: 0,
    verified: 0,
    additionalInfo: 0,
  });
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [provinceFilter, setProvinceFilter] = useState('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (provinceFilter !== 'all') params.set('province', provinceFilter);

      const [overviewRes, listRes] = await Promise.all([
        fetch('/api/admin/overview'),
        fetch(`/api/admin/applications?${params.toString()}`),
      ]);

      if (overviewRes.status === 401 || listRes.status === 401) {
        router.replace('/admin/login');
        return;
      }

      const overviewJson = await overviewRes.json();
      const listJson = await listRes.json();

      if (!overviewRes.ok || !listRes.ok) {
        throw new Error(overviewJson.error || listJson.error || 'Failed to load admin data');
      }

      setMetrics(overviewJson.metrics);
      setApplications(listJson.applications || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load applications');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, provinceFilter, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div style={{ padding: '32px 36px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, font: '700 28px Poppins', color: '#0F2540' }}>Talent Network overview</h1>
          <div style={{ font: '400 14px Inter', color: '#44546A', marginTop: 4 }}>
            Review, verify, and manage incoming applications.
          </div>
        </div>
        <button
          onClick={loadData}
          style={{
            background: '#fff', border: '1px solid #D5E3F5', borderRadius: 8,
            padding: '8px 16px', font: '600 13px Inter', color: '#1D5FB8', cursor: 'pointer',
          }}
        >
          Refresh Data
        </button>
      </div>

      {error && (
        <div style={{ background: '#FFF5F5', border: '1px solid #FEB2B2', borderRadius: 10, padding: '12px 16px', color: '#C53030', fontSize: 14 }}>
          {error}
        </div>
      )}

      {/* Metric Cards Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, padding: 18 }}>
          <div style={{ font: '400 13px Inter', color: '#44546A' }}>Total registrations</div>
          <div style={{ font: '700 32px Poppins', color: '#0F2540', marginTop: 4 }}>{metrics.totalRegistrations}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, padding: 18 }}>
          <div style={{ font: '400 13px Inter', color: '#44546A' }}>New applications</div>
          <div style={{ font: '700 32px Poppins', color: '#1D5FB8', marginTop: 4 }}>{metrics.newApplications}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, padding: 18 }}>
          <div style={{ font: '400 13px Inter', color: '#44546A' }}>Under review</div>
          <div style={{ font: '700 32px Poppins', color: '#B7791F', marginTop: 4 }}>{metrics.underReview}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, padding: 18 }}>
          <div style={{ font: '400 13px Inter', color: '#44546A' }}>Verified professionals</div>
          <div style={{ font: '700 32px Poppins', color: '#2F855A', marginTop: 4 }}>{metrics.verified}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, padding: 18 }}>
          <div style={{ font: '400 13px Inter', color: '#44546A' }}>Additional info required</div>
          <div style={{ font: '700 32px Poppins', color: '#C53030', marginTop: 4 }}>{metrics.additionalInfo}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
        <input
          type="text"
          placeholder="Search reference, name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            minHeight: 44, border: '1px solid #9DB4D0', borderRadius: 10,
            padding: '0 14px', font: '400 14px Inter', background: '#fff', outline: 'none',
          }}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            minHeight: 44, border: '1px solid #9DB4D0', borderRadius: 10,
            padding: '0 14px', font: '400 14px Inter', background: '#fff', cursor: 'pointer',
          }}
        >
          <option value="all">All statuses</option>
          <option value="application_received">Application Received</option>
          <option value="under_review">Under Review</option>
          <option value="additional_information_required">Additional Info Required</option>
          <option value="verification_pending">Verification Pending</option>
          <option value="verified">Verified</option>
          <option value="unsuccessful">Unsuccessful</option>
          <option value="withdrawn">Withdrawn</option>
        </select>

        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          style={{
            minHeight: 44, border: '1px solid #9DB4D0', borderRadius: 10,
            padding: '0 14px', font: '400 14px Inter', background: '#fff', cursor: 'pointer',
          }}
        >
          <option value="all">All provinces</option>
          <option value="Gauteng">Gauteng</option>
          <option value="Western Cape">Western Cape</option>
          <option value="KwaZulu-Natal">KwaZulu-Natal</option>
          <option value="Eastern Cape">Eastern Cape</option>
          <option value="Free State">Free State</option>
          <option value="Limpopo">Limpopo</option>
          <option value="Mpumalanga">Mpumalanga</option>
          <option value="North West">North West</option>
          <option value="Northern Cape">Northern Cape</option>
        </select>
      </div>

      {/* Applications Table Card */}
      <div style={{ background: '#fff', border: '1px solid #D5E3F5', borderRadius: 14, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #E1ECFA', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, font: '600 16px Poppins', color: '#0F2540' }}>Recent applications</h2>
          <span style={{ font: '400 13px Inter', color: '#718096' }}>{applications.length} matching records</span>
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', font: '500 15px Inter', color: '#44546A' }}>
            Loading applications...
          </div>
        ) : applications.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', font: '500 15px Inter', color: '#718096' }}>
            No applications match the current filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E1ECFA', fontSize: 12, color: '#44546A', textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Reference</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Applicant</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Primary Category</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Location</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600 }}>Submitted</th>
                  <th style={{ padding: '12px 18px', fontWeight: 600, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody style={{ fontSize: 14 }}>
                {applications.map((item) => {
                  const app = item.applicant;
                  const prof = item.profile;
                  const primaryCat = item.categories?.find((c: any) => c.isPrimary)?.name || 'Sales';
                  const badge = statusBadgeStyles[app.status] || { bg: '#EDF2F7', text: '#4A5568' };

                  return (
                    <tr key={app.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#1D5FB8' }}>{app.reference}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ fontWeight: 600, color: '#0F2540' }}>{app.firstName} {app.lastName}</div>
                        <div style={{ fontSize: 12, color: '#718096' }}>{prof?.jobTitle || app.email}</div>
                      </td>
                      <td style={{ padding: '14px 18px', color: '#44546A' }}>{primaryCat}</td>
                      <td style={{ padding: '14px 18px', color: '#44546A' }}>{app.city}, {app.province}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{
                          padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
                          background: badge.bg, color: badge.text, textTransform: 'capitalize', whiteSpace: 'nowrap',
                        }}>
                          {app.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', color: '#718096', fontSize: 13 }}>
                        {new Date(app.createdAt).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <Link
                          href={`/admin/applications/detail?id=${encodeURIComponent(app.id)}`}
                          style={{
                            color: '#1D5FB8', fontWeight: 600, textDecoration: 'none', fontSize: 13,
                            background: '#EEF5FF', padding: '6px 12px', borderRadius: 6,
                          }}
                        >
                          Review →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
