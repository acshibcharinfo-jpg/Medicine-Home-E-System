import { supabase } from '../lib/supabase';
import {
  ExpiredListRequest,
  ExpiredListRow,
  ExpiredRequest,
  ExpiredRow,
  MedicineRequest,
  RequisitionRequest,
  RequisitionRow,
  StaffDashboardNotice,
  User,
  UserRole,
} from '../types';

import {
  generateDraftRefNoFromList,
  generateRefNoFromList,
  isDrugInternationalCompany,
} from '../utils/storage';

const DRAFT_SENTINEL = '__DRAFT__';
const STAFF_NOTICE_SENTINEL = '__STAFF_NOTICE__';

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
  photo_data_url?: string | null;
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
    trimmed.startsWith('data:image/webp;base64,') ||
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
    photoDataUrl: sanitizeImageDataUrl(row.photo_data_url),
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

function mapUserToDb(user: User, includePhoto = true): DbUserRow {
  const row: DbUserRow = {
    id: user.id,
    role: user.role,
    full_name: user.fullName.trim(),
    mobile: user.mobile.trim(),
    password: user.password,
    signature_data_url: sanitizeImageDataUrl(user.signatureDataUrl) || null,
    is_active: user.isActive,
    created_at: user.createdAt,
  };
  if (includePhoto) {
    row.photo_data_url = sanitizeImageDataUrl(user.photoDataUrl) || null;
  }
  return row;
}

function isMissingPhotoColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    msg.includes('photo_data_url')
  );
}

function isStaffNoticeDbRow(row: DbRequestRow): boolean {
  return (
    row.approved_by_id === STAFF_NOTICE_SENTINEL ||
    row.id.startsWith('ntc-') ||
    row.ref_no.startsWith('NTC-')
  );
}

function mapDbStaffNotice(row: DbRequestRow): StaffDashboardNotice {
  const firstMeta =
    Array.isArray(row.items) && row.items.length > 0 && typeof row.items[0] === 'object' && row.items[0] !== null
      ? (row.items[0] as {
          updatedById?: unknown;
          updatedByName?: unknown;
          updatedByRole?: unknown;
          updatedAt?: unknown;
        })
      : undefined;

  const roleValue = firstMeta?.updatedByRole;
  const updatedByRole: UserRole =
    roleValue === 'admin' || roleValue === 'manager' || roleValue === 'employee'
      ? roleValue
      : 'manager';

  return {
    staffId: row.staff_id,
    staffName: row.staff_name,
    message: row.rejection_reason || '',
    updatedById: typeof firstMeta?.updatedById === 'string' ? firstMeta.updatedById : '',
    updatedByName:
      row.approved_by_name ||
      (typeof firstMeta?.updatedByName === 'string' ? firstMeta.updatedByName : 'Management'),
    updatedByRole,
    updatedAt:
      row.reviewed_at ||
      (typeof firstMeta?.updatedAt === 'string' ? firstMeta.updatedAt : row.submitted_at),
  };
}

function isDraftDbRow(row: DbRequestRow): boolean {
  return (
    row.approved_by_id === DRAFT_SENTINEL ||
    row.rejection_reason === DRAFT_SENTINEL ||
    row.id.startsWith('drf-') ||
    row.ref_no.startsWith('DRF-')
  );
}

function isExpiredListDbRow(row: DbRequestRow): boolean {
  if (
    row.id.startsWith('expl-') ||
    row.id.startsWith('drf-expl-') ||
    row.ref_no.startsWith('EXPL-') ||
    row.ref_no.startsWith('DRF-EXPL-')
  ) {
    return true;
  }
  if (Array.isArray(row.items) && row.items.length > 0) {
    const first = row.items[0];
    if (
      typeof first === 'object' &&
      first !== null &&
      ('expiredQty' in first || 'mrp' in first)
    ) {
      return true;
    }
  }
  return false;
}

function serializeRequestItemsForDb(req: MedicineRequest): unknown {
  if (req.type !== 'expired_list') return req.items;
  const discount =
    isDrugInternationalCompany(req.companyName)
      ? 21
      : typeof req.discountPercent === 'number' && Number.isFinite(req.discountPercent)
        ? req.discountPercent
        : undefined;
  if (discount === undefined) return req.items;
  return req.items.map((item, idx) =>
    idx === 0 ? { ...item, discountPercent: discount } : item
  );
}

function mapDbRequest(row: DbRequestRow): MedicineRequest {
  const isDraft = isDraftDbRow(row);
  const base = {
    id: row.id,
    refNo: row.ref_no,
    status: (isDraft ? 'draft' : row.status) as MedicineRequest['status'],
    staffId: row.staff_id,
    staffName: row.staff_name,
    staffSignature: sanitizeImageDataUrl(row.staff_signature),
    date: row.date,
    submittedAt: row.submitted_at,
    approvedById: isDraft ? undefined : row.approved_by_id || undefined,
    approvedByName: isDraft ? undefined : row.approved_by_name || undefined,
    approvedBySignature: isDraft ? undefined : sanitizeImageDataUrl(row.approved_by_signature),
    reviewedAt: isDraft ? undefined : row.reviewed_at || undefined,
    rejectionReason: isDraft ? undefined : row.rejection_reason || undefined,
  };

  if (row.type === 'requisition') {
    const req: RequisitionRequest = {
      ...base,
      type: 'requisition',
      items: Array.isArray(row.items) ? (row.items as RequisitionRow[]) : [],
    };
    return req;
  }

  if (isExpiredListDbRow(row)) {
    const companyName = row.company_name || '';
    const rawItems = Array.isArray(row.items)
      ? (row.items as (ExpiredListRow & { discountPercent?: unknown })[])
      : [];
    const firstDiscount = rawItems[0]?.discountPercent;
    const parsedDiscount =
      isDrugInternationalCompany(companyName)
        ? 21
        : typeof firstDiscount === 'number' && Number.isFinite(firstDiscount)
          ? firstDiscount
          : undefined;
    const cleanedItems: ExpiredListRow[] = rawItems.map((item) => ({
      id: item.id,
      sl: item.sl,
      productName: item.productName,
      expiredQty: item.expiredQty,
      mrp: item.mrp,
    }));
    const expl: ExpiredListRequest = {
      ...base,
      type: 'expired_list',
      companyName,
      discountPercent: parsedDiscount,
      items: cleanedItems,
    };
    return expl;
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
  const dbType: DbRequestRow['type'] = req.type === 'requisition' ? 'requisition' : 'expired';
  return {
    id: req.id,
    ref_no: req.refNo,
    type: dbType,
    status: dbStatus,
    staff_id: req.staffId,
    staff_name: req.staffName,
    staff_signature: sanitizeImageDataUrl(req.staffSignature) || null,
    company_name: req.type === 'expired' || req.type === 'expired_list' ? req.companyName : null,
    date: req.date,
    submitted_at: req.submittedAt,
    items: serializeRequestItemsForDb(req),
    approved_by_id: req.approvedById || null,
    approved_by_name: req.approvedByName || null,
    approved_by_signature: sanitizeImageDataUrl(req.approvedBySignature) || null,
    reviewed_at: req.reviewedAt || null,
    rejection_reason: req.rejectionReason || null,
  };
}

export async function fetchAllFromSupabase(): Promise<
  ServiceResult<{
    users: User[];
    hasPhotoColumn: boolean;
    companies: string[];
    requests: MedicineRequest[];
    drafts: MedicineRequest[];
    staffNotices: StaffDashboardNotice[];
  }>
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

    const rawUsers = (usersRes.data || []) as DbUserRow[];
    const hasPhotoColumn =
      rawUsers.length > 0 && Object.prototype.hasOwnProperty.call(rawUsers[0], 'photo_data_url');

    const rawRequestRows = (requestsRes.data || []) as DbRequestRow[];
    const staffNotices = rawRequestRows
      .filter(isStaffNoticeDbRow)
      .map(mapDbStaffNotice)
      .filter((n) => n.message.trim().length > 0);

    const allMapped = rawRequestRows
      .filter((row) => !isStaffNoticeDbRow(row))
      .map(mapDbRequest);
    const drafts = allMapped.filter((r) => r.status === 'draft');
    const requests = allMapped.filter((r) => r.status !== 'draft');

    return {
      ok: true,
      data: {
        users: rawUsers.map(mapDbUser),
        hasPhotoColumn,
        companies: ((companiesRes.data || []) as DbCompanyRow[]).map((c) => c.name),
        requests,
        drafts,
        staffNotices,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function upsertUserInSupabase(user: User): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('mh_users')
    .upsert(mapUserToDb(user, true), { onConflict: 'id' });
  if (!error) return { ok: true };

  if (isMissingPhotoColumnError(error)) {
    const retry = await supabase
      .from('mh_users')
      .upsert(mapUserToDb(user, false), { onConflict: 'id' });
    return retry.error
      ? { ok: false, error: retry.error.message, code: retry.error.code }
      : { ok: true };
  }

  return { ok: false, error: error.message, code: error.code };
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
  const dbType: DbRequestRow['type'] = req.type === 'requisition' ? 'requisition' : 'expired';
  const { data: existingRows, error: fetchError } = await supabase
    .from('mh_requests')
    .select('ref_no')
    .eq('type', dbType);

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

export async function upsertDraftInSupabase(
  draft: MedicineRequest
): Promise<ServiceResult<MedicineRequest>> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };

  const dbType: DbRequestRow['type'] = draft.type === 'requisition' ? 'requisition' : 'expired';
  const basePayload = {
    type: dbType,
    status: 'rejected' as const,
    staff_id: draft.staffId,
    staff_name: draft.staffName,
    staff_signature: sanitizeImageDataUrl(draft.staffSignature) || null,
    company_name: draft.type === 'expired' || draft.type === 'expired_list' ? draft.companyName : null,
    date: draft.date,
    submitted_at: draft.submittedAt,
    items: serializeRequestItemsForDb(draft),
    approved_by_id: DRAFT_SENTINEL,
    approved_by_name: null,
    approved_by_signature: null,
    reviewed_at: null,
    rejection_reason: DRAFT_SENTINEL,
  };

  // Check if this draft already exists in Supabase; if so, update it in place.
  const { data: existingRow, error: lookupError } = await supabase
    .from('mh_requests')
    .select('id, ref_no')
    .eq('id', draft.id)
    .maybeSingle();

  if (lookupError) {
    return { ok: false, error: lookupError.message, code: lookupError.code };
  }

  if (existingRow) {
    const { error: updateError } = await supabase
      .from('mh_requests')
      .update(basePayload)
      .eq('id', draft.id);
    if (updateError) {
      return { ok: false, error: updateError.message, code: updateError.code };
    }
    const saved: MedicineRequest = {
      ...draft,
      status: 'draft',
      refNo: (existingRow as { ref_no?: string }).ref_no || draft.refNo,
    };
    return { ok: true, data: saved };
  }

  // Inserting a new draft: ensure ref_no is unique across all DRF- rows
  const usedRefNos = new Set<string>();
  const { data: existingDrafts, error: fetchError } = await supabase
    .from('mh_requests')
    .select('ref_no')
    .like('ref_no', 'DRF-%');

  if (fetchError) {
    return { ok: false, error: fetchError.message, code: fetchError.code };
  }

  if (Array.isArray(existingDrafts)) {
    for (const row of existingDrafts as { ref_no?: string }[]) {
      if (row.ref_no) usedRefNos.add(row.ref_no);
    }
  }

  let candidateRefNo =
    draft.refNo && !usedRefNos.has(draft.refNo)
      ? draft.refNo
      : generateDraftRefNoFromList(draft.type, Array.from(usedRefNos));

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const { error } = await supabase.from('mh_requests').insert({
      id: draft.id,
      ref_no: candidateRefNo,
      ...basePayload,
    });
    if (!error) {
      return {
        ok: true,
        data: { ...draft, status: 'draft', refNo: candidateRefNo },
      };
    }
    const isDuplicateRef =
      error.code === '23505' ||
      error.message.toLowerCase().includes('mh_requests_ref_no') ||
      error.message.toLowerCase().includes('duplicate key');
    if (!isDuplicateRef) {
      return { ok: false, error: error.message, code: error.code };
    }
    usedRefNos.add(candidateRefNo);
    candidateRefNo = generateDraftRefNoFromList(draft.type, Array.from(usedRefNos));
  }

  return {
    ok: false,
    error: 'Could not assign a unique draft reference number. Please try again.',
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

export async function resubmitRequestInSupabase(
  req: MedicineRequest
): Promise<ServiceResult<MedicineRequest>> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  if (req.status === 'draft') {
    return { ok: false, error: 'Draft requests cannot be resubmitted directly.' };
  }
  const cleanReq: MedicineRequest = {
    ...req,
    status: 'pending',
    approvedById: undefined,
    approvedByName: undefined,
    approvedBySignature: undefined,
    reviewedAt: undefined,
    rejectionReason: undefined,
  } as MedicineRequest;

  const { error } = await supabase
    .from('mh_requests')
    .update({
      status: 'pending',
      date: cleanReq.date,
      submitted_at: cleanReq.submittedAt,
      staff_name: cleanReq.staffName,
      staff_signature: sanitizeImageDataUrl(cleanReq.staffSignature) || null,
      company_name:
        cleanReq.type === 'expired' || cleanReq.type === 'expired_list'
          ? cleanReq.companyName
          : null,
      items: serializeRequestItemsForDb(cleanReq),
      approved_by_id: null,
      approved_by_name: null,
      approved_by_signature: null,
      reviewed_at: null,
      rejection_reason: null,
    })
    .eq('id', cleanReq.id);

  if (error) {
    return { ok: false, error: error.message, code: error.code };
  }
  return { ok: true, data: cleanReq };
}

export async function deleteRequestInSupabase(requestId: string): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mh_requests').delete().eq('id', requestId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function upsertStaffNoticeInSupabase(
  notice: StaffDashboardNotice
): Promise<ServiceResult<StaffDashboardNotice>> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const rowId = `ntc-${notice.staffId}`;
  const refNo = `NTC-${notice.staffId}`;
  const payload = {
    id: rowId,
    ref_no: refNo,
    type: 'expired' as const,
    status: 'rejected' as const,
    staff_id: notice.staffId,
    staff_name: notice.staffName,
    staff_signature: null,
    company_name: null,
    date: notice.updatedAt.slice(0, 10),
    submitted_at: notice.updatedAt,
    items: [
      {
        updatedById: notice.updatedById,
        updatedByName: notice.updatedByName,
        updatedByRole: notice.updatedByRole,
        updatedAt: notice.updatedAt,
      },
    ],
    approved_by_id: STAFF_NOTICE_SENTINEL,
    approved_by_name: notice.updatedByName,
    approved_by_signature: null,
    reviewed_at: notice.updatedAt,
    rejection_reason: notice.message,
  };
  const { error } = await supabase.from('mh_requests').upsert(payload, { onConflict: 'id' });
  return error ? { ok: false, error: error.message, code: error.code } : { ok: true, data: notice };
}

export async function deleteStaffNoticeInSupabase(staffId: string): Promise<ServiceResult> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const rowId = `ntc-${staffId}`;
  const byId = await supabase.from('mh_requests').delete().eq('id', rowId);
  if (byId.error) {
    return { ok: false, error: byId.error.message, code: byId.error.code };
  }
  const bySentinel = await supabase
    .from('mh_requests')
    .delete()
    .eq('staff_id', staffId)
    .eq('approved_by_id', STAFF_NOTICE_SENTINEL);
  return bySentinel.error
    ? { ok: false, error: bySentinel.error.message, code: bySentinel.error.code }
    : { ok: true };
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

    let insUsers = await supabase
      .from('mh_users')
      .insert(defaultUsers.map((u) => mapUserToDb(u, true)));
    if (insUsers.error && isMissingPhotoColumnError(insUsers.error)) {
      insUsers = await supabase
        .from('mh_users')
        .insert(defaultUsers.map((u) => mapUserToDb(u, false)));
    }
    if (insUsers.error) return { ok: false, error: insUsers.error.message };

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Reset failed.' };
  }
}
