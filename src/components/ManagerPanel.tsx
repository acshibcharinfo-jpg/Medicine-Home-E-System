import { useMemo, useState } from 'react';
import {
  Inbox,
  Archive,
  Search,
  Eye,
  Printer,
  Download,
  Check,
  Settings,
  Trash2,
  RotateCcw,
  X,
  Megaphone,
} from 'lucide-react';
import { MedicineRequest, StaffDashboardNotice, User } from '../types';
import { formatDisplayDate, formatTimestamp, getFormTypeTitle } from '../utils/storage';
import { AppShell, NavItem } from './AppShell';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { StaffNoticeManager } from './StaffNoticeManager';

type ManagerTab = 'inbox' | 'archive' | 'notices' | 'settings';

interface ManagerPanelProps {
  currentUser: User;
  users: User[];
  requests: MedicineRequest[];
  staffNotices: StaffDashboardNotice[];
  onLogout: () => void;
  onUpdateProfile: (updated: User) => Promise<{ ok: boolean; error?: string }>;
  onNotify: (kind: 'success' | 'error' | 'info', message: string) => void;
  onPreviewRequest: (req: MedicineRequest, canReview: boolean) => void;
  onPrintRequest: (req: MedicineRequest) => void;
  onDownloadRequest: (req: MedicineRequest) => void;
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string, reason: string) => Promise<{ ok: boolean; error?: string }> | void;
  onPermanentRejectRequest: (requestId: string) => Promise<void> | void;
  onDeleteRequest: (requestId: string) => Promise<void> | void;
  onSaveStaffNotice: (staff: User, message: string) => Promise<{ ok: boolean; error?: string }>;
  onClearStaffNotice: (staffId: string) => Promise<{ ok: boolean; error?: string }>;
}

export function ManagerPanel({
  currentUser,
  users,
  requests,
  staffNotices,
  onLogout,
  onUpdateProfile,
  onNotify,
  onPreviewRequest,
  onPrintRequest,
  onDownloadRequest,
  onApproveRequest,
  onRejectRequest,
  onPermanentRejectRequest,
  onDeleteRequest,
  onSaveStaffNotice,
  onClearStaffNotice,
}: ManagerPanelProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>('inbox');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'requisition' | 'expired' | 'expired_list'>(
    'all'
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<MedicineRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [permanentRejectingId, setPermanentRejectingId] = useState<string | null>(null);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests]
  );

  const approvedRequests = useMemo(
    () => requests.filter((r) => r.status === 'approved'),
    [requests]
  );

  const filteredInbox = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingRequests.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.refNo.toLowerCase().includes(q) ||
        r.staffName.toLowerCase().includes(q) ||
        ((r.type === 'expired' || r.type === 'expired_list') &&
          r.companyName.toLowerCase().includes(q)) ||
        r.items.some((item) => item.productName.toLowerCase().includes(q))
      );
    });
  }, [pendingRequests, search, typeFilter]);

  const filteredArchive = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvedRequests.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.refNo.toLowerCase().includes(q) ||
        r.staffName.toLowerCase().includes(q) ||
        ((r.type === 'expired' || r.type === 'expired_list') &&
          r.companyName.toLowerCase().includes(q)) ||
        r.items.some((item) => item.productName.toLowerCase().includes(q))
      );
    });
  }, [approvedRequests, search, typeFilter]);

  const staffUsers = useMemo(
    () => users.filter((u) => u.role === 'employee'),
    [users]
  );

  const activeNoticeCount = useMemo(
    () => staffNotices.filter((n) => n.message.trim().length > 0).length,
    [staffNotices]
  );

  const navItems: NavItem[] = [
    {
      id: 'inbox',
      label: 'Inbox',
      icon: <Inbox className="w-4 h-4" />,
      count: pendingRequests.length,
    },
    {
      id: 'archive',
      label: 'Approved Archive',
      icon: <Archive className="w-4 h-4" />,
      count: approvedRequests.length,
    },
    {
      id: 'notices',
      label: 'Staff Notices',
      icon: <Megaphone className="w-4 h-4" />,
      count: activeNoticeCount > 0 ? activeNoticeCount : undefined,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <AppShell
      currentUser={currentUser}
      onLogout={onLogout}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as ManagerTab);
        setSearch('');
        setConfirmDeleteId(null);
      }}
      pageTitle={
        activeTab === 'inbox'
          ? 'Manager Inbox — Pending Requests'
          : activeTab === 'archive'
            ? 'Approved Archive'
            : activeTab === 'notices'
              ? 'Staff Dashboard Notices'
              : 'Account Settings'
      }
    >
      {activeTab === 'settings' ? (
        <AccountSettingsPanel
          currentUser={currentUser}
          users={users}
          onUpdateProfile={onUpdateProfile}
          onNotify={onNotify}
        />
      ) : activeTab === 'notices' ? (
        <StaffNoticeManager
          staffUsers={staffUsers}
          staffNotices={staffNotices}
          onSaveNotice={onSaveStaffNotice}
          onClearNotice={onClearStaffNotice}
          onNotify={onNotify}
        />
      ) : (
      <div className="space-y-6">
        {/* Summary Row + Signature Stamp Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
            <p className="text-xs font-medium text-[#556A62]">Pending Inbox</p>
            <p className="text-2xl font-bold text-[#B45309] mt-1 tabular-nums">
              {pendingRequests.length}
            </p>
          </div>
          <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
            <p className="text-xs font-medium text-[#556A62]">Approved Archive</p>
            <p className="text-2xl font-bold text-[#15803D] mt-1 tabular-nums">
              {approvedRequests.length}
            </p>
          </div>
          <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#556A62]">Your Signature Stamp</p>
              <p className="text-xs font-semibold text-[#0F1D18] truncate mt-0.5">
                {currentUser.fullName}
              </p>
            </div>
            <div className="h-10 w-24 border border-[#DCE3E0] rounded bg-[#F9FBFA] flex items-center justify-center p-1 shrink-0">
              {currentUser.signatureDataUrl ? (
                <img
                  src={currentUser.signatureDataUrl}
                  alt="Your uploaded signature"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-[#788C84]">None</span>
              )}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E9EFEC] rounded-md">
              {(['all', 'requisition', 'expired', 'expired_list'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white text-[#0F1D18] shadow-xs'
                      : 'text-[#556A62] hover:text-[#0F1D18]'
                  }`}
                >
                  {t === 'all'
                    ? 'All Types'
                    : t === 'requisition'
                      ? 'Requisitions'
                      : t === 'expired'
                        ? 'Stock Out / Expired'
                        : 'Expired List'}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#788C84] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, staff, company, product..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#DCE3E0] rounded-md focus:border-[#0B6B53] outline-none"
            />
          </div>
        </div>

        {/* INBOX TABLE */}
        {activeTab === 'inbox' && (
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Ref No</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Submitted By</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredInbox.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-14 text-center text-sm text-[#556A62]">
                        Inbox is clear. There are no pending requests waiting for review.
                      </td>
                    </tr>
                  ) : (
                    filteredInbox.map((req) => (
                      <tr key={req.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                          {req.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-[#0F1D18]">
                            {getFormTypeTitle(req.type)}
                          </span>
                          {(req.type === 'expired' || req.type === 'expired_list') && req.companyName && (
                            <span className="block text-xs text-[#556A62]">{req.companyName}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[#0F1D18] font-medium">{req.staffName}</span>
                          <span className="block text-xs text-[#788C84] tabular-nums">
                            {formatTimestamp(req.submittedAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                          {formatDisplayDate(req.date)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37] font-medium">
                          {req.items.length}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPreviewRequest(req, true)}
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0F1D18] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadRequest(req)}
                              title="Download PDF"
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </button>
                            <button
                              type="button"
                              disabled={permanentRejectingId === req.id}
                              onClick={async () => {
                                setPermanentRejectingId(req.id);
                                try {
                                  await onPermanentRejectRequest(req.id);
                                } finally {
                                  setPermanentRejectingId(null);
                                }
                              }}
                              title="Reject and delete permanently"
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FCA5A5] hover:bg-[#FEE2E2] disabled:opacity-60 rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {permanentRejectingId === req.id ? 'Rejecting...' : 'Reject'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(req);
                                setRejectReason('');
                                setRejectError('');
                              }}
                              title="Return to staff with reason"
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Rejected Return
                            </button>
                            <button
                              type="button"
                              onClick={() => onApproveRequest(req.id)}
                              className="h-8 px-3 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ARCHIVE TABLE */}
        {activeTab === 'archive' && (
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Ref No</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Signed &amp; Approved</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredArchive.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-14 text-center text-sm text-[#556A62]">
                        No approved forms match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredArchive.map((req) => (
                      <tr key={req.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                          {req.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-[#0F1D18]">
                            {getFormTypeTitle(req.type)}
                          </span>
                          {(req.type === 'expired' || req.type === 'expired_list') && req.companyName && (
                            <span className="block text-xs text-[#556A62]">{req.companyName}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#2C3E37]">{req.staffName}</td>
                        <td className="px-4 py-3 text-xs text-[#556A62] tabular-nums">
                          {formatDisplayDate(req.date)}
                        </td>
                        <td className="px-4 py-3">
                          {req.status === 'approved' ? (
                            <div>
                              <span className="text-xs font-semibold text-[#15803D]">
                                {req.approvedByName || currentUser.fullName}
                              </span>
                              <span className="block text-[11px] text-[#788C84] tabular-nums">
                                {formatTimestamp(req.reviewedAt)}
                              </span>
                            </div>
                          ) : (
                            <div>
                              <span className="text-xs font-semibold text-[#B91C1C]">Rejected</span>
                              <span className="block text-xs text-[#556A62]">
                                {req.rejectionReason || 'No reason provided'}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteId === req.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === req.id}
                                onClick={async () => {
                                  setDeletingId(req.id);
                                  try {
                                    await onDeleteRequest(req.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setDeletingId(null);
                                  }
                                }}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {deletingId === req.id ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === req.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onPreviewRequest(req, false)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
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
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#2C3E37] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Print
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(req.id)}
                                title="Delete approved submission permanently"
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
        )}
      </div>
      )}

      {/* Rejected Return Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D18]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Rejected Return Reason"
          onClick={(e) => {
            if (e.target === e.currentTarget && !rejecting) {
              setRejectTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md bg-white border border-[#DCE3E0] rounded-lg shadow-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE3E0] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F1D18]">Rejected Return</h3>
                <p className="text-xs text-[#556A62] mt-0.5">
                  {rejectTarget.refNo} · {rejectTarget.staffName}
                </p>
              </div>
              <button
                type="button"
                disabled={rejecting}
                onClick={() => setRejectTarget(null)}
                aria-label="Close modal"
                className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[#556A62]">
                This file will be returned to <strong>{rejectTarget.staffName}</strong>&apos;s{' '}
                <strong>Rejected Return</strong> section so they can correct and resubmit it.
              </p>
              <div>
                <label
                  htmlFor="inbox-reject-reason"
                  className="block text-xs font-semibold text-[#0F1D18] mb-1.5"
                >
                  Reason for Rejection / Correction Needed
                </label>
                <textarea
                  id="inbox-reject-reason"
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError('');
                  }}
                  placeholder="Write what needs to be corrected..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#C5D1CC] rounded-md focus:border-[#B91C1C] outline-none resize-y"
                  autoFocus
                />
                {rejectError && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">{rejectError}</p>
                )}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-[#F9FBFA] border-t border-[#DCE3E0] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={rejecting}
                onClick={() => setRejectTarget(null)}
                className="h-9 px-4 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] rounded-md hover:bg-[#F6F8F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejecting}
                onClick={async () => {
                  const trimmed = rejectReason.trim();
                  if (!trimmed) {
                    setRejectError('Please specify the reason for returning this file.');
                    return;
                  }
                  setRejectError('');
                  setRejecting(true);
                  try {
                    const res = await onRejectRequest(rejectTarget.id, trimmed);
                    if (res && !res.ok) {
                      setRejectError(res.error || 'Failed to return request.');
                      return;
                    }
                    setRejectTarget(null);
                    setRejectReason('');
                  } finally {
                    setRejecting(false);
                  }
                }}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {rejecting ? 'Returning...' : 'Confirm Rejected Return'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
