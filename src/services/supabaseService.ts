import { supabase } from '../lib/supabase';
import {
  ExpiredRequest,
  ExpiredRow,
  MedicineRequest,
  RequisitionRequest,
  RequisitionRow,
  User,
  UserRole,
} from '../types';

import { generateRefNoFromList } from '../utils/storage';

export interface ServiceResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

interface DbUserRow {
  id: string;
  role: UserRole;
  full_name: string;
  mobile: string;
  password: string;
  signature_data_url: string | null;
  is_active: boolean;
  created_at: string;
}

interface DbCompanyRow {
  name: string;
  is_default: boolean;
}

interface DbRequestRow {
  id: string;
  ref_no: string;
  type: 'requisition' | 'expired';
  status: 'pending' | 'approved' | 'rejected';
  staff_id: string;
  staff_name: string;
  staff_signature: string | null;
  company_name: string | null;
  date: string;
  submitted_at: string;
  items: unknown;
  approved_by_id: string | null;
  approved_by_name: string | null;
  approved_by_signature: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
}

function sanitizeImageDataUrl(value: string | null | undefined): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/jpg;base64,') ||
    trimmed.startsWith('data:image/svg+xml;base64,')
  ) {
    return trimmed;
  }
  return undefined;
}

function mapDbUser(row: DbUserRow): User {
  return {
    id: row.id,
    role: row.role,
    fullName: row.full_name,
    mobile: row.mobile,
    password: row.password,
    signatureDataUrl: sanitizeImageDataUrl(row.signature_data_url),
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

function mapUserToDb(user: User): DbUserRow {
  return {
    id: user.id,
    role: user.role,
    full_name: user.fullName.trim(),
    mobile: user.mobile.trim(),
    password: user.password,
    signature_data_url: sanitizeImageDataUrl(user.signatureDataUrl) || null,
    is_active: user.isActive,
    created_at: user.createdAt,
  };
}

function mapDbRequest(row: DbRequestRow): MedicineRequest {
  const base = {
    id: row.id,
    refNo: row.ref_no,
    status: row.status,
    staffId: row.staff_id,
    staffName: row.staff_name,
    staffSignature: sanitizeImageDataUrl(row.staff_signature),
    date: row.date,
    submittedAt: row.submitted_at,
    approvedById: row.approved_by_id || undefined,
    approvedByName: row.approved_by_name || undefined,
    approvedBySignature: sanitizeImageDataUrl(row.approved_by_signature),
    reviewedAt: row.reviewed_at || undefined,
    rejectionReason: row.rejection_reason || undefined,
  };

  if (row.type === 'requisition') {
    const req: RequisitionRequest = {
      ...base,
      type: 'requisition',
      items: Array.isArray(row.items) ? (row.items as RequisitionRow[]) : [],
    };
    return req;
  }

  const exp: ExpiredRequest = {
    ...base,
    type: 'expired',
    companyName: row.company_name || '',
    items: Array.isArray(row.items) ? (row.items as ExpiredRow[]) : [],
  };
  return exp;
}

function mapRequestToDb(req: MedicineRequest): DbRequestRow {
  const dbStatus: DbRequestRow['status'] = req.status === 'draft' ? 'pending' : req.status;
  return {
    id: req.id,
    ref_no: req.refNo,
    type: req.type,
    status: dbStatus,
    staff_id: req.staffId,
    staff_name: req.staffName,
    staff_signature: sanitizeImageDataUrl(req.staffSignature) || null,
    company_name: req.type === 'expired' ? req.companyName : null,
    date: req.date,
    submitted_at: req.submittedAt,
    items: req.items,
    approved_by_id: req.approvedById || null,
    approved_by_name: req.approvedByName || null,
    approved_by_signature: sanitizeImageDataUrl(req.approvedBySignature) || null,
    reviewed_at: req.reviewedAt || null,
    rejection_reason: req.rejectionReason || null,
  };
}

export async function fetchAllFromSupabase(): Promise<
  ServiceResult<{ users: User[]; companies: string[]; requests: MedicineRequest[] }>
> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  try {
    const [usersRes, companiesRes, requestsRes] = await Promise.all([
      supabase.from('mh_users').select('*').order('created_at', { ascending: true }),
      supabase.from('mh_companies').select('name, is_default').order('name', { ascending: true }),
      supabase.from('mh_requests').select('*').order('submitted_at', { ascending: false }),
    ]);

    if (usersRes.error) return { ok: false, error: usersRes.error.message };
    if (companiesRes.error) return { ok: false, error: companiesRes.error.message };
    if (requestsRes.error) return { ok: false, error: requestsRes.error.message };

    return {
      ok: true,
      data: {
        users: ((usersRes.data || []) as DbUserRow[]).map(mapDbUser),
        companies: ((companiesRes.data || []) as DbCompanyRow[]).map((c) => c.name),
        requests: ((requestsRes.data || []) as DbRequestRow[]).map(mapDbRequest),
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function upsertUserInSupabase(user: User): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mh_users').upsert(mapUserToDb(user), { onConflict: 'id' });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteUserInSupabase(userId: string): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mh_users').delete().eq('id', userId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function addCompanyInSupabase(
  name: string,
  isDefault: boolean
): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('mh_companies')
    .upsert({ name: name.trim(), is_default: isDefault }, { onConflict: 'name' });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteCompanyInSupabase(name: string): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mh_companies').delete().eq('name', name);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function restoreDefaultCompaniesInSupabase(
  defaults: string[]
): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const rows = defaults.map((name) => ({ name, is_default: true }));
  const { error } = await supabase
    .from('mh_companies')
    .upsert(rows, { onConflict: 'name', ignoreDuplicates: true });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function insertRequestInSupabase(req: MedicineRequest): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  if (req.status === 'draft') {
    return { ok: false, error: 'Draft requests are stored locally and cannot be inserted.' };
  }
  const { error } = await supabase.from('mh_requests').insert(mapRequestToDb(req));
  return error ? { ok: false, error: error.message, code: error.code } : { ok: true };
}

export async function insertRequestWithUniqueRefNo(
  req: MedicineRequest
): Promise<ServiceResult<MedicineRequest>> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  if (req.status === 'draft') {
    return { ok: false, error: 'Draft requests are stored locally and cannot be inserted.' };
  }

  const usedRefNos = new Set<string>();
  const { data: existingRows, error: fetchError } = await supabase
    .from('mh_requests')
    .select('ref_no')
    .eq('type', req.type);

  if (fetchError) {
    return { ok: false, error: fetchError.message, code: fetchError.code };
  }

  if (Array.isArray(existingRows)) {
    for (const row of existingRows as { ref_no?: string }[]) {
      if (row.ref_no) usedRefNos.add(row.ref_no);
    }
  }

  let candidateRefNo =
    req.refNo && !usedRefNos.has(req.refNo)
      ? req.refNo
      : generateRefNoFromList(req.type, Array.from(usedRefNos));

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate: MedicineRequest = { ...req, refNo: candidateRefNo };
    const { error } = await supabase.from('mh_requests').insert(mapRequestToDb(candidate));
    if (!error) {
      return { ok: true, data: candidate };
    }
    const isDuplicateRef =
      error.code === '23505' ||
      error.message.toLowerCase().includes('mh_requests_ref_no') ||
      error.message.toLowerCase().includes('duplicate key');
    if (!isDuplicateRef) {
      return { ok: false, error: error.message, code: error.code };
    }
    usedRefNos.add(candidateRefNo);
    candidateRefNo = generateRefNoFromList(req.type, Array.from(usedRefNos));
  }

  return {
    ok: false,
    error: 'Could not assign a unique reference number. Please try again.',
  };
}

export async function updateRequestStatusInSupabase(
  requestId: string,
  updates: {
    status: 'approved' | 'rejected';
    approvedById: string;
    approvedByName: string;
    approvedBySignature?: string;
    reviewedAt: string;
    rejectionReason?: string;
  }
): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('mh_requests')
    .update({
      status: updates.status,
      approved_by_id: updates.approvedById,
      approved_by_name: updates.approvedByName,
      approved_by_signature: sanitizeImageDataUrl(updates.approvedBySignature) || null,
      reviewed_at: updates.reviewedAt,
      rejection_reason: updates.rejectionReason || null,
    })
    .eq('id', requestId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteRequestInSupabase(requestId: string): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mh_requests').delete().eq('id', requestId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function resetSystemInSupabase(
  defaultUsers: User[],
  defaultCompanies: string[]
): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  try {
    // Clear all requests
    const delReq = await supabase.from('mh_requests').delete().neq('id', '');
    if (delReq.error) return { ok: false, error: delReq.error.message };

    // Replace companies with defaults
    const delComp = await supabase.from('mh_companies').delete().neq('name', '');
    if (delComp.error) return { ok: false, error: delComp.error.message };

    const insComp = await supabase
      .from('mh_companies')
      .insert(defaultCompanies.map((name) => ({ name, is_default: true })));
    if (insComp.error) return { ok: false, error: insComp.error.message };

    // Replace users with defaults
    const delUsers = await supabase.from('mh_users').delete().neq('id', '');
    if (delUsers.error) return { ok: false, error: delUsers.error.message };

    const insUsers = await supabase.from('mh_users').insert(defaultUsers.map(mapUserToDb));
    if (insUsers.error) return { ok: false, error: insUsers.error.message };

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Reset failed.' };
  }
}
