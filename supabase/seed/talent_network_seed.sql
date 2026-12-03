-- ==============================================================================
-- LeadVerify Talent Network — Taxonomy & System Seeds
-- Aligned with application wizard categories, skills, and industries.
-- ==============================================================================

-- 1. Categories
insert into professional_categories (slug, name, parent_group, sort_order) values
  ('sales', 'Sales', 'Sales', 1),
  ('sales-closer', 'Sales Closers & Account Executives', 'Sales', 2),
  ('sales-sdr', 'Sales Development Representatives (SDR / BDR)', 'Sales', 3),
  ('telesales', 'Outbound Telesales & Phone Pros', 'Sales', 4),
  ('business-development', 'Business development', 'Business development', 5),
  ('bd-partnerships', 'Partnerships & Strategic Alliances', 'Business development', 6),
  ('bd-manager', 'Business Development Management', 'Business development', 7),
  ('lead-generation', 'Lead generation', 'Lead generation', 8),
  ('leadgen-research', 'Prospect & Account Research', 'Lead generation', 9),
  ('leadgen-appointment', 'Appointment Setting', 'Lead generation', 10),
  ('customer-success', 'Customer success', 'Customer success', 11),
  ('cs-account-mgmt', 'Account Management & Retention', 'Customer success', 12),
  ('cs-support', 'Customer Success & Support', 'Customer success', 13),
  ('marketing', 'Marketing', 'Marketing', 14),
  ('mkt-digital', 'Digital & Performance Marketing', 'Marketing', 15),
  ('mkt-email', 'Cold & Nurture Email Marketing', 'Marketing', 16),
  ('sales-operations', 'Sales operations', 'Sales operations', 17),
  ('salesops-crm', 'CRM Architecture & Administration', 'Sales operations', 18),
  ('salesops-analytics', 'Sales Pipeline Analytics', 'Sales operations', 19)
on conflict (slug) do nothing;

-- 2. Skills
insert into skills (slug, name, active) values
  ('cold-calling', 'Cold calling', true),
  ('prospect-research', 'Prospect research', true),
  ('appointment-setting', 'Appointment setting', true),
  ('closing-deals', 'Closing deals', true),
  ('pipeline-management', 'Pipeline management', true),
  ('hubspot-salesforce', 'HubSpot / Salesforce', true),
  ('social-selling-linkedin', 'Social selling (LinkedIn)', true),
  ('b2b-objection-handling', 'B2B Objection handling', true),
  ('email-deliverability', 'Cold Email Strategy & Deliverability', true),
  ('b2b-contract-negotiation', 'B2B Contract Negotiation', true)
on conflict (slug) do nothing;

-- 3. Industries
insert into industries (slug, name, active) values
  ('saas-tech', 'Software, Cloud & Technology', true),
  ('financial-services', 'Financial Services & Insurance', true),
  ('fintech-insurance', 'Financial Services, Fintech & Insurance', true),
  ('telecoms', 'Telecommunications', true),
  ('logistics-transport', 'Logistics & Transport', true),
  ('professional-services', 'Professional Services & Consulting', true),
  ('manufacturing-industrial', 'Manufacturing & Heavy Industry', true),
  ('healthcare-pharma', 'Healthcare & Medical Devices', true),
  ('retail-ecommerce', 'Retail, FMCG & E-Commerce', true),
  ('mining-energy', 'Energy, Solar & Mining', true)
on conflict (slug) do nothing;
