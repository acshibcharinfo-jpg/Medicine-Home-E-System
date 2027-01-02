import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Megaphone, Send, Trash2, Pencil } from 'lucide-react';
import { StaffDashboardNotice, User } from '../types';
import { formatTimestamp } from '../utils/storage';

interface StaffNoticeManagerProps {
  staffUsers: User[];
  staffNotices: StaffDashboardNotice[];
  initialStaffId?: string;
  onSaveNotice: (staff: User, message: string) => Promise<{ ok: boolean; error?: string }>;
  onClearNotice: (staffId: string) => Promise<{ ok: boolean; error?: string }>;
  onNotify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

export function estimateNoticeDurationSeconds(text: string): number {
  const len = text.trim().length;
  return Math.max(16, Math.round(12 + len * 0.24));
}

export function StaffNoticeManager({
  staffUsers,
  staffNotices,
  initialStaffId,
  onSaveNotice,
  onClearNotice,
  onNotify,
}: StaffNoticeManagerProps) {
  const [selectedStaffId, setSelectedStaffId] = useState<string>(() => {
    if (initialStaffId && staffUsers.some((u) => u.id === initialStaffId)) {
      return initialStaffId;
    }
    return staffUsers[0]?.id || '';
  });

  const [messageInput, setMessageInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteEditor, setConfirmDeleteEditor] = useState(false);
  const [confirmDeleteRowId, setConfirmDeleteRowId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialStaffId && staffUsers.some((u) => u.id === initialStaffId)) {
      setSelectedStaffId(initialStaffId);
    }
  }, [initialStaffId, staffUsers]);

  useEffect(() => {
    if (!selectedStaffId && staffUsers.length > 0) {
      setSelectedStaffId(staffUsers[0].id);
      return;
    }
    if (selectedStaffId && !staffUsers.some((u) => u.id === selectedStaffId)) {
      setSelectedStaffId(staffUsers[0]?.id || '');
    }
  }, [staffUsers, selectedStaffId]);

  const noticeByStaffId = useMemo(() => {
    const map = new Map<string, StaffDashboardNotice>();
    for (const notice of staffNotices) {
      if (notice.message.trim()) {
        map.set(notice.staffId, notice);
      }
    }
    return map;
  }, [staffNotices]);

  const selectedNoticeMessage = noticeByStaffId.get(selectedStaffId)?.message || '';

  useEffect(() => {
    setMessageInput(selectedNoticeMessage);
    setConfirmDeleteEditor(false);
    setError('');
  }, [selectedStaffId, selectedNoticeMessage]);

  const selectedStaff = useMemo(
    () => staffUsers.find((u) => u.id === selectedStaffId) || null,
    [staffUsers, selectedStaffId]
  );

  const selectedExistingNotice = selectedStaff ? noticeByStaffId.get(selectedStaff.id) : undefined;
  const trimmedMessage = messageInput.trim();
  const estimatedSeconds = estimateNoticeDurationSeconds(trimmedMessage);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedStaff || saving) return;
    if (!trimmedMessage) {
      setError('Please write a message to display in the Staff Dashboard scroll bar.');
      return;
    }
    setError('');
    setConfirmDeleteEditor(false);
    setSaving(true);
    try {
      const res = await onSaveNotice(selectedStaff, trimmedMessage);
      if (!res.ok) {
        setError(res.error || 'Failed to save staff notice.');
        return;
      }
      onNotify('success', `Dashboard scroll notice updated for ${selectedStaff.fullName}.`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteNotice(staffId: string, staffName: string) {
    if (deletingId) return;
    setDeletingId(staffId);
    try {
      const res = await onClearNotice(staffId);
      if (!res.ok) {
        onNotify('error', res.error || 'Failed to delete notice.');
        return;
      }
      if (staffId === selectedStaffId) {
        setMessageInput('');
        setConfirmDeleteEditor(false);
      }
      setConfirmDeleteRowId((prev) => (prev === staffId ? null : prev));
      onNotify('info', `Deleted dashboard scroll notice for ${staffName}.`);
    } finally {
      setDeletingId(null);
    }
  }

  if (staffUsers.length === 0) {
    return (
      <div className="bg-white border border-[#DCE3E0] rounded-lg p-8 text-center text-sm text-[#556A62]">
        No Staff / Employee accounts exist yet. Create a Staff account first to assign a dashboard notice.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Editor Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE3E0] rounded-lg p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DCE3E0]">
          <div>
            <h3 className="text-base font-semibold text-[#0F1D18] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0B6B53]" />
              Staff Dashboard Scroll Bar Notice
            </h3>
            <p className="text-xs text-[#556A62] mt-0.5">
              Select a specific staff member and write a message. It will loop smoothly at the top of their Staff Dashboard with pace matched to message length, and can be edited or deleted anytime.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label
              htmlFor="notice-staff-select"
              className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
            >
              Select Staff / Employee
            </label>
            <select
              id="notice-staff-select"
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none"
            >
              {staffUsers.map((staff) => {
                const hasNotice = noticeByStaffId.has(staff.id);
                return (
                  <option key={staff.id} value={staff.id}>
                    {staff.fullName} ({staff.mobile}){hasNotice ? ' • Active' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="notice-message-input"
                className="block text-xs font-semibold text-[#2C3E37]"
              >
                Scrolling Message for {selectedStaff?.fullName || 'Staff'}
              </label>
              <span className="text-[11px] text-[#556A62] tabular-nums">
                {trimmedMessage.length} chars · ~{estimatedSeconds}s loop
              </span>
            </div>
            <textarea
              id="notice-message-input"
              rows={3}
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Write instructions, reminders, or announcements for this staff member (Bengali or English)..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] placeholder:text-[#9AAEA6] focus:border-[#0B6B53] outline-none resize-y"
            />
            {error && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#556A62]">
            {selectedExistingNotice ? (
              <span>
                Last updated by <strong>{selectedExistingNotice.updatedByName}</strong> ·{' '}
                {formatTimestamp(selectedExistingNotice.updatedAt)}
              </span>
            ) : (
              <span>No notice is currently active for {selectedStaff?.fullName}.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedExistingNotice && selectedStaff && (
              confirmDeleteEditor ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving || deletingId === selectedStaff.id}
                    onClick={() => handleDeleteNotice(selectedStaff.id, selectedStaff.fullName)}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deletingId === selectedStaff.id ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === selectedStaff.id}
                    onClick={() => setConfirmDeleteEditor(false)}
                    className="h-9 px-3 text-xs font-medium text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving || deletingId === selectedStaff.id}
                  onClick={() => setConfirmDeleteEditor(true)}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Notice
                </button>
              )
            )}
            <button
              type="submit"
              disabled={saving || !selectedStaff}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save & Publish Notice'}
            </button>
          </div>
        </div>
      </form>

      {/* Active Staff Notices Table */}
      <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#DCE3E0] bg-[#F9FBFA] flex items-center justify-between">
          <h4 className="text-xs font-semibold text-[#0F1D18] uppercase tracking-wide">
            All Staff Dashboard Notices ({noticeByStaffId.size} Active)
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                <th className="px-4 py-3">Staff Name</th>
                <th className="px-4 py-3">Scroll Bar Message</th>
                <th className="px-4 py-3">Updated By</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC]">
              {staffUsers.map((staff) => {
                const activeNotice = noticeByStaffId.get(staff.id);
                return (
                  <tr
                    key={staff.id}
                    className={`transition-colors ${
                      selectedStaffId === staff.id ? 'bg-[#F2F8F6]/70' : 'hover:bg-[#F9FBFA]'
                    }`}
                  >
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-[#0F1D18] whitespace-nowrap">
                        {staff.fullName}
                      </p>
                      <p className="text-xs font-mono text-[#556A62] tabular-nums">
                        {staff.mobile}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top max-w-md">
                      {activeNotice ? (
                        <p className="text-xs sm:text-sm text-[#0F1D18] break-words">
                          {activeNotice.message}
                        </p>
                      ) : (
                        <span className="text-xs text-[#788C84] italic">No notice set</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-[#556A62] whitespace-nowrap">
                      {activeNotice ? (
                        <>
                          <p className="font-medium text-[#2C3E37]">{activeNotice.updatedByName}</p>
                          <p className="text-[11px] tabular-nums">
                            {formatTimestamp(activeNotice.updatedAt)}
                          </p>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      {activeNotice && confirmDeleteRowId === staff.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === staff.id}
                            onClick={() => handleDeleteNotice(staff.id, staff.fullName)}
                            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {deletingId === staff.id ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === staff.id}
                            onClick={() => setConfirmDeleteRowId(null)}
                            className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaffId(staff.id);
                              setConfirmDeleteRowId(null);
                            }}
                            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            {activeNotice ? 'Edit' : 'Write'}
                          </button>
                          {activeNotice && (
                            <button
                              type="button"
                              disabled={deletingId === staff.id}
                              onClick={() => setConfirmDeleteRowId(staff.id)}
                              title="Delete notice"
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] disabled:opacity-60 rounded cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
