import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardPlus,
  PackageMinus,
  CheckCircle2,
  Plus,
  Minus,
  Send,
  Eye,
  Printer,
  Download,
  RotateCcw,
  Search,
  FileEdit,
  Save,
  Trash2,
  Settings,
  AlertTriangle,
  ClipboardList,
  Megaphone,
} from 'lucide-react';
import {
  ExpiredCommentType,
  ExpiredListRequest,
  ExpiredListRow,
  ExpiredRequest,
  ExpiredRow,
  MedicineRequest,
  QuantityUnit,
  RequisitionRequest,
  RequisitionRow,
  StaffDashboardNotice,
  User,
} from '../types';
import {
  formatDisplayDate,
  formatMrpNumber,
  formatTimestamp,
  generateDraftRefNo,
  generateId,
  generateRefNo,
  getFormTypeTitle,
  getTodayISO,
  isDrugInternationalCompany,
  parseMrpNumber,
} from '../utils/storage';
import { AppShell, NavItem } from './AppShell';
import { FormHeader } from './FormHeader';
import { AccountSettingsPanel } from './AccountSettingsPanel';

type EmployeeTab =
  | 'dashboard'
  | 'requisition'
  | 'expired'
  | 'expired_list'
  | 'drafts'
  | 'rejected'
  | 'approved'
  | 'settings';

interface EmployeePanelProps {
  currentUser: User;
  users: User[];
  requests: MedicineRequest[];
  drafts: MedicineRequest[];
  staffNotices: StaffDashboardNotice[];
  companies: string[];
  onLogout: () => void;
  onUpdateProfile: (updated: User) => Promise<{ ok: boolean; error?: string }>;
  onSubmitRequest: (
    req: MedicineRequest
  ) => Promise<{ ok: boolean; request?: MedicineRequest; error?: string }>;
  onResubmitRequest: (
    req: MedicineRequest
  ) => Promise<{ ok: boolean; request?: MedicineRequest; error?: string }>;
  onDeleteRejectedRequest: (requestId: string) => Promise<void> | void;
  onSaveDraft: (
    draft: MedicineRequest
  ) => Promise<{ ok: boolean; draft?: MedicineRequest; error?: string }> | boolean;
  onDeleteDraft: (draftId: string) => Promise<void> | void;
  onAddCompany: (companyName: string) => boolean | void;
  onPreviewRequest: (req: MedicineRequest) => void;
  onPrintRequest: (req: MedicineRequest) => void;
  onDownloadRequest: (req: MedicineRequest) => void;
  onNotify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

function StaffDashboardTicker({ notice }: { notice?: StaffDashboardNotice }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLSpanElement>(null);

  const hasNotice = Boolean(notice && notice.message.trim());
  const displayText = hasNotice && notice
    ? notice.message.trim()
    : 'No active notice from Manager or Admin at this moment.';

  useEffect(() => {
    const updateDuration = () => {
      const track = trackRef.current;
      const copy = copyRef.current;
      if (!track) return;
      const widthPx = copy?.offsetWidth || 0;
      const pixelsPerSecond = 52;
      const fallbackSec = Math.max(16, Math.round(12 + displayText.length * 0.24));
      const durationSec =
        widthPx > 0 ? Math.max(16, Math.round(widthPx / pixelsPerSecond)) : fallbackSec;
      track.style.setProperty('--mh-ticker-duration', `${durationSec}s`);
    };

    updateDuration();
    if (typeof ResizeObserver === 'undefined' || !copyRef.current) {
      return;
    }
    const observer = new ResizeObserver(updateDuration);
    observer.observe(copyRef.current);
    return () => observer.disconnect();
  }, [displayText]);

  return (
    <div
      className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden shadow-xs"
      aria-label="Staff Dashboard Notice Scroll Bar"
    >
      <div className="flex items-stretch">
        <div className="bg-[#0B6B53] text-white px-3.5 py-2.5 flex items-center gap-2 shrink-0 text-xs font-semibold">
          <Megaphone className="w-3.5 h-3.5 shrink-0" />
          <span>Notice</span>
        </div>
        <div className="flex-1 min-w-0 overflow-hidden bg-[#F2F8F6] py-2.5 group relative flex items-center">
          <div
            ref={trackRef}
            className="mh-ticker-track inline-flex items-center whitespace-nowrap will-change-transform group-hover:[animation-play-state:paused]"
          >
            <span
              ref={copyRef}
              className={`min-w-full shrink-0 pr-16 text-sm ${
                hasNotice ? 'font-medium text-[#0F1D18]' : 'text-[#556A62]'
              }`}
            >
              {displayText}
              {hasNotice && notice && (
                <span className="ml-4 text-xs font-normal text-[#556A62]">
                  — {notice.updatedByName} ({notice.updatedByRole === 'admin' ? 'Admin' : 'Manager'})
                </span>
              )}
            </span>
            <span
              aria-hidden="true"
              className={`min-w-full shrink-0 pr-16 text-sm ${
                hasNotice ? 'font-medium text-[#0F1D18]' : 'text-[#556A62]'
              }`}
            >
              {displayText}
              {hasNotice && notice && (
                <span className="ml-4 text-xs font-normal text-[#556A62]">
                  — {notice.updatedByName} ({notice.updatedByRole === 'admin' ? 'Admin' : 'Manager'})
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function createEmptyReqRow(sl: number): RequisitionRow {
  return {
    id: generateId('rr'),
    sl,
    productName: '',
    barcode: '',
    stockQty: '',
    stockUnit: 'Pcs',
    orderQty: '',
    orderUnit: 'Pcs',
    orderBoxTotal: '',
    companyName: '',
  };
}

function createEmptyExpRow(sl: number): ExpiredRow {
  return {
    id: generateId('er'),
    sl,
    productName: '',
    barcode: '',
    qty: '',
    commentType: '',
    expiryDate: '',
    comment: '',
    companyName: '',
  };
}

function createEmptyExplRow(sl: number): ExpiredListRow {
  return {
    id: generateId('explr'),
    sl,
    productName: '',
    expiredQty: '',
    mrp: '',
  };
}

export function EmployeePanel({
  currentUser,
  users,
  requests,
  drafts,
  staffNotices,
  companies,
  onLogout,
  onUpdateProfile,
  onSubmitRequest,
  onResubmitRequest,
  onDeleteRejectedRequest,
  onSaveDraft,
  onDeleteDraft,
  onAddCompany,
  onPreviewRequest,
  onPrintRequest,
  onDownloadRequest,
  onNotify,
}: EmployeePanelProps) {
  const [activeTab, setActiveTab] = useState<EmployeeTab>('dashboard');

  // Requisition form state
  const [reqDate, setReqDate] = useState<string>(getTodayISO());
  const [reqRows, setReqRows] = useState<RequisitionRow[]>([
    createEmptyReqRow(1),
    createEmptyReqRow(2),
    createEmptyReqRow(3),
  ]);
  const [reqError, setReqError] = useState('');
  const [editingReqDraftId, setEditingReqDraftId] = useState<string | null>(null);
  const [editingRejectedReqId, setEditingRejectedReqId] = useState<string | null>(null);
  const [isSubmittingReq, setIsSubmittingReq] = useState(false);
  const reqErrorRef = useRef<HTMLParagraphElement>(null);

  // Expired Medicine form state
  const [expDate, setExpDate] = useState<string>(getTodayISO());
  const [customCompany, setCustomCompany] = useState<string>('');
  const [showCustomCompany, setShowCustomCompany] = useState(false);
  const [expRows, setExpRows] = useState<ExpiredRow[]>([
    createEmptyExpRow(1),
    createEmptyExpRow(2),
    createEmptyExpRow(3),
  ]);
  const [expError, setExpError] = useState('');
  const [editingExpDraftId, setEditingExpDraftId] = useState<string | null>(null);
  const [editingRejectedExpId, setEditingRejectedExpId] = useState<string | null>(null);
  const [isSubmittingExp, setIsSubmittingExp] = useState(false);
  const expErrorRef = useRef<HTMLParagraphElement>(null);

  // Expired List (Company + Expired Qty + MRP) form state
  const [explCompany, setExplCompany] = useState<string>('');
  const [explDiscountInput, setExplDiscountInput] = useState<string>('');
  const [explCustomCompany, setExplCustomCompany] = useState<string>('');
  const [showExplCustomCompany, setShowExplCustomCompany] = useState(false);
  const [explDate, setExplDate] = useState<string>(getTodayISO());
  const [explRows, setExplRows] = useState<ExpiredListRow[]>([
    createEmptyExplRow(1),
    createEmptyExplRow(2),
    createEmptyExplRow(3),
  ]);
  const [explError, setExplError] = useState('');
  const [editingExplDraftId, setEditingExplDraftId] = useState<string | null>(null);
  const [editingRejectedExplId, setEditingRejectedExplId] = useState<string | null>(null);
  const [isSubmittingExpl, setIsSubmittingExpl] = useState(false);
  const [focusedMrpRowId, setFocusedMrpRowId] = useState<string | null>(null);
  const explErrorRef = useRef<HTMLParagraphElement>(null);

  // Draft & rejected return delete confirmation
  const [confirmDeleteDraftId, setConfirmDeleteDraftId] = useState<string | null>(null);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [confirmDeleteRejectedId, setConfirmDeleteRejectedId] = useState<string | null>(null);
  const [deletingRejectedId, setDeletingRejectedId] = useState<string | null>(null);

  // Approved / history filter state
  const [historyFilter, setHistoryFilter] = useState<'approved' | 'pending' | 'all'>(
    'approved'
  );
  const [historyType, setHistoryType] = useState<'all' | 'requisition' | 'expired' | 'expired_list'>(
    'all'
  );
  const [historySearch, setHistorySearch] = useState('');

  const myRequests = useMemo(
    () => requests.filter((r) => r.staffId === currentUser.id),
    [requests, currentUser.id]
  );

  const myDrafts = useMemo(
    () => drafts.filter((d) => d.staffId === currentUser.id),
    [drafts, currentUser.id]
  );

  const myRejectedRequests = useMemo(
    () => myRequests.filter((r) => r.status === 'rejected'),
    [myRequests]
  );

  const myApprovedCount = useMemo(
    () => myRequests.filter((r) => r.status === 'approved').length,
    [myRequests]
  );

  const editingRejectedReq = useMemo(
    () => (editingRejectedReqId ? myRequests.find((r) => r.id === editingRejectedReqId) : undefined),
    [editingRejectedReqId, myRequests]
  );

  const editingRejectedExp = useMemo(
    () => (editingRejectedExpId ? myRequests.find((r) => r.id === editingRejectedExpId) : undefined),
    [editingRejectedExpId, myRequests]
  );

  const editingRejectedExpl = useMemo(
    () => (editingRejectedExplId ? myRequests.find((r) => r.id === editingRejectedExplId) : undefined),
    [editingRejectedExplId, myRequests]
  );

  const explTotalQty = useMemo(
    () => explRows.reduce((sum, r) => sum + (Number(r.expiredQty) || 0), 0),
    [explRows]
  );

  const explTotalMrp = useMemo(
    () => explRows.reduce((sum, r) => sum + parseMrpNumber(r.mrp), 0),
    [explRows]
  );

  const isExplDrugIntl = useMemo(() => isDrugInternationalCompany(explCompany), [explCompany]);

  const explDiscountRate = useMemo(() => {
    if (isExplDrugIntl) return 21;
    const trimmed = explDiscountInput.trim();
    if (!trimmed) return 0;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(parsed, 100);
  }, [isExplDrugIntl, explDiscountInput]);

  const explDiscountAmount = useMemo(
    () => Math.round(explTotalMrp * (explDiscountRate / 100) * 100) / 100,
    [explTotalMrp, explDiscountRate]
  );

  const explNetTotal = useMemo(
    () => Math.round((explTotalMrp - explDiscountAmount) * 100) / 100,
    [explTotalMrp, explDiscountAmount]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return myRequests.filter((r) => {
      if (r.status === 'rejected') return false;
      if (historyFilter !== 'all' && r.status !== historyFilter) return false;
      if (historyType !== 'all' && r.type !== historyType) return false;
      if (!q) return true;
      return (
        r.refNo.toLowerCase().includes(q) ||
        ((r.type === 'expired' || r.type === 'expired_list') &&
          r.companyName.toLowerCase().includes(q)) ||
        r.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    });
  }, [myRequests, historyFilter, historyType, historySearch]);

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'requisition',
      label: 'Create Requisition',
      icon: <ClipboardPlus className="w-4 h-4" />,
    },
    {
      id: 'expired',
      label: 'Stock Out / Expired',
      icon: <PackageMinus className="w-4 h-4" />,
    },
    {
      id: 'expired_list',
      label: 'Expired List',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'drafts',
      label: 'Drafts',
      icon: <FileEdit className="w-4 h-4" />,
      count: myDrafts.length,
    },
    {
      id: 'rejected',
      label: 'Rejected Return',
      icon: <RotateCcw className="w-4 h-4" />,
      count: myRejectedRequests.length,
    },
    {
      id: 'approved',
      label: 'Approved',
      icon: <CheckCircle2 className="w-4 h-4" />,
      count: myApprovedCount,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  // Requisition table handlers
  function updateReqRow(rowId: string, field: keyof Omit<RequisitionRow, 'id' | 'sl'>, val: string) {
    setReqRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        if (field === 'orderUnit' && val !== 'Box') {
          return { ...r, orderUnit: val as QuantityUnit, orderBoxTotal: '' };
        }
        return { ...r, [field]: val };
      })
    );
  }

  function addReqRow() {
    setReqRows((prev) => [...prev, createEmptyReqRow(prev.length + 1)]);
  }

  function removeReqRow(rowId: string) {
    setReqRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((r) => r.id !== rowId)
        .map((r, idx) => ({ ...r, sl: idx + 1 }));
    });
  }

  function resetReqForm() {
    setReqDate(getTodayISO());
    setReqRows([createEmptyReqRow(1), createEmptyReqRow(2), createEmptyReqRow(3)]);
    setReqError('');
    setEditingReqDraftId(null);
    setEditingRejectedReqId(null);
  }

  function showReqError(msg: string) {
    setReqError(msg);
    window.setTimeout(() => {
      reqErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  }

  async function handleSaveReqDraft() {
    if (isSavingDraft) return;
    setReqError('');
    const nonEmpty = reqRows.filter(
      (r) =>
        r.productName.trim() ||
        r.barcode.trim() ||
        r.stockQty.trim() ||
        r.orderQty.trim() ||
        (r.orderBoxTotal || '').trim() ||
        r.companyName.trim()
    );
    if (nonEmpty.length === 0) {
      showReqError('Please enter at least one item before saving a draft.');
      return;
    }

    const existing = editingReqDraftId
      ? myDrafts.find((d) => d.id === editingReqDraftId)
      : undefined;
    const draftId = existing?.id || generateId('drf-req');
    const draftRefNo = existing?.refNo || generateDraftRefNo('requisition', drafts);

    const cleanedRows: RequisitionRow[] = nonEmpty.map((r, idx) => ({
      ...r,
      sl: idx + 1,
      productName: r.productName.trim(),
      barcode: r.barcode.trim(),
      stockQty: r.stockQty.trim(),
      stockUnit: (r.stockUnit || 'Pcs') as QuantityUnit,
      orderQty: r.orderQty.trim(),
      orderUnit: (r.orderUnit || 'Pcs') as QuantityUnit,
      orderBoxTotal:
        r.orderUnit === 'Box' && r.orderBoxTotal?.trim() ? r.orderBoxTotal.trim() : undefined,
      companyName: r.companyName.trim(),
    }));

    const draft: RequisitionRequest = {
      id: draftId,
      refNo: draftRefNo,
      type: 'requisition',
      status: 'draft',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      date: reqDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: cleanedRows,
    };

    setIsSavingDraft(true);
    try {
      const res = await onSaveDraft(draft);
      const ok = typeof res === 'boolean' ? res : res.ok;
      if (!ok) {
        showReqError(
          (typeof res !== 'boolean' && res.error) || 'Could not save draft. Please try again.'
        );
        return;
      }
      const savedRefNo =
        typeof res !== 'boolean' && res.draft?.refNo ? res.draft.refNo : draft.refNo;
      onNotify('success', `Saved draft ${savedRefNo}.`);
      resetReqForm();
      setActiveTab('drafts');
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handleSubmitRequisition(e: FormEvent) {
    e.preventDefault();
    if (isSubmittingReq) return;
    setReqError('');

    const filled = reqRows.filter((r) => r.productName.trim().length > 0);
    if (filled.length === 0) {
      showReqError('Please enter at least one product name before submitting.');
      return;
    }
    const missingOrder = filled.find((r) => !r.orderQty.trim() || Number(r.orderQty) <= 0);
    if (missingOrder) {
      showReqError(`Please enter a valid Order Quantity for "${missingOrder.productName}".`);
      return;
    }

    const cleanedRows: RequisitionRow[] = filled.map((r, idx) => ({
      ...r,
      sl: idx + 1,
      productName: r.productName.trim(),
      barcode: r.barcode.trim(),
      stockQty: r.stockQty.trim() || '0',
      stockUnit: (r.stockUnit || 'Pcs') as QuantityUnit,
      orderQty: r.orderQty.trim(),
      orderUnit: (r.orderUnit || 'Pcs') as QuantityUnit,
      orderBoxTotal:
        r.orderUnit === 'Box' && r.orderBoxTotal?.trim() ? r.orderBoxTotal.trim() : undefined,
      companyName: r.companyName.trim(),
    }));

    const uniqueCompanies = Array.from(
      new Set(cleanedRows.map((row) => row.companyName).filter(Boolean))
    );
    uniqueCompanies.forEach((company) => onAddCompany(company));

    const targetRejected = editingRejectedReqId
      ? myRequests.find((r) => r.id === editingRejectedReqId)
      : undefined;

    const newReq: RequisitionRequest = {
      id: targetRejected ? targetRejected.id : generateId('req'),
      refNo: targetRejected ? targetRejected.refNo : generateRefNo('requisition', requests),
      type: 'requisition',
      status: 'pending',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      date: reqDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: cleanedRows,
    };

    setIsSubmittingReq(true);
    try {
      const result = targetRejected
        ? await onResubmitRequest(newReq)
        : await onSubmitRequest(newReq);
      if (!result.ok) {
        showReqError(result.error || 'Failed to submit requisition. Please try again.');
        return;
      }
      const savedRefNo = result.request?.refNo || newReq.refNo;
      if (editingReqDraftId) {
        onDeleteDraft(editingReqDraftId);
      }
      onNotify(
        'success',
        targetRejected
          ? `Corrected requisition ${savedRefNo} sent back to Manager's Inbox.`
          : `Requisition ${savedRefNo} sent to Manager's Inbox.`
      );
      resetReqForm();
      setHistoryFilter('pending');
      setActiveTab('approved');
    } finally {
      setIsSubmittingReq(false);
    }
  }

  // Expired Medicine table handlers
  function updateExpRow(rowId: string, field: keyof Omit<ExpiredRow, 'id' | 'sl'>, val: string) {
    setExpRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)));
  }

  function updateExpCommentType(rowId: string, commentType: ExpiredCommentType) {
    setExpRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const nextExpiry = commentType === 'expired' ? r.expiryDate || '' : '';
        const formatted =
          commentType === 'expired'
            ? nextExpiry
              ? `Expired (Exp: ${formatDisplayDate(nextExpiry)})`
              : 'Expired'
            : commentType === 'damage'
              ? 'Damage'
              : '';
        return {
          ...r,
          commentType,
          expiryDate: nextExpiry,
          comment: formatted,
        };
      })
    );
  }

  function updateExpExpiryDate(rowId: string, dateVal: string) {
    setExpRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? {
              ...r,
              expiryDate: dateVal,
              comment: dateVal ? `Expired (Exp: ${formatDisplayDate(dateVal)})` : 'Expired',
            }
          : r
      )
    );
  }

  function addExpRow() {
    setExpRows((prev) => [...prev, createEmptyExpRow(prev.length + 1)]);
  }

  function removeExpRow(rowId: string) {
    setExpRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((r) => r.id !== rowId)
        .map((r, idx) => ({ ...r, sl: idx + 1 }));
    });
  }

  function handleSaveCustomCompany() {
    const trimmed = customCompany.trim();
    if (!trimmed) return;
    onAddCompany(trimmed);
    setCustomCompany('');
    setShowCustomCompany(false);
    onNotify('info', `Added "${trimmed}" to company list.`);
  }

  function resetExpForm() {
    setExpDate(getTodayISO());
    setCustomCompany('');
    setShowCustomCompany(false);
    setExpRows([createEmptyExpRow(1), createEmptyExpRow(2), createEmptyExpRow(3)]);
    setExpError('');
    setEditingExpDraftId(null);
    setEditingRejectedExpId(null);
  }

  function showExpError(msg: string) {
    setExpError(msg);
    window.setTimeout(() => {
      expErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  }

  async function handleSaveExpDraft() {
    if (isSavingDraft) return;
    setExpError('');
    const nonEmpty = expRows.filter(
      (r) =>
        r.productName.trim() ||
        r.barcode.trim() ||
        r.qty.trim() ||
        r.commentType ||
        (r.expiryDate || '').trim() ||
        r.companyName?.trim()
    );
    if (nonEmpty.length === 0) {
      showExpError('Please enter at least one item before saving a draft.');
      return;
    }

    const existing = editingExpDraftId
      ? myDrafts.find((d) => d.id === editingExpDraftId)
      : undefined;
    const draftId = existing?.id || generateId('drf-exp');
    const draftRefNo = existing?.refNo || generateDraftRefNo('expired', drafts);

    const cleanedRows: ExpiredRow[] = nonEmpty.map((r, idx) => {
      const commentType: ExpiredCommentType =
        r.commentType === 'damage' ? 'damage' : r.commentType === 'expired' ? 'expired' : '';
      const expiryDate = commentType === 'expired' ? (r.expiryDate || '').trim() : '';
      const comment =
        commentType === 'expired' && expiryDate
          ? `Expired (Exp: ${formatDisplayDate(expiryDate)})`
          : commentType === 'expired'
            ? 'Expired'
            : commentType === 'damage'
              ? 'Damage'
              : '';
      return {
        ...r,
        sl: idx + 1,
        productName: r.productName.trim(),
        barcode: r.barcode.trim(),
        qty: r.qty.trim(),
        commentType,
        expiryDate,
        comment,
        companyName: (r.companyName || '').trim(),
      };
    });

    const uniqueCompanies = Array.from(
      new Set(cleanedRows.map((r) => r.companyName).filter((c): c is string => Boolean(c)))
    );

    const draft: ExpiredRequest = {
      id: draftId,
      refNo: draftRefNo,
      type: 'expired',
      status: 'draft',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      companyName: uniqueCompanies.join(', '),
      date: expDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: cleanedRows,
    };

    setIsSavingDraft(true);
    try {
      const res = await onSaveDraft(draft);
      const ok = typeof res === 'boolean' ? res : res.ok;
      if (!ok) {
        showExpError(
          (typeof res !== 'boolean' && res.error) || 'Could not save draft. Please try again.'
        );
        return;
      }
      const savedRefNo =
        typeof res !== 'boolean' && res.draft?.refNo ? res.draft.refNo : draft.refNo;
      onNotify('success', `Saved draft ${savedRefNo}.`);
      resetExpForm();
      setActiveTab('drafts');
    } finally {
      setIsSavingDraft(false);
    }
  }

  function handleOpenDraft(draft: MedicineRequest) {
    setConfirmDeleteDraftId(null);
    if (draft.type === 'requisition') {
      setReqDate(draft.date || getTodayISO());
      setReqRows(
        draft.items.length > 0
          ? draft.items.map((item, idx) => ({
              id: item.id || generateId('rr'),
              sl: idx + 1,
              productName: item.productName || '',
              barcode: item.barcode || '',
              stockQty: item.stockQty || '',
              stockUnit: (item.stockUnit || 'Pcs') as QuantityUnit,
              orderQty: item.orderQty || '',
              orderUnit: (item.orderUnit || 'Pcs') as QuantityUnit,
              orderBoxTotal: item.orderBoxTotal || '',
              companyName: item.companyName || '',
            }))
          : [createEmptyReqRow(1)]
      );
      setReqError('');
      setEditingRejectedReqId(null);
      setEditingReqDraftId(draft.id);
      setActiveTab('requisition');
    } else if (draft.type === 'expired_list') {
      const nextCompany = draft.companyName || '';
      setExplCompany(nextCompany);
      setExplDiscountInput(
        isDrugInternationalCompany(nextCompany)
          ? '21'
          : typeof draft.discountPercent === 'number' && Number.isFinite(draft.discountPercent)
            ? String(draft.discountPercent)
            : ''
      );
      setExplDate(draft.date || getTodayISO());
      setExplRows(
        draft.items.length > 0
          ? draft.items.map((item, idx) => ({
              id: item.id || generateId('explr'),
              sl: idx + 1,
              productName: item.productName || '',
              expiredQty: item.expiredQty || '',
              mrp: item.mrp || '',
            }))
          : [createEmptyExplRow(1)]
      );
      setExplError('');
      setEditingRejectedExplId(null);
      setEditingExplDraftId(draft.id);
      setActiveTab('expired_list');
    } else {
      setExpDate(draft.date || getTodayISO());
      setExpRows(
        draft.items.length > 0
          ? draft.items.map((item, idx) => ({
              id: item.id || generateId('er'),
              sl: idx + 1,
              productName: item.productName || '',
              barcode: item.barcode || '',
              qty: item.qty || '',
              commentType: (item.commentType || '') as ExpiredCommentType,
              expiryDate: item.expiryDate || '',
              comment: item.comment || '',
              companyName: item.companyName || '',
            }))
          : [createEmptyExpRow(1)]
      );
      setExpError('');
      setEditingRejectedExpId(null);
      setEditingExpDraftId(draft.id);
      setActiveTab('expired');
    }
  }

  function handleOpenRejected(req: MedicineRequest) {
    if (req.type === 'requisition') {
      setReqDate(req.date || getTodayISO());
      setReqRows(
        req.items.length > 0
          ? req.items.map((item, idx) => ({
              id: item.id || generateId('rr'),
              sl: idx + 1,
              productName: item.productName || '',
              barcode: item.barcode || '',
              stockQty: item.stockQty || '',
              stockUnit: (item.stockUnit || 'Pcs') as QuantityUnit,
              orderQty: item.orderQty || '',
              orderUnit: (item.orderUnit || 'Pcs') as QuantityUnit,
              orderBoxTotal: item.orderBoxTotal || '',
              companyName: item.companyName || '',
            }))
          : [createEmptyReqRow(1)]
      );
      setReqError('');
      setEditingReqDraftId(null);
      setEditingRejectedReqId(req.id);
      setActiveTab('requisition');
    } else if (req.type === 'expired_list') {
      const nextCompany = req.companyName || '';
      setExplCompany(nextCompany);
      setExplDiscountInput(
        isDrugInternationalCompany(nextCompany)
          ? '21'
          : typeof req.discountPercent === 'number' && Number.isFinite(req.discountPercent)
            ? String(req.discountPercent)
            : ''
      );
      setExplDate(req.date || getTodayISO());
      setExplRows(
        req.items.length > 0
          ? req.items.map((item, idx) => ({
              id: item.id || generateId('explr'),
              sl: idx + 1,
              productName: item.productName || '',
              expiredQty: item.expiredQty || '',
              mrp: item.mrp || '',
            }))
          : [createEmptyExplRow(1)]
      );
      setExplError('');
      setEditingExplDraftId(null);
      setEditingRejectedExplId(req.id);
      setActiveTab('expired_list');
    } else {
      setExpDate(req.date || getTodayISO());
      setExpRows(
        req.items.length > 0
          ? req.items.map((item, idx) => ({
              id: item.id || generateId('er'),
              sl: idx + 1,
              productName: item.productName || '',
              barcode: item.barcode || '',
              qty: item.qty || '',
              commentType: (item.commentType || '') as ExpiredCommentType,
              expiryDate: item.expiryDate || '',
              comment: item.comment || '',
              companyName: item.companyName || '',
            }))
          : [createEmptyExpRow(1)]
      );
      setExpError('');
      setEditingExpDraftId(null);
      setEditingRejectedExpId(req.id);
      setActiveTab('expired');
    }
  }

  async function handleSubmitExpired(e: FormEvent) {
    e.preventDefault();
    if (isSubmittingExp) return;
    setExpError('');

    const filled = expRows.filter((r) => r.productName.trim().length > 0);
    if (filled.length === 0) {
      showExpError('Please enter at least one expired or stock-out medicine.');
      return;
    }

    const missingQty = filled.find((r) => !r.qty.trim() || Number(r.qty) <= 0);
    if (missingQty) {
      showExpError(`Please enter a valid Qty for "${missingQty.productName}".`);
      return;
    }

    const missingCommentType = filled.find(
      (r) => r.commentType !== 'expired' && r.commentType !== 'damage'
    );
    if (missingCommentType) {
      showExpError(
        `Please select Expired or Damage in Comment for "${missingCommentType.productName}".`
      );
      return;
    }

    const missingExpiryDate = filled.find(
      (r) => r.commentType === 'expired' && !r.expiryDate?.trim()
    );
    if (missingExpiryDate) {
      showExpError(
        `Please enter the Expiry Date for "${missingExpiryDate.productName}".`
      );
      return;
    }

    const missingCompany = filled.find((r) => !r.companyName?.trim());
    if (missingCompany) {
      showExpError(
        `Please select a Company Name for "${missingCompany.productName}".`
      );
      return;
    }

    const cleanedRows: ExpiredRow[] = filled.map((r, idx) => {
      const commentType = r.commentType === 'damage' ? 'damage' : 'expired';
      const expiryDate = commentType === 'expired' ? (r.expiryDate || '').trim() : undefined;
      const comment =
        commentType === 'expired' && expiryDate
          ? `Expired (Exp: ${formatDisplayDate(expiryDate)})`
          : commentType === 'expired'
            ? 'Expired'
            : 'Damage';
      const rowCompany = (r.companyName || '').trim();
      return {
        ...r,
        sl: idx + 1,
        productName: r.productName.trim(),
        barcode: r.barcode.trim(),
        qty: r.qty.trim(),
        commentType,
        expiryDate,
        comment,
        companyName: rowCompany,
      };
    });

    const uniqueCompanies = Array.from(
      new Set(cleanedRows.map((r) => r.companyName).filter((c): c is string => Boolean(c)))
    );
    uniqueCompanies.forEach((company) => onAddCompany(company));

    const targetRejected = editingRejectedExpId
      ? myRequests.find((r) => r.id === editingRejectedExpId)
      : undefined;

    const newExp: ExpiredRequest = {
      id: targetRejected ? targetRejected.id : generateId('exp'),
      refNo: targetRejected ? targetRejected.refNo : generateRefNo('expired', requests),
      type: 'expired',
      status: 'pending',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      companyName: uniqueCompanies.join(', '),
      date: expDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: cleanedRows,
    };

    setIsSubmittingExp(true);
    try {
      const result = targetRejected
        ? await onResubmitRequest(newExp)
        : await onSubmitRequest(newExp);
      if (!result.ok) {
        showExpError(result.error || 'Failed to submit expired medicine list. Please try again.');
        return;
      }
      const savedRefNo = result.request?.refNo || newExp.refNo;
      if (editingExpDraftId) {
        onDeleteDraft(editingExpDraftId);
      }
      onNotify(
        'success',
        targetRejected
          ? `Corrected Expired Medicine List ${savedRefNo} sent back to Manager's Inbox.`
          : `Expired Medicine List ${savedRefNo} sent to Manager's Inbox.`
      );
      resetExpForm();
      setHistoryFilter('pending');
      setActiveTab('approved');
    } finally {
      setIsSubmittingExp(false);
    }
  }

  // Expired List (Company Name + SL + Product Name + Expired Quantity + MRP) handlers
  function updateExplRow(rowId: string, field: keyof Omit<ExpiredListRow, 'id' | 'sl'>, val: string) {
    setExplRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)));
  }

  function addExplRow() {
    setExplRows((prev) => [...prev, createEmptyExplRow(prev.length + 1)]);
  }

  function removeExplRow(rowId: string) {
    setExplRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((r) => r.id !== rowId)
        .map((r, idx) => ({ ...r, sl: idx + 1 }));
    });
  }

  function handleExplCompanyChange(nextCompany: string) {
    setExplCompany(nextCompany);
    if (isDrugInternationalCompany(nextCompany)) {
      setExplDiscountInput('21');
    } else {
      setExplDiscountInput('');
    }
  }

  function handleSaveExplCustomCompany() {
    const trimmed = explCustomCompany.trim();
    if (!trimmed) return;
    onAddCompany(trimmed);
    handleExplCompanyChange(trimmed);
    setExplCustomCompany('');
    setShowExplCustomCompany(false);
    onNotify('info', `Added "${trimmed}" to company list.`);
  }

  function resetExplForm() {
    setExplCompany('');
    setExplDiscountInput('');
    setExplCustomCompany('');
    setShowExplCustomCompany(false);
    setExplDate(getTodayISO());
    setExplRows([createEmptyExplRow(1), createEmptyExplRow(2), createEmptyExplRow(3)]);
    setExplError('');
    setEditingExplDraftId(null);
    setEditingRejectedExplId(null);
  }

  function showExplError(msg: string) {
    setExplError(msg);
    window.setTimeout(() => {
      explErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  }

  async function handleSaveExplDraft() {
    if (isSavingDraft) return;
    setExplError('');
    const nonEmpty = explRows.filter(
      (r) => r.productName.trim() || r.expiredQty.trim() || r.mrp.trim()
    );
    if (!explCompany.trim() && nonEmpty.length === 0) {
      showExplError('Please select a company or enter at least one item before saving a draft.');
      return;
    }

    const existing = editingExplDraftId
      ? myDrafts.find((d) => d.id === editingExplDraftId)
      : undefined;
    const draftId = existing?.id || generateId('drf-expl');
    const draftRefNo = existing?.refNo || generateDraftRefNo('expired_list', drafts);

    const rowsToSave: ExpiredListRow[] = (
      nonEmpty.length > 0 ? nonEmpty : [createEmptyExplRow(1)]
    ).map((r, idx) => ({
      ...r,
      sl: idx + 1,
      productName: r.productName.trim(),
      expiredQty: r.expiredQty.trim(),
      mrp: r.mrp.replace(/,/g, '').trim(),
    }));

    const trimmedCompany = explCompany.trim();
    const parsedDraftDiscount = Number(explDiscountInput.trim());
    const draftDiscountPercent = isDrugInternationalCompany(trimmedCompany)
      ? 21
      : explDiscountInput.trim() &&
          Number.isFinite(parsedDraftDiscount) &&
          parsedDraftDiscount >= 0 &&
          parsedDraftDiscount <= 100
        ? Math.round(parsedDraftDiscount * 100) / 100
        : undefined;

    const draft: ExpiredListRequest = {
      id: draftId,
      refNo: draftRefNo,
      type: 'expired_list',
      status: 'draft',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      companyName: trimmedCompany,
      discountPercent: draftDiscountPercent,
      date: explDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: rowsToSave,
    };

    setIsSavingDraft(true);
    try {
      const res = await onSaveDraft(draft);
      const ok = typeof res === 'boolean' ? res : res.ok;
      if (!ok) {
        showExplError(
          (typeof res !== 'boolean' && res.error) || 'Could not save draft. Please try again.'
        );
        return;
      }
      const savedRefNo =
        typeof res !== 'boolean' && res.draft?.refNo ? res.draft.refNo : draft.refNo;
      onNotify('success', `Saved draft ${savedRefNo}.`);
      resetExplForm();
      setActiveTab('drafts');
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handleSubmitExpiredList(e: FormEvent) {
    e.preventDefault();
    if (isSubmittingExpl) return;
    setExplError('');

    const trimmedCompany = explCompany.trim();
    if (!trimmedCompany) {
      showExplError('Please select a Company Name first.');
      return;
    }

    const filled = explRows.filter((r) => r.productName.trim().length > 0);
    if (filled.length === 0) {
      showExplError('Please enter at least one product before submitting.');
      return;
    }

    const missingQty = filled.find(
      (r) => !r.expiredQty.trim() || Number.isNaN(Number(r.expiredQty)) || Number(r.expiredQty) <= 0
    );
    if (missingQty) {
      showExplError(`Please enter a valid Expired Quantity for "${missingQty.productName}".`);
      return;
    }

    const invalidMrp = filled.find((r) => {
      const cleaned = r.mrp.replace(/,/g, '').trim();
      return !cleaned || Number.isNaN(Number(cleaned)) || Number(cleaned) < 0;
    });
    if (invalidMrp) {
      showExplError(`Please enter a valid MRP for "${invalidMrp.productName}".`);
      return;
    }

    const isDrugIntl = isDrugInternationalCompany(trimmedCompany);
    let finalDiscountPercent = 21;
    if (!isDrugIntl) {
      const trimmedDiscount = explDiscountInput.trim();
      if (!trimmedDiscount) {
        showExplError(
          'Please enter the Discount (%) manually for this company (enter 0 if no discount).'
        );
        return;
      }
      const parsedDiscount = Number(trimmedDiscount);
      if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
        showExplError('Please enter a valid Discount percentage between 0 and 100.');
        return;
      }
      finalDiscountPercent = Math.round(parsedDiscount * 100) / 100;
    }

    const cleanedRows: ExpiredListRow[] = filled.map((r, idx) => ({
      ...r,
      sl: idx + 1,
      productName: r.productName.trim(),
      expiredQty: r.expiredQty.trim(),
      mrp: r.mrp.replace(/,/g, '').trim(),
    }));

    onAddCompany(trimmedCompany);

    const targetRejected = editingRejectedExplId
      ? myRequests.find((r) => r.id === editingRejectedExplId)
      : undefined;

    const newExpl: ExpiredListRequest = {
      id: targetRejected ? targetRejected.id : generateId('expl'),
      refNo: targetRejected ? targetRejected.refNo : generateRefNo('expired_list', requests),
      type: 'expired_list',
      status: 'pending',
      staffId: currentUser.id,
      staffName: currentUser.fullName,
      staffSignature: currentUser.signatureDataUrl,
      companyName: trimmedCompany,
      discountPercent: finalDiscountPercent,
      date: explDate || getTodayISO(),
      submittedAt: new Date().toISOString(),
      items: cleanedRows,
    };

    setIsSubmittingExpl(true);
    try {
      const result = targetRejected
        ? await onResubmitRequest(newExpl)
        : await onSubmitRequest(newExpl);
      if (!result.ok) {
        showExplError(result.error || 'Failed to submit Expired List. Please try again.');
        return;
      }
      const savedRefNo = result.request?.refNo || newExpl.refNo;
      if (editingExplDraftId) {
        await onDeleteDraft(editingExplDraftId);
      }
      onNotify(
        'success',
        targetRejected
          ? `Corrected Expired List ${savedRefNo} sent back to Manager's Inbox.`
          : `Expired List ${savedRefNo} sent to Manager's Inbox.`
      );
      resetExplForm();
      setHistoryFilter('pending');
      setActiveTab('approved');
    } finally {
      setIsSubmittingExpl(false);
    }
  }

  const pageTitles: Record<EmployeeTab, string> = {
    dashboard: 'Staff Dashboard',
    requisition: 'Create Requisition',
    expired: 'Stock Out / Expired Request',
    expired_list: 'Expired List',
    drafts: 'Saved Drafts',
    rejected: 'Rejected Return',
    approved: 'Approved & Submitted Forms',
    settings: 'Account Settings',
  };

  return (
    <AppShell
      currentUser={currentUser}
      onLogout={onLogout}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as EmployeeTab);
        setConfirmDeleteDraftId(null);
        setConfirmDeleteRejectedId(null);
      }}
      pageTitle={pageTitles[activeTab]}
    >
      {/* DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Top Staff Dashboard Scrolling Notice Bar */}
          <StaffDashboardTicker
            notice={staffNotices.find(
              (n) => n.staffId === currentUser.id && n.message.trim().length > 0
            )}
          />

          {/* Recent Submissions */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#0F1D18]">Recent Submissions</h3>
              <button
                type="button"
                onClick={() => {
                  setHistoryFilter('all');
                  setActiveTab('approved');
                }}
                className="text-xs font-semibold text-[#0B6B53] hover:underline cursor-pointer"
              >
                View all ({myRequests.filter((r) => r.status !== 'rejected').length})
              </button>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                      <th className="px-4 py-3">Ref No</th>
                      <th className="px-4 py-3">Form</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Items</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9EFEC]">
                    {myRequests.filter((r) => r.status !== 'rejected').length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#556A62]">
                          You have not submitted any requests yet. Start with a Requisition or
                          Expired Medicine List above.
                        </td>
                      </tr>
                    ) : (
                      myRequests
                        .filter((r) => r.status !== 'rejected')
                        .slice(0, 5)
                        .map((req) => (
                        <tr key={req.id} className="hover:bg-[#F9FBFA]">
                          <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                            {req.refNo}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-[#0F1D18]">
                              {getFormTypeTitle(req.type)}
                            </span>
                            {(req.type === 'expired' || req.type === 'expired_list') &&
                              req.companyName && (
                                <span className="block text-xs text-[#556A62]">{req.companyName}</span>
                              )}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                            {formatDisplayDate(req.date)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37]">
                            {req.items.length}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onPreviewRequest(req)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              {req.status === 'approved' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onDownloadRequest(req)}
                                    className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded cursor-pointer"
                                    title="Download PDF"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Download
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onPrintRequest(req)}
                                    className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                                    title="Print form"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REQUISITION FORM */}
      {activeTab === 'requisition' && (
        <form
          onSubmit={handleSubmitRequisition}
          className="bg-white border border-[#DCE3E0] rounded-lg p-5 sm:p-8 max-w-[1040px] mx-auto"
        >
          <FormHeader compact />

          {editingRejectedReq && (
            <div className="mb-4 px-4 py-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md text-xs text-[#991B1B] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Fixing Rejected Return: <strong className="font-mono">{editingRejectedReq.refNo}</strong>
                </span>
                <button
                  type="button"
                  onClick={resetReqForm}
                  className="font-semibold underline hover:text-[#7F1D1D] cursor-pointer"
                >
                  Cancel Edit
                </button>
              </div>
              <p>
                <strong>Reason:</strong> {editingRejectedReq.rejectionReason || 'No reason specified.'}
              </p>
              {editingRejectedReq.approvedByName && (
                <p className="text-[11px] text-[#7F1D1D] tabular-nums">
                  Returned by {editingRejectedReq.approvedByName} ·{' '}
                  {formatTimestamp(editingRejectedReq.reviewedAt)}
                </p>
              )}
            </div>
          )}

          {editingReqDraftId && (
            <div className="mb-4 px-3.5 py-2.5 bg-[#F2F8F6] border border-[#CBE0D8] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#0B3B2E]">
              <span>
                Editing Draft:{' '}
                <strong className="font-mono">
                  {myDrafts.find((d) => d.id === editingReqDraftId)?.refNo || 'Draft'}
                </strong>
              </span>
              <button
                type="button"
                onClick={resetReqForm}
                className="font-semibold underline hover:text-[#085441] cursor-pointer"
              >
                Cancel Edit
              </button>
            </div>
          )}

          <div className="text-center mb-5">
            <h2 className="text-xl font-bold text-[#0F1D18] underline underline-offset-4 decoration-[#0B6B53]/50">
              Requisition From
            </h2>
            <p className="text-xs text-[#556A62] mt-1">
              Enter medicine items with stock and order quantities, then submit for manager approval.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div className="text-sm">
              <label className="block text-xs text-[#556A62] mb-1">Staff Name</label>
              <input
                type="text"
                value={currentUser.fullName}
                readOnly
                className="h-9 px-3 text-sm font-semibold bg-[#F6F8F7] border border-[#DCE3E0] rounded-md text-[#0F1D18] w-full sm:w-56"
              />
            </div>
            <div className="text-sm">
              <label htmlFor="req-date" className="block text-xs text-[#556A62] mb-1">
                Date
              </label>
              <input
                id="req-date"
                type="date"
                value={reqDate}
                onChange={(e) => setReqDate(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-full sm:w-40 tabular-nums"
              />
            </div>
          </div>

          {/* Dynamic Table */}
          <div className="overflow-x-auto border border-[#C5D1CC] rounded-md">
            <datalist id="company-suggestions">
              {companies.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <table className="w-full min-w-[890px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2F8F6] text-[#0B3B2E] text-xs font-semibold">
                  <th className="border-b border-r border-[#C5D1CC] px-2 py-2.5 text-center w-12">
                    S.L
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left">
                    Product Name
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-32">
                    Barcode
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-40">
                    Stock Quantity
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-44">
                    Order Quantity
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-44">
                    Company Name
                  </th>
                  <th className="border-b border-[#C5D1CC] px-2 py-2.5 text-center w-12">
                    Row
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3E0]">
                {reqRows.map((row) => (
                  <tr key={row.id} className="bg-white align-top">
                    <td className="border-r border-[#DCE3E0] px-2 py-3 text-center font-mono text-xs text-[#556A62] tabular-nums">
                      {row.sl}
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        value={row.productName}
                        onChange={(e) => updateReqRow(row.id, 'productName', e.target.value)}
                        placeholder="e.g. Napa Extra 500mg"
                        className="w-full h-9 px-2 text-sm text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        value={row.barcode}
                        onChange={(e) => updateReqRow(row.id, 'barcode', e.target.value)}
                        placeholder="Scan / type"
                        className="w-full h-9 px-2 text-xs font-mono text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          value={row.stockQty}
                          onChange={(e) => updateReqRow(row.id, 'stockQty', e.target.value)}
                          placeholder="0"
                          className="w-full min-w-[54px] h-9 px-2 text-sm text-right text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                        />
                        <select
                          aria-label={`Stock unit for row ${row.sl}`}
                          value={row.stockUnit || 'Pcs'}
                          onChange={(e) =>
                            updateReqRow(row.id, 'stockUnit', e.target.value as QuantityUnit)
                          }
                          className="h-9 px-1.5 text-xs font-medium bg-[#F6F8F7] border border-[#DCE3E0] rounded text-[#2C3E37] focus:border-[#0B6B53] outline-none shrink-0 cursor-pointer"
                        >
                          <option value="Pcs">Pcs</option>
                          <option value="Box">Box</option>
                        </select>
                      </div>
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={row.orderQty}
                          onChange={(e) => updateReqRow(row.id, 'orderQty', e.target.value)}
                          placeholder="0"
                          className="w-full min-w-[54px] h-9 px-2 text-sm font-semibold text-right text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                        />
                        <select
                          aria-label={`Order unit for row ${row.sl}`}
                          value={row.orderUnit || 'Pcs'}
                          onChange={(e) =>
                            updateReqRow(row.id, 'orderUnit', e.target.value as QuantityUnit)
                          }
                          className="h-9 px-1.5 text-xs font-medium bg-[#F6F8F7] border border-[#DCE3E0] rounded text-[#2C3E37] focus:border-[#0B6B53] outline-none shrink-0 cursor-pointer"
                        >
                          <option value="Pcs">Pcs</option>
                          <option value="Box">Box</option>
                        </select>
                      </div>
                      {row.orderUnit === 'Box' && (
                        <div className="flex items-center gap-1 mt-1 px-0.5">
                          <span className="text-[11px] text-[#556A62] whitespace-nowrap shrink-0">
                            Total pcs:
                          </span>
                          <input
                            type="number"
                            min="1"
                            aria-label={`Total pieces in box for row ${row.sl}`}
                            value={row.orderBoxTotal || ''}
                            onChange={(e) =>
                              updateReqRow(row.id, 'orderBoxTotal', e.target.value)
                            }
                            placeholder="0"
                            className="w-full min-w-[48px] h-7 px-1.5 text-xs text-right bg-[#F9FBFA] border border-[#DCE3E0] rounded text-[#0F1D18] placeholder:text-[#9AAEA6] focus:border-[#0B6B53] outline-none tabular-nums"
                          />
                        </div>
                      )}
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        list="company-suggestions"
                        value={row.companyName}
                        onChange={(e) => updateReqRow(row.id, 'companyName', e.target.value)}
                        placeholder="Select / type company"
                        className="w-full h-9 px-2 text-sm text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none"
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeReqRow(row.id)}
                        disabled={reqRows.length <= 1}
                        title="Remove row (-)"
                        aria-label={`Remove row ${row.sl}`}
                        className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#556A62] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addReqRow}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Row (+)
            </button>
          </div>

          {reqError && (
            <p
              ref={reqErrorRef}
              role="alert"
              className="mt-4 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
            >
              {reqError}
            </p>
          )}

          <div className="mt-6 pt-5 border-t border-[#E9EFEC] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={resetReqForm}
              disabled={isSubmittingReq}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] hover:bg-[#F6F8F7] disabled:opacity-50 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Form
            </button>
            <button
              type="button"
              onClick={handleSaveReqDraft}
              disabled={isSubmittingReq || isSavingDraft}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingDraft ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="submit"
              disabled={isSubmittingReq}
              className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSubmittingReq
                ? 'Submitting...'
                : editingRejectedReq
                  ? 'Resubmit for Approval'
                  : 'Submit for Approval'}
            </button>
          </div>
        </form>
      )}

      {/* EXPIRED MEDICINE / STOCK OUT FORM */}
      {activeTab === 'expired' && (
        <form
          onSubmit={handleSubmitExpired}
          className="bg-white border border-[#DCE3E0] rounded-lg p-5 sm:p-8 max-w-[1080px] mx-auto"
        >
          <FormHeader compact />

          {editingRejectedExp && (
            <div className="mb-4 px-4 py-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md text-xs text-[#991B1B] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Fixing Rejected Return: <strong className="font-mono">{editingRejectedExp.refNo}</strong>
                </span>
                <button
                  type="button"
                  onClick={resetExpForm}
                  className="font-semibold underline hover:text-[#7F1D1D] cursor-pointer"
                >
                  Cancel Edit
                </button>
              </div>
              <p>
                <strong>Reason:</strong> {editingRejectedExp.rejectionReason || 'No reason specified.'}
              </p>
              {editingRejectedExp.approvedByName && (
                <p className="text-[11px] text-[#7F1D1D] tabular-nums">
                  Returned by {editingRejectedExp.approvedByName} ·{' '}
                  {formatTimestamp(editingRejectedExp.reviewedAt)}
                </p>
              )}
            </div>
          )}

          {editingExpDraftId && (
            <div className="mb-4 px-3.5 py-2.5 bg-[#F2F8F6] border border-[#CBE0D8] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#0B3B2E]">
              <span>
                Editing Draft:{' '}
                <strong className="font-mono">
                  {myDrafts.find((d) => d.id === editingExpDraftId)?.refNo || 'Draft'}
                </strong>
              </span>
              <button
                type="button"
                onClick={resetExpForm}
                className="font-semibold underline hover:text-[#085441] cursor-pointer"
              >
                Cancel Edit
              </button>
            </div>
          )}

          <div className="text-center mb-5">
            <h2 className="text-xl font-bold text-[#0F1D18] underline underline-offset-4 decoration-[#0B6B53]/50">
              Expired Medicine List
            </h2>
            <p className="text-xs text-[#556A62] mt-1">
              Select the pharmaceutical company and list stock-out or expired medicines.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div className="text-sm">
              <label className="block text-xs text-[#556A62] mb-1">Staff Name</label>
              <input
                type="text"
                value={currentUser.fullName}
                readOnly
                className="h-9 px-3 text-sm font-semibold bg-[#F6F8F7] border border-[#DCE3E0] rounded-md text-[#0F1D18] w-full sm:w-56"
              />
            </div>
            <div className="text-sm">
              <label htmlFor="exp-date" className="block text-xs text-[#556A62] mb-1">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-full sm:w-40 tabular-nums"
              />
            </div>
          </div>

          {/* Dynamic Table */}
          <div className="overflow-x-auto border border-[#C5D1CC] rounded-md">
            <table className="w-full min-w-[940px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2F8F6] text-[#0B3B2E] text-xs font-semibold">
                  <th className="border-b border-r border-[#C5D1CC] px-2 py-2.5 text-center w-12">
                    SL
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left">
                    Product Name
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-32">
                    Barcode
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-right w-20">
                    Qty
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-72">
                    Comment
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left w-52">
                    Company Name
                  </th>
                  <th className="border-b border-[#C5D1CC] px-2 py-2.5 text-center w-12">
                    Row
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3E0]">
                {expRows.map((row) => (
                  <tr key={row.id} className="bg-white">
                    <td className="border-r border-[#DCE3E0] px-2 py-2 text-center font-mono text-xs text-[#556A62] tabular-nums">
                      {row.sl}
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        value={row.productName}
                        onChange={(e) => updateExpRow(row.id, 'productName', e.target.value)}
                        placeholder="e.g. Alatrol 10mg Tablet"
                        className="w-full h-9 px-2 text-sm text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        value={row.barcode}
                        onChange={(e) => updateExpRow(row.id, 'barcode', e.target.value)}
                        placeholder="Scan / type"
                        className="w-full h-9 px-2 text-xs font-mono text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="number"
                        min="1"
                        value={row.qty}
                        onChange={(e) => updateExpRow(row.id, 'qty', e.target.value)}
                        placeholder="0"
                        className="w-full h-9 px-2 text-sm font-semibold text-right text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                        <select
                          aria-label={`Comment type for row ${row.sl}`}
                          value={row.commentType || ''}
                          onChange={(e) =>
                            updateExpCommentType(row.id, e.target.value as ExpiredCommentType)
                          }
                          className="h-9 px-2 text-xs font-medium bg-white border border-[#DCE3E0] rounded text-[#0F1D18] focus:border-[#0B6B53] outline-none cursor-pointer sm:w-28 shrink-0"
                        >
                          <option value="">Select...</option>
                          <option value="expired">Expired</option>
                          <option value="damage">Damage</option>
                        </select>
                        {row.commentType === 'expired' && (
                          <input
                            type="date"
                            aria-label={`Expiry date for row ${row.sl}`}
                            value={row.expiryDate || ''}
                            onChange={(e) => updateExpExpiryDate(row.id, e.target.value)}
                            className="h-9 px-2 text-xs bg-white border border-[#C5D1CC] rounded text-[#0F1D18] focus:border-[#0B6B53] outline-none tabular-nums flex-1 min-w-[128px]"
                          />
                        )}
                      </div>
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <select
                        aria-label={`Company name for row ${row.sl}`}
                        value={row.companyName || ''}
                        onChange={(e) => updateExpRow(row.id, 'companyName', e.target.value)}
                        className="w-full h-9 px-2 text-xs font-medium bg-white border border-[#DCE3E0] rounded text-[#0F1D18] focus:border-[#0B6B53] outline-none cursor-pointer"
                      >
                        <option value="">-- Select Company --</option>
                        {row.companyName &&
                          !companies.some(
                            (c) => c.toLowerCase() === (row.companyName || '').toLowerCase()
                          ) && (
                            <option value={row.companyName}>{row.companyName}</option>
                          )}
                        {companies.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeExpRow(row.id)}
                        disabled={expRows.length <= 1}
                        title="Remove row (-)"
                        aria-label={`Remove row ${row.sl}`}
                        className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#556A62] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addExpRow}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Row (+)
              </button>
              {!showCustomCompany ? (
                <button
                  type="button"
                  onClick={() => setShowCustomCompany(true)}
                  className="h-9 px-3 text-xs font-medium text-[#0B3B2E] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Add Custom Company
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customCompany}
                    onChange={(e) => setCustomCompany(e.target.value)}
                    placeholder="New company name"
                    className="h-9 px-2.5 text-xs bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-44"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCustomCompany}
                    className="h-9 px-3 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded-md cursor-pointer whitespace-nowrap"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomCompany(false);
                      setCustomCompany('');
                    }}
                    className="h-9 px-2.5 text-xs font-medium text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            <p className="text-xs text-[#556A62] tabular-nums">
              {expRows.filter((r) => r.productName.trim()).length} filled · Total qty:{' '}
              <strong className="text-[#0F1D18]">
                {expRows.reduce((s, r) => s + (Number(r.qty) || 0), 0)}
              </strong>
            </p>
          </div>

          {expError && (
            <p
              ref={expErrorRef}
              role="alert"
              className="mt-4 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
            >
              {expError}
            </p>
          )}

          <div className="mt-6 pt-5 border-t border-[#E9EFEC] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={resetExpForm}
              disabled={isSubmittingExp}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] hover:bg-[#F6F8F7] disabled:opacity-50 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Form
            </button>
            <button
              type="button"
              onClick={handleSaveExpDraft}
              disabled={isSubmittingExp || isSavingDraft}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingDraft ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="submit"
              disabled={isSubmittingExp}
              className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSubmittingExp
                ? 'Submitting...'
                : editingRejectedExp
                  ? 'Resubmit for Approval'
                  : 'Submit for Approval'}
            </button>
          </div>
        </form>
      )}

      {/* EXPIRED LIST FORM (Company + SL + Product Name + Expired Quantity + MRP) */}
      {activeTab === 'expired_list' && (
        <form
          onSubmit={handleSubmitExpiredList}
          className="bg-white border border-[#DCE3E0] rounded-lg p-5 sm:p-8 max-w-[960px] mx-auto"
        >
          <FormHeader compact />

          {editingRejectedExpl && (
            <div className="mb-4 px-4 py-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md text-xs text-[#991B1B] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Fixing Rejected Return: <strong className="font-mono">{editingRejectedExpl.refNo}</strong>
                </span>
                <button
                  type="button"
                  onClick={resetExplForm}
                  className="font-semibold underline hover:text-[#7F1D1D] cursor-pointer"
                >
                  Cancel Edit
                </button>
              </div>
              <p>
                <strong>Reason:</strong> {editingRejectedExpl.rejectionReason || 'No reason specified.'}
              </p>
              {editingRejectedExpl.approvedByName && (
                <p className="text-[11px] text-[#7F1D1D] tabular-nums">
                  Returned by {editingRejectedExpl.approvedByName} ·{' '}
                  {formatTimestamp(editingRejectedExpl.reviewedAt)}
                </p>
              )}
            </div>
          )}

          {editingExplDraftId && (
            <div className="mb-4 px-3.5 py-2.5 bg-[#F2F8F6] border border-[#CBE0D8] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#0B3B2E]">
              <span>
                Editing Draft:{' '}
                <strong className="font-mono">
                  {myDrafts.find((d) => d.id === editingExplDraftId)?.refNo || 'Draft'}
                </strong>
              </span>
              <button
                type="button"
                onClick={resetExplForm}
                className="font-semibold underline hover:text-[#085441] cursor-pointer"
              >
                Cancel Edit
              </button>
            </div>
          )}

          <div className="text-center mb-5">
            <h2 className="text-xl font-bold text-[#0F1D18] underline underline-offset-4 decoration-[#0B6B53]/50">
              Expired List
            </h2>
            <p className="text-xs text-[#556A62] mt-1">
              Select the company name first, then list expired products with quantity and MRP.
            </p>
          </div>

          {/* Company Name (left) & Date (right) */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div className="flex-1 min-w-0">
              <label htmlFor="expl-company" className="block text-xs text-[#556A62] mb-1">
                Company Name
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <select
                  id="expl-company"
                  value={explCompany}
                  onChange={(e) => handleExplCompanyChange(e.target.value)}
                  className="h-9 px-3 text-sm font-medium bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-full sm:max-w-sm cursor-pointer"
                >
                  <option value="">-- Select Company Name --</option>
                  {explCompany &&
                    !companies.some((c) => c.toLowerCase() === explCompany.toLowerCase()) && (
                      <option value={explCompany}>{explCompany}</option>
                    )}
                  {companies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {!showExplCustomCompany ? (
                  <button
                    type="button"
                    onClick={() => setShowExplCustomCompany(true)}
                    className="h-9 px-3 text-xs font-medium text-[#0B3B2E] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    + Add Custom Company
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={explCustomCompany}
                      onChange={(e) => setExplCustomCompany(e.target.value)}
                      placeholder="New company name"
                      className="h-9 px-2.5 text-xs bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-44"
                    />
                    <button
                      type="button"
                      onClick={handleSaveExplCustomCompany}
                      className="h-9 px-3 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded-md cursor-pointer whitespace-nowrap"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExplCustomCompany(false);
                        setExplCustomCompany('');
                      }}
                      className="h-9 px-2.5 text-xs font-medium text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="text-sm shrink-0">
              <label htmlFor="expl-date" className="block text-xs text-[#556A62] mb-1">
                Date
              </label>
              <input
                id="expl-date"
                type="date"
                value={explDate}
                onChange={(e) => setExplDate(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none w-full sm:w-40 tabular-nums"
              />
            </div>
          </div>

          {/* Step 3: Dynamic Table (SL, Product Name, Expired Quantity, MRP) */}
          <div className="overflow-x-auto border border-[#C5D1CC] rounded-md">
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#F2F8F6] text-[#0B3B2E] text-sm font-semibold">
                  <th className="border-b border-r border-[#C5D1CC] px-2 py-2.5 text-center w-14">
                    SL
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-left">
                    Product Name
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-right w-40">
                    Expired Quantity
                  </th>
                  <th className="border-b border-r border-[#C5D1CC] px-2.5 py-2.5 text-right w-36">
                    MRP
                  </th>
                  <th className="border-b border-[#C5D1CC] px-2 py-2.5 text-center w-12">
                    Row
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3E0]">
                {explRows.map((row) => (
                  <tr key={row.id} className="bg-white">
                    <td className="border-r border-[#DCE3E0] px-2 py-2 text-center text-sm font-normal text-[#0F1D18] tabular-nums">
                      {row.sl}
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        value={row.productName}
                        onChange={(e) => updateExplRow(row.id, 'productName', e.target.value)}
                        placeholder="e.g. Napa Extra 500mg Tablet"
                        className="w-full h-9 px-2 text-sm font-normal text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={row.expiredQty}
                        onChange={(e) => updateExplRow(row.id, 'expiredQty', e.target.value)}
                        placeholder="0"
                        className="w-full h-9 px-2 text-sm font-normal text-right text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                      />
                    </td>
                    <td className="border-r border-[#DCE3E0] p-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={
                          focusedMrpRowId === row.id
                            ? row.mrp
                            : row.mrp.trim()
                              ? formatMrpNumber(parseMrpNumber(row.mrp))
                              : ''
                        }
                        onFocus={() => setFocusedMrpRowId(row.id)}
                        onBlur={() => setFocusedMrpRowId((prev) => (prev === row.id ? null : prev))}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/,/g, '');
                          if (cleaned === '' || /^\d*(\.\d*)?$/.test(cleaned)) {
                            updateExplRow(row.id, 'mrp', cleaned);
                          }
                        }}
                        placeholder="0.00"
                        className="w-full h-9 px-2 text-sm font-normal text-right text-[#0F1D18] placeholder:text-[#9AAEA6] rounded focus:bg-[#F9FBFA] outline-none tabular-nums"
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeExplRow(row.id)}
                        disabled={explRows.length <= 1}
                        title="Remove row (-)"
                        aria-label={`Remove row ${row.sl}`}
                        className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#556A62] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F2F8F6] border-t-2 border-[#C5D1CC] text-[#0F1D18] font-bold text-sm">
                  <td colSpan={2} className="border-r border-[#C5D1CC] px-3 py-2.5 text-right">
                    Total
                  </td>
                  <td className="border-r border-[#C5D1CC] px-3 py-2.5 text-right tabular-nums text-[#0B3B2E]">
                    {explTotalQty}
                  </td>
                  <td className="border-r border-[#C5D1CC] px-3 py-2.5 text-right tabular-nums text-[#0B3B2E] whitespace-nowrap">
                    {formatMrpNumber(explTotalMrp)} TAKA
                  </td>
                  <td className="px-2 py-2.5" />
                </tr>
                <tr className="bg-white border-t border-[#DCE3E0] text-[#2C3E37] text-sm">
                  <td colSpan={3} className="border-r border-[#C5D1CC] px-3 py-2 text-right font-medium">
                    {isExplDrugIntl ? (
                      <span>Discount (21%)</span>
                    ) : (
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <label htmlFor="expl-discount-input">Discount</label>
                        <span className="inline-flex items-center gap-1">
                          <input
                            id="expl-discount-input"
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={explDiscountInput}
                            onChange={(e) => setExplDiscountInput(e.target.value)}
                            placeholder="0"
                            className="w-16 h-7 px-1.5 text-xs font-semibold text-right bg-white border border-[#C5D1CC] rounded text-[#0F1D18] focus:border-[#0B6B53] outline-none tabular-nums"
                          />
                          <span>%</span>
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="border-r border-[#C5D1CC] px-3 py-2 text-right font-semibold tabular-nums text-[#B91C1C] whitespace-nowrap">
                    - {formatMrpNumber(explDiscountAmount)} TAKA
                  </td>
                  <td className="px-2 py-2" />
                </tr>
                <tr className="bg-[#E5F3EE] border-t border-[#C5D1CC] text-[#0B3B2E] font-bold text-sm">
                  <td colSpan={3} className="border-r border-[#C5D1CC] px-3 py-2.5 text-right">
                    Total Amount
                  </td>
                  <td className="border-r border-[#C5D1CC] px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                    {formatMrpNumber(explNetTotal)} TAKA
                  </td>
                  <td className="px-2 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addExplRow}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Row (+)
            </button>
            <p className="text-xs text-[#556A62] tabular-nums">
              {explRows.filter((r) => r.productName.trim()).length} filled · Total Expired Qty:{' '}
              <strong className="text-[#0F1D18]">{explTotalQty}</strong> · Total MRP:{' '}
              <strong className="text-[#0F1D18]">{formatMrpNumber(explTotalMrp)} TAKA</strong> · Discount ({formatMrpNumber(explDiscountRate)}%):{' '}
              <strong className="text-[#B91C1C]">{formatMrpNumber(explDiscountAmount)} TAKA</strong> · Total Amount:{' '}
              <strong className="text-[#0B3B2E]">{formatMrpNumber(explNetTotal)} TAKA</strong>
            </p>
          </div>

          {explError && (
            <p
              ref={explErrorRef}
              role="alert"
              className="mt-4 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
            >
              {explError}
            </p>
          )}

          <div className="mt-6 pt-5 border-t border-[#E9EFEC] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={resetExplForm}
              disabled={isSubmittingExpl}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] hover:bg-[#F6F8F7] disabled:opacity-50 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Form
            </button>
            <button
              type="button"
              onClick={handleSaveExplDraft}
              disabled={isSubmittingExpl || isSavingDraft}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingDraft ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="submit"
              disabled={isSubmittingExpl}
              className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSubmittingExpl
                ? 'Submitting...'
                : editingRejectedExpl
                  ? 'Resubmit for Approval'
                  : 'Submit for Approval'}
            </button>
          </div>
        </form>
      )}

      {/* DRAFTS LIST */}
      {activeTab === 'drafts' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Draft ID</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3">Last Saved</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {myDrafts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-14 text-center text-sm text-[#556A62]">
                        No saved drafts yet. Click "Save Draft" inside Requisition From, Expired
                        Medicine List, or Expired List.
                      </td>
                    </tr>
                  ) : (
                    myDrafts.map((draft) => (
                      <tr key={draft.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                          {draft.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#0F1D18]">
                            {getFormTypeTitle(draft.type)}
                          </span>
                          {(draft.type === 'expired' || draft.type === 'expired_list') &&
                            draft.companyName && (
                              <span className="block text-xs text-[#556A62]">
                                {draft.companyName}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                          {formatDisplayDate(draft.date)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37]">
                          {draft.items.length}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                          {formatTimestamp(draft.submittedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteDraftId === draft.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingDraftId === draft.id}
                                onClick={async () => {
                                  setDeletingDraftId(draft.id);
                                  try {
                                    await onDeleteDraft(draft.id);
                                    if (editingReqDraftId === draft.id) resetReqForm();
                                    if (editingExpDraftId === draft.id) resetExpForm();
                                    if (editingExplDraftId === draft.id) resetExplForm();
                                    setConfirmDeleteDraftId(null);
                                    onNotify('info', `Deleted draft ${draft.refNo}.`);
                                  } finally {
                                    setDeletingDraftId(null);
                                  }
                                }}
                                className="h-8 px-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded cursor-pointer"
                              >
                                {deletingDraftId === draft.id ? 'Deleting...' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingDraftId === draft.id}
                                onClick={() => setConfirmDeleteDraftId(null)}
                                className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDraft(draft)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded cursor-pointer whitespace-nowrap"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={() => onDownloadRequest(draft)}
                                title="Download PDF"
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded cursor-pointer whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDraftId(draft.id)}
                                title="Delete draft"
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#556A62] hover:text-[#B91C1C] border border-[#DCE3E0] hover:border-[#FCA5A5] rounded cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REJECTED RETURN LIST */}
      {activeTab === 'rejected' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Ref No</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3">Returned By</th>
                    <th className="px-4 py-3">Rejection Reason</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {myRejectedRequests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center text-sm text-[#556A62]">
                        No rejected or returned files. Forms returned by the Manager for correction
                        will appear here.
                      </td>
                    </tr>
                  ) : (
                    myRejectedRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums whitespace-nowrap">
                          {req.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#0F1D18]">
                            {getFormTypeTitle(req.type)}
                          </span>
                          {(req.type === 'expired' || req.type === 'expired_list') &&
                            req.companyName && (
                              <span className="block text-xs text-[#556A62]">
                                {req.companyName}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums whitespace-nowrap">
                          {formatDisplayDate(req.date)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37]">
                          {req.items.length}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#2C3E37]">
                          <span className="font-medium">{req.approvedByName || 'Manager'}</span>
                          {req.reviewedAt && (
                            <span className="block text-[11px] text-[#788C84] tabular-nums">
                              {formatTimestamp(req.reviewedAt)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#991B1B] max-w-xs">
                          <div className="bg-[#FEF2F2] border border-[#FCA5A5] rounded px-2.5 py-1.5">
                            {req.rejectionReason || 'No reason specified.'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteRejectedId === req.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingRejectedId === req.id}
                                onClick={async () => {
                                  setDeletingRejectedId(req.id);
                                  try {
                                    await onDeleteRejectedRequest(req.id);
                                    if (editingRejectedReqId === req.id) resetReqForm();
                                    if (editingRejectedExpId === req.id) resetExpForm();
                                    if (editingRejectedExplId === req.id) resetExplForm();
                                    setConfirmDeleteRejectedId(null);
                                  } finally {
                                    setDeletingRejectedId(null);
                                  }
                                }}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {deletingRejectedId === req.id ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingRejectedId === req.id}
                                onClick={() => setConfirmDeleteRejectedId(null)}
                                className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onPreviewRequest(req)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenRejected(req)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded cursor-pointer whitespace-nowrap"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                                Open &amp; Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRejectedId(req.id)}
                                title="Delete rejected return permanently"
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* APPROVED & SUBMISSIONS LIST */}
      {activeTab === 'approved' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-[#E9EFEC] rounded-md">
                {(['approved', 'pending', 'all'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setHistoryFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      historyFilter === status
                        ? 'bg-white text-[#0F1D18] shadow-xs'
                        : 'text-[#556A62] hover:text-[#0F1D18]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
              <select
                value={historyType}
                onChange={(e) =>
                  setHistoryType(
                    e.target.value as 'all' | 'requisition' | 'expired' | 'expired_list'
                  )
                }
                aria-label="Filter by form type"
                className="h-9 px-3 text-xs font-medium bg-white border border-[#DCE3E0] rounded-md text-[#2C3E37] outline-none"
              >
                <option value="all">All Form Types</option>
                <option value="requisition">Requisition From</option>
                <option value="expired">Expired Medicine List</option>
                <option value="expired_list">Expired List</option>
              </select>
            </div>
            <div className="relative w-full lg:w-64">
              <Search className="w-4 h-4 text-[#788C84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search ref, company, product..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#DCE3E0] rounded-md focus:border-[#0B6B53] outline-none"
              />
            </div>
          </div>

          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Ref No</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3">Approved By</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#556A62]">
                        No forms found in this view.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((req) => (
                      <tr key={req.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                          {req.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#0F1D18]">
                            {getFormTypeTitle(req.type)}
                          </span>
                          {(req.type === 'expired' || req.type === 'expired_list') &&
                            req.companyName && (
                              <span className="block text-xs text-[#556A62]">
                                {req.companyName}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                          {formatDisplayDate(req.date)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37]">
                          {req.items.length}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#2C3E37]">
                          {req.approvedByName || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPreviewRequest(req)}
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            {req.status === 'approved' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onDownloadRequest(req)}
                                  title="Download PDF"
                                  className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Download
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onPrintRequest(req)}
                                  title="Print Form"
                                  className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#2C3E37] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  Print
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNT SETTINGS */}
      {activeTab === 'settings' && (
        <AccountSettingsPanel
          currentUser={currentUser}
          users={users}
          onUpdateProfile={onUpdateProfile}
          onNotify={onNotify}
        />
      )}
    </AppShell>
  );
}
