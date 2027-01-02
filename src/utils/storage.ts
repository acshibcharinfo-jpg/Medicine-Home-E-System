import { MedicineRequest, RequestType, StaffDashboardNotice, User } from '../types';

export const BRAND_INFO = {
  name: 'Medicine Home',
  address: 'Liton Chowdhury Square, Shibchar, Madaripur',
  telephone: '02478811770',
  email: 'medicinehome7930@gmail',
} as const;

export const STORAGE_KEYS = {
  users: 'mh_users_v2',
  requests: 'mh_requests_v2',
  companies: 'mh_companies_v2',
  session: 'mh_session_user_id_v2',
  drafts: 'mh_drafts_v1',
  staffNotices: 'mh_staff_notices_v1',
} as const;

export const DEFAULT_COMPANIES: string[] = [
  'Square Pharmaceuticals PLC',
  'Incepta Pharmaceuticals Ltd.',
  'Beximco Pharmaceuticals Ltd.',
  'Renata PLC',
  'Opsonin Pharma Ltd.',
  'ACME Laboratories Ltd.',
  'Eskayef Pharmaceuticals Ltd.',
  'Aristopharma Ltd.',
  'Healthcare Pharmaceuticals Ltd.',
  'Drug International Ltd.',
  'Radiant Pharmaceuticals Ltd.',
  'Popular Pharmaceuticals Ltd.',
];

// Clean handwritten-style vector signature data URLs for seeded demo accounts
function createDemoSignature(pathD: string, label: string, color = '#0F2E4C'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="80" viewBox="0 0 260 80">
    <path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="16" y="70" font-family="serif" font-style="italic" font-size="11" fill="#475569">${label}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export const DEMO_ADMIN_ID = 'usr-admin-1';
export const DEMO_MANAGER_ID = 'usr-mgr-1';
export const DEMO_EMPLOYEE_ID = 'usr-emp-1';

export const SEED_USERS: User[] = [
  {
    id: DEMO_ADMIN_ID,
    role: 'admin',
    fullName: 'System Administrator',
    mobile: 'Admin',
    password: 'Admin',
    isActive: true,
    createdAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: DEMO_MANAGER_ID,
    role: 'manager',
    fullName: 'Md. Rafiqul Islam',
    mobile: '01711000222',
    password: '1234',
    signatureDataUrl: createDemoSignature(
      'M18 48 C28 18, 42 18, 38 46 C46 28, 56 26, 62 44 C70 36, 78 24, 92 42 C102 48, 114 34, 128 38 C142 42, 152 24, 166 36 C178 46, 198 30, 232 32 M30 56 L216 50',
      'R. Islam'
    ),
    isActive: true,
    createdAt: '2026-01-12T10:15:00.000Z',
  },
  {
    id: DEMO_EMPLOYEE_ID,
    role: 'employee',
    fullName: 'Tanvir Ahmed',
    mobile: '01812000333',
    password: '1234',
    signatureDataUrl: createDemoSignature(
      'M20 26 L78 22 M44 24 C42 42, 34 52, 48 48 C62 44, 72 32, 86 44 C96 50, 110 34, 126 42 C142 48, 164 34, 198 38',
      'T. Ahmed',
      '#1E293B'
    ),
    isActive: true,
    createdAt: '2026-01-15T11:30:00.000Z',
  },
  {
    id: 'usr-emp-2',
    role: 'employee',
    fullName: 'Nusrat Jahan',
    mobile: '01913000444',
    password: '1234',
    signatureDataUrl: createDemoSignature(
      'M22 50 L36 18 L52 48 L66 20 C76 44, 88 38, 102 42 C116 46, 128 28, 146 40 C162 48, 184 36, 208 38',
      'N. Jahan',
      '#1E293B'
    ),
    isActive: true,
    createdAt: '2026-01-18T14:20:00.000Z',
  },
];

function offsetDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export const SEED_REQUESTS: MedicineRequest[] = [
  {
    id: 'req-seed-1',
    refNo: 'REQ-2026-001',
    type: 'requisition',
    status: 'pending',
    staffId: DEMO_EMPLOYEE_ID,
    staffName: 'Tanvir Ahmed',
    staffSignature: SEED_USERS[2].signatureDataUrl,
    date: offsetDate(0),
    submittedAt: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
    items: [
      {
        id: 'rr-1',
        sl: 1,
        productName: 'Napa Extra 500mg/65mg Tablet',
        barcode: '8941100123451',
        stockQty: '12',
        stockUnit: 'Pcs',
        orderQty: '10',
        orderUnit: 'Box',
        companyName: 'Beximco Pharmaceuticals Ltd.',
      },
      {
        id: 'rr-2',
        sl: 2,
        productName: 'Seclo 20mg Capsule',
        barcode: '8941100234562',
        stockQty: '8',
        stockUnit: 'Pcs',
        orderQty: '60',
        orderUnit: 'Pcs',
        companyName: 'Square Pharmaceuticals PLC',
      },
      {
        id: 'rr-3',
        sl: 3,
        productName: 'Sergel 20mg Capsule',
        barcode: '8941100345673',
        stockQty: '1',
        stockUnit: 'Box',
        orderQty: '8',
        orderUnit: 'Box',
        companyName: 'Healthcare Pharmaceuticals Ltd.',
      },
      {
        id: 'rr-4',
        sl: 4,
        productName: 'Monas 10mg Tablet',
        barcode: '8941100456784',
        stockQty: '4',
        stockUnit: 'Pcs',
        orderQty: '50',
        orderUnit: 'Pcs',
        companyName: 'ACME Laboratories Ltd.',
      },
    ],
  },
  {
    id: 'exp-seed-1',
    refNo: 'EXP-2026-001',
    type: 'expired',
    status: 'pending',
    staffId: 'usr-emp-2',
    staffName: 'Nusrat Jahan',
    staffSignature: SEED_USERS[3].signatureDataUrl,
    companyName: 'Square Pharmaceuticals PLC',
    date: offsetDate(0),
    submittedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    items: [
      {
        id: 'er-1',
        sl: 1,
        productName: 'Alatrol 10mg Tablet',
        barcode: '8941100567895',
        qty: '14',
        commentType: 'expired',
        expiryDate: '2026-11-30',
        comment: 'Expired (Exp: 30/11/2026)',
      },
      {
        id: 'er-2',
        sl: 2,
        productName: 'Fexo 120mg Tablet',
        barcode: '8941100678906',
        qty: '6',
        commentType: 'damage',
        comment: 'Damage',
      },
      {
        id: 'er-3',
        sl: 3,
        productName: 'Tufnil 200mg Tablet',
        barcode: '8941100789017',
        qty: '9',
        commentType: 'expired',
        expiryDate: '2026-12-15',
        comment: 'Expired (Exp: 15/12/2026)',
      },
    ],
  },
  {
    id: 'req-seed-2',
    refNo: 'REQ-2026-002',
    type: 'requisition',
    status: 'approved',
    staffId: DEMO_EMPLOYEE_ID,
    staffName: 'Tanvir Ahmed',
    staffSignature: SEED_USERS[2].signatureDataUrl,
    date: offsetDate(-2),
    submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    approvedById: DEMO_MANAGER_ID,
    approvedByName: 'Md. Rafiqul Islam',
    approvedBySignature: SEED_USERS[1].signatureDataUrl,
    reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString(),
    items: [
      {
        id: 'rr-21',
        sl: 1,
        productName: 'Maxpro 20mg Capsule',
        barcode: '8941100890128',
        stockQty: '6',
        stockUnit: 'Pcs',
        orderQty: '9',
        orderUnit: 'Box',
        companyName: 'Renata PLC',
      },
      {
        id: 'rr-22',
        sl: 2,
        productName: 'Pantonix 20mg Tablet',
        barcode: '8941100901239',
        stockQty: '10',
        stockUnit: 'Pcs',
        orderQty: '75',
        orderUnit: 'Pcs',
        companyName: 'Incepta Pharmaceuticals Ltd.',
      },
      {
        id: 'rr-23',
        sl: 3,
        productName: 'Bizoran 5/20mg Tablet',
        barcode: '8941100112233',
        stockQty: '3',
        stockUnit: 'Pcs',
        orderQty: '4',
        orderUnit: 'Box',
        companyName: 'Beximco Pharmaceuticals Ltd.',
      },
    ],
  },
  {
    id: 'exp-seed-2',
    refNo: 'EXP-2026-002',
    type: 'expired',
    status: 'approved',
    staffId: DEMO_EMPLOYEE_ID,
    staffName: 'Tanvir Ahmed',
    staffSignature: SEED_USERS[2].signatureDataUrl,
    companyName: 'Incepta Pharmaceuticals Ltd.',
    date: offsetDate(-4),
    submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 96).toISOString(),
    approvedById: DEMO_MANAGER_ID,
    approvedByName: 'Md. Rafiqul Islam',
    approvedBySignature: SEED_USERS[1].signatureDataUrl,
    reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 90).toISOString(),
    items: [
      {
        id: 'er-21',
        sl: 1,
        productName: 'Ciprocin 500mg Tablet',
        barcode: '8941100334455',
        qty: '5',
        commentType: 'expired',
        expiryDate: '2026-10-20',
        comment: 'Expired (Exp: 20/10/2026)',
      },
      {
        id: 'er-22',
        sl: 2,
        productName: 'Amodis 400mg Tablet',
        barcode: '8941100667788',
        qty: '11',
        commentType: 'damage',
        comment: 'Damage',
      },
    ],
  },
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadUsers(): User[] {
  const existing = safeReadJson<User[] | null>(STORAGE_KEYS.users, null);
  if (!existing || !Array.isArray(existing) || existing.length === 0) {
    safeWriteJson(STORAGE_KEYS.users, SEED_USERS);
    return SEED_USERS;
  }
  let migrated = false;
  const updated = existing.map((u) => {
    if (
      u.id === DEMO_ADMIN_ID &&
      u.mobile.trim().toLowerCase() === 'admin' &&
      u.password === '1234'
    ) {
      migrated = true;
      return { ...u, mobile: 'Admin', password: 'Admin' };
    }
    return u;
  });
  if (migrated) {
    safeWriteJson(STORAGE_KEYS.users, updated);
  }
  return updated;
}

export function saveUsers(users: User[]): boolean {
  return safeWriteJson(STORAGE_KEYS.users, users);
}

export function isDefaultCompany(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return DEFAULT_COMPANIES.some((c) => c.toLowerCase() === normalized);
}

export function loadRequests(): MedicineRequest[] {
  const existing = safeReadJson<MedicineRequest[] | null>(STORAGE_KEYS.requests, null);
  if (!existing || !Array.isArray(existing)) {
    safeWriteJson(STORAGE_KEYS.requests, []);
    return [];
  }
  return existing;
}

function stripDuplicateSignatures(items: MedicineRequest[]): MedicineRequest[] {
  return items.map((item) => ({
    ...item,
    staffSignature: undefined,
    approvedBySignature: undefined,
  }));
}

export function saveRequests(requests: MedicineRequest[]): boolean {
  if (safeWriteJson(STORAGE_KEYS.requests, requests)) return true;
  return safeWriteJson(STORAGE_KEYS.requests, stripDuplicateSignatures(requests));
}

export function loadDrafts(): MedicineRequest[] {
  const existing = safeReadJson<MedicineRequest[] | null>(STORAGE_KEYS.drafts, null);
  if (!existing || !Array.isArray(existing)) {
    return [];
  }
  return existing;
}

export function saveDrafts(drafts: MedicineRequest[]): boolean {
  return safeWriteJson(STORAGE_KEYS.drafts, stripDuplicateSignatures(drafts));
}

export function loadCompanies(): string[] {
  const existing = safeReadJson<string[] | null>(STORAGE_KEYS.companies, null);
  if (!existing || !Array.isArray(existing)) {
    safeWriteJson(STORAGE_KEYS.companies, DEFAULT_COMPANIES);
    return [...DEFAULT_COMPANIES];
  }
  return existing;
}

export function saveCompanies(companies: string[]): boolean {
  return safeWriteJson(STORAGE_KEYS.companies, companies);
}

export function loadStaffNotices(): StaffDashboardNotice[] {
  const existing = safeReadJson<StaffDashboardNotice[] | null>(STORAGE_KEYS.staffNotices, null);
  if (!existing || !Array.isArray(existing)) {
    return [];
  }
  return existing;
}

export function saveStaffNotices(notices: StaffDashboardNotice[]): boolean {
  return safeWriteJson(STORAGE_KEYS.staffNotices, notices);
}

export function resetAllSystemData(): {
  users: User[];
  requests: MedicineRequest[];
  companies: string[];
} {
  const freshUsers = [...SEED_USERS];
  const freshRequests: MedicineRequest[] = [];
  const freshCompanies = [...DEFAULT_COMPANIES];
  try {
    localStorage.removeItem('mh_users_v1');
    localStorage.removeItem('mh_requests_v1');
    localStorage.removeItem('mh_companies_v1');
    localStorage.removeItem('mh_session_user_id_v1');
  } catch {
    // ignore storage errors
  }
  safeWriteJson(STORAGE_KEYS.users, freshUsers);
  safeWriteJson(STORAGE_KEYS.requests, freshRequests);
  safeWriteJson(STORAGE_KEYS.companies, freshCompanies);
  safeWriteJson(STORAGE_KEYS.drafts, []);
  safeWriteJson(STORAGE_KEYS.staffNotices, []);
  return {
    users: freshUsers,
    requests: freshRequests,
    companies: freshCompanies,
  };
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.session);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(STORAGE_KEYS.session, userId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.session);
    }
  } catch {
    // ignore storage errors
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nextSequenceNumber(existingRefNos: string[], prefix: string): number {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}(\\d+)$`, 'i');
  let maxNum = 0;
  for (const ref of existingRefNos) {
    const match = ref.trim().match(pattern);
    if (!match) continue;
    const num = Number.parseInt(match[1], 10);
    if (Number.isFinite(num) && num > maxNum) {
      maxNum = num;
    }
  }
  return maxNum + 1;
}

export function generateRefNoFromList(type: RequestType, existingRefNos: string[]): string {
  const year = new Date().getFullYear();
  const shortCode = type === 'requisition' ? 'REQ' : type === 'expired_list' ? 'EXPL' : 'EXP';
  const prefix = `${shortCode}-${year}-`;
  const nextNum = nextSequenceNumber(existingRefNos, prefix);
  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

export function generateRefNo(type: RequestType, existing: MedicineRequest[]): string {
  return generateRefNoFromList(
    type,
    existing.map((r) => r.refNo)
  );
}

export function generateDraftRefNoFromList(
  type: RequestType,
  existingRefNos: string[]
): string {
  const prefix =
    type === 'requisition' ? 'DRF-REQ-' : type === 'expired_list' ? 'DRF-EXPL-' : 'DRF-EXP-';
  const nextNum = nextSequenceNumber(existingRefNos, prefix);
  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

export function generateDraftRefNo(
  type: RequestType,
  existingDrafts: MedicineRequest[]
): string {
  return generateDraftRefNoFromList(
    type,
    existingDrafts.map((d) => d.refNo)
  );
}

export function getFormTypeTitle(type: RequestType): string {
  if (type === 'requisition') return 'Requisition From';
  if (type === 'expired_list') return 'Expired List';
  return 'Expired Medicine List';
}

export function parseMrpNumber(value: string | number | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const cleaned = String(value).replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function isDrugInternationalCompany(companyName: string | undefined | null): boolean {
  if (!companyName) return false;
  return companyName.trim().toLowerCase() === 'drug international ltd.';
}

export function formatMrpNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const raw = Number.isInteger(abs) ? String(abs) : abs.toFixed(2);
  const [intPart, decPart] = raw.split('.');
  const formattedInt =
    intPart.length > 3
      ? `${intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${intPart.slice(-3)}`
      : intPart;
  return decPart !== undefined ? `${sign}${formattedInt}.${decPart}` : `${sign}${formattedInt}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function formatTimestamp(isoString?: string): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function readImageAsDataUrl(file: File, maxBytes = 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      reject(new Error('Please upload a PNG or JPG image file.'));
      return;
    }
    if (file.size > maxBytes) {
      reject(new Error('Signature image must be smaller than 1 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const MAX_USER_PHOTO_BYTES = 100 * 1024; // 100 KB

export function readProfilePhotoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      reject(new Error('Please upload a PNG, JPG, or WebP image file.'));
      return;
    }
    if (file.size > MAX_USER_PHOTO_BYTES) {
      const kb = Math.ceil(file.size / 1024);
      reject(new Error(`Profile photo must be 100 KB or smaller (selected: ${kb} KB).`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}
