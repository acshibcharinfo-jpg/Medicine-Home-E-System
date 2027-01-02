export type UserRole = 'admin' | 'employee' | 'manager';

export type RequestType = 'requisition' | 'expired' | 'expired_list';

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'draft';

export interface User {
  id: string;
  role: UserRole;
  fullName: string;
  mobile: string; // Also used as login ID (Admin uses 'admin' or mobile)
  password: string;
  signatureDataUrl?: string; // base64 PNG/JPG data URL
  photoDataUrl?: string; // base64 PNG/JPG/WebP profile photo (<= 100 KB)
  isActive: boolean;
  createdAt: string;
}

export type QuantityUnit = 'Pcs' | 'Box';

export interface RequisitionRow {
  id: string;
  sl: number;
  productName: string;
  barcode: string;
  stockQty: string;
  stockUnit?: QuantityUnit;
  orderQty: string;
  orderUnit?: QuantityUnit;
  orderBoxTotal?: string; // Total pieces in the box(es) when orderUnit === 'Box'
  companyName: string;
}

export type ExpiredCommentType = 'expired' | 'damage' | '';

export interface ExpiredRow {
  id: string;
  sl: number;
  productName: string;
  barcode: string;
  qty: string;
  commentType?: ExpiredCommentType;
  expiryDate?: string; // YYYY-MM-DD when commentType === 'expired'
  comment: string;
  companyName?: string;
}

export interface ExpiredListRow {
  id: string;
  sl: number;
  productName: string;
  expiredQty: string;
  mrp: string;
}

export interface RequisitionRequest {
  id: string;
  refNo: string;
  type: 'requisition';
  status: RequestStatus;
  staffId: string;
  staffName: string;
  staffSignature?: string;
  date: string; // YYYY-MM-DD
  submittedAt: string; // ISO string
  items: RequisitionRow[];
  approvedById?: string;
  approvedByName?: string;
  approvedBySignature?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface ExpiredRequest {
  id: string;
  refNo: string;
  type: 'expired';
  status: RequestStatus;
  staffId: string;
  staffName: string;
  staffSignature?: string;
  companyName: string;
  date: string; // YYYY-MM-DD
  submittedAt: string; // ISO string
  items: ExpiredRow[];
  approvedById?: string;
  approvedByName?: string;
  approvedBySignature?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface ExpiredListRequest {
  id: string;
  refNo: string;
  type: 'expired_list';
  status: RequestStatus;
  staffId: string;
  staffName: string;
  staffSignature?: string;
  companyName: string;
  discountPercent?: number;
  date: string; // YYYY-MM-DD
  submittedAt: string; // ISO string
  items: ExpiredListRow[];
  approvedById?: string;
  approvedByName?: string;
  approvedBySignature?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export type MedicineRequest = RequisitionRequest | ExpiredRequest | ExpiredListRequest;

export interface StaffDashboardNotice {
  staffId: string;
  staffName: string;
  message: string;
  updatedById: string;
  updatedByName: string;
  updatedByRole: UserRole;
  updatedAt: string;
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}
