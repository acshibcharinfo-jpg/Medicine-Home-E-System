import { useState } from 'react';
import { Check, Download, Printer, X, Trash2, RotateCcw } from 'lucide-react';
import { MedicineRequest, User } from '../types';
import { PrintableFormDocument } from './PrintableFormDocument';

interface FormPreviewModalProps {
  request: MedicineRequest;
  currentUser: User;
  staffSignatureFallback?: string;
  managerSignatureFallback?: string;
  canReview?: boolean;
  onClose: () => void;
  onPrint: (request: MedicineRequest) => void;
  onDownload?: (request: MedicineRequest) => void;
  onApprove?: (requestId: string) => void;
  onReject?: (requestId: string, reason: string) => Promise<{ ok: boolean; error?: string }> | void;
  onPermanentReject?: (requestId: string) => Promise<void> | void;
  onDelete?: (requestId: string) => Promise<void> | void;
}

export function FormPreviewModal({
  request,
  currentUser,
  staffSignatureFallback,
  managerSignatureFallback,
  canReview = false,
  onClose,
  onPrint,
  onDownload,
  onApprove,
  onReject,
  onPermanentReject,
  onDelete,
}: FormPreviewModalProps) {
  const [confirmReject, setConfirmReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const showManagerActions = canReview && currentUser.role === 'manager' && request.status === 'pending';
  const showManagerApprovedDelete =
    currentUser.role === 'manager' && request.status === 'approved' && Boolean(onDelete);
  const canDownload =
    Boolean(onDownload) &&
    (currentUser.role === 'manager' || currentUser.role === 'admin' || request.status === 'approved');

  async function handleConfirmReject() {
    if (!onReject || rejecting) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setRejectError('Please specify the reason why this form is being returned.');
      return;
    }
    setRejectError('');
    setRejecting(true);
    try {
      const res = await onReject(request.id, trimmed);
      if (res && !res.ok) {
        setRejectError(res.error || 'Failed to return form. Please try again.');
        return;
      }
      setConfirmReject(false);
      setRejectReason('');
      onClose();
    } finally {
      setRejecting(false);
    }
  }

  async function handleConfirmDeleteApproved() {
    if (!onDelete || deleting) return;
    setDeleting(true);
    try {
      await onDelete(request.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-[#0F1D18]/55 overflow-y-auto p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={request.type === 'requisition' ? 'Requisition From Preview' : 'Expired Medicine List Preview'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[900px] bg-[#F6F8F7] border border-[#DCE3E0] rounded-lg overflow-hidden my-4">
        {/* Modal Toolbar */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-white border-b border-[#DCE3E0] px-4 sm:px-6 py-3.5">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-[#0F1D18] truncate">
              {request.type === 'requisition' ? 'Requisition From' : 'Expired Medicine List'}
            </h3>
            <p className="text-xs text-[#556A62] font-mono tabular-nums">
              {request.refNo} · {request.staffName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canDownload && onDownload && (
              <button
                type="button"
                onClick={() => onDownload(request)}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
            )}
            <button
              type="button"
              onClick={() => onPrint(request)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1D18] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Form
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="h-9 w-9 inline-flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] hover:bg-[#F2F8F6] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Document Body */}
        <div className="p-4 sm:p-7">
          <PrintableFormDocument
            request={request}
            staffSignatureFallback={staffSignatureFallback}
            managerSignatureFallback={managerSignatureFallback}
          />
        </div>

        {/* Manager Approval Action Bar */}
        {showManagerActions && (
          <div className="bg-white border-t border-[#DCE3E0] px-4 sm:px-6 py-4">
            {!currentUser.signatureDataUrl && !confirmReject && (
              <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-3 py-2 mb-3">
                Note: No signature image is uploaded to your manager account yet. Approval will
                display your printed name ({currentUser.fullName}). Ask Admin to upload your PNG/JPG
                signature for an image stamp.
              </p>
            )}

            {confirmReject ? (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="preview-reject-reason"
                    className="block text-xs font-semibold text-[#991B1B] mb-1.5"
                  >
                    Reason for Rejected Return (visible to {request.staffName})
                  </label>
                  <textarea
                    id="preview-reject-reason"
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => {
                      setRejectReason(e.target.value);
                      if (rejectError) setRejectError('');
                    }}
                    placeholder="Write what is wrong or needs correction (e.g., wrong quantity, missing barcode, wrong company)..."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#FCA5A5] rounded-md text-[#0F1D18] focus:border-[#B91C1C] outline-none resize-y"
                    autoFocus
                  />
                  {rejectError && (
                    <p className="mt-1 text-xs font-medium text-[#B91C1C]">{rejectError}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={rejecting}
                    onClick={() => {
                      setConfirmReject(false);
                      setRejectError('');
                    }}
                    className="h-9 px-4 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] rounded-md hover:bg-[#F6F8F7] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={rejecting}
                    onClick={handleConfirmReject}
                    className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {rejecting ? 'Returning...' : 'Confirm Rejected Return'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#556A62]">
                  Approve to sign, <strong className="text-[#991B1B]">Rejected Return</strong> to send back with reason, or <strong className="text-[#991B1B]">Reject</strong> to delete.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {onPermanentReject && (
                    <button
                      type="button"
                      disabled={rejecting}
                      onClick={async () => {
                        setRejecting(true);
                        try {
                          await onPermanentReject(request.id);
                          onClose();
                        } finally {
                          setRejecting(false);
                        }
                      }}
                      title="Reject and permanently delete this form"
                      className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FCA5A5] hover:bg-[#FEE2E2] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {rejecting ? 'Deleting...' : 'Reject'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={rejecting}
                    onClick={() => {
                      setRejectError('');
                      setConfirmReject(true);
                    }}
                    className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Rejected Return
                  </button>
                  <button
                    type="button"
                    disabled={rejecting}
                    onClick={() => {
                      if (onApprove) {
                        onApprove(request.id);
                        onClose();
                      }
                    }}
                    className="h-10 px-5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    Approve &amp; Sign
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Manager Approved Deletion Bar */}
        {showManagerApprovedDelete && (
          <div className="bg-white border-t border-[#DCE3E0] px-4 sm:px-6 py-4">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#991B1B]">
                  Are you sure you want to permanently delete this approved submission? This cannot be undone.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="h-9 px-4 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] rounded-md hover:bg-[#F6F8F7] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleConfirmDeleteApproved}
                    className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleting ? 'Deleting...' : 'Delete Permanently'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#556A62]">
                  Manager control: permanently remove this approved submission from the archive.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Submission
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
