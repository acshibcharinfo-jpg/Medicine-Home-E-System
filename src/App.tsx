import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { MedicineRequest, StaffDashboardNotice, ToastMessage, User } from './types';
import {
  DEFAULT_COMPANIES,
  STORAGE_KEYS,
  generateId,
  generateRefNo,
  isDefaultCompany,
  loadCompanies,
  loadDrafts,
  loadRequests,
  loadSessionUserId,
  loadStaffNotices,
  loadUsers,
  resetAllSystemData,
  saveCompanies,
  saveDrafts,
  saveRequests,
  saveSessionUserId,
  saveStaffNotices,
  saveUsers,
} from './utils/storage';
import { isSupabaseConfigured } from './lib/supabase';
import {
  addCompanyInSupabase,
  deleteCompanyInSupabase,
  deleteRequestInSupabase,
  deleteStaffNoticeInSupabase,
  deleteUserInSupabase,
  fetchAllFromSupabase,
  insertRequestWithUniqueRefNo,
  resetSystemInSupabase,
  restoreDefaultCompaniesInSupabase,
  resubmitRequestInSupabase,
  updateRequestStatusInSupabase,
  upsertDraftInSupabase,
  upsertStaffNoticeInSupabase,
  upsertUserInSupabase,
} from './services/supabaseService';
import { downloadElementAsPdf, openElementPdfForPrint } from './utils/pdf';
import { LoginView } from './components/LoginView';
import { AdminPanel } from './components/AdminPanel';
import { EmployeePanel } from './components/EmployeePanel';
import { ManagerPanel } from './components/ManagerPanel';
import { FormPreviewModal } from './components/FormPreviewModal';
import { PrintableFormDocument } from './components/PrintableFormDocument';

interface PreviewState {
  request: MedicineRequest;
  canReview: boolean;
}

interface PdfRenderJob {
  mode: 'download' | 'print';
  request: MedicineRequest;
  tab?: Window | null;
  nonce: number;
}

export default function App() {
  const [users, setUsers] = useState<User[]>(() => loadUsers());
  const [requests, setRequests] = useState<MedicineRequest[]>(() => loadRequests());
  const [drafts, setDrafts] = useState<MedicineRequest[]>(() => loadDrafts());
  const [staffNotices, setStaffNotices] = useState<StaffDashboardNotice[]>(() => loadStaffNotices());
  const [companies, setCompanies] = useState<string[]>(() => loadCompanies());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => loadSessionUserId());

  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [printJob, setPrintJob] = useState<{ request: MedicineRequest; nonce: number } | null>(null);
  const [pdfJob, setPdfJob] = useState<PdfRenderJob | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const printTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const syncEpochRef = useRef(0);
  const printRef = useRef<HTMLDivElement>(null);
  const downloadRef = useRef<HTMLDivElement>(null);

  const currentUser = useMemo(() => {
    if (!sessionUserId) return null;
    const found = users.find((u) => u.id === sessionUserId);
    if (!found || !found.isActive) return null;
    return found;
  }, [users, sessionUserId]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveRequests(requests);
  }, [requests]);

  useEffect(() => {
    saveDrafts(drafts);
  }, [drafts]);

  useEffect(() => {
    saveCompanies(companies);
  }, [companies]);

  useEffect(() => {
    saveStaffNotices(staffNotices);
  }, [staffNotices]);

  useEffect(() => {
    return () => {
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  const notify = useCallback((kind: ToastMessage['kind'], message: string) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const syncFromSupabase = useCallback(
    async (silent = true) => {
      if (!isSupabaseConfigured || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      const startEpoch = syncEpochRef.current;
      try {
        const res = await fetchAllFromSupabase();
        if (syncEpochRef.current !== startEpoch) return;
        if (!res.ok || !res.data) {
          if (!silent) {
            notify(
              'error',
              `Supabase sync failed: ${res.error || 'Run supabase_schema.sql in SQL Editor.'}`
            );
          }
          return;
        }
        if (res.data.users.length > 0) {
          const { users: remoteUsers, hasPhotoColumn } = res.data;
          setUsers((prev) =>
            remoteUsers.map((ru) => {
              if (hasPhotoColumn) return ru;
              const localMatch = prev.find((lu) => lu.id === ru.id);
              return localMatch?.photoDataUrl ? { ...ru, photoDataUrl: localMatch.photoDataUrl } : ru;
            })
          );
        }
        if (res.data.companies.length > 0) setCompanies(res.data.companies);

        let nextDrafts = res.data.drafts;
        const migratedFlagKey = 'mh_drafts_cloud_migrated_v1';
        let hasMigrated = false;
        try {
          hasMigrated = window.localStorage.getItem(migratedFlagKey) === '1';
        } catch {
          hasMigrated = true;
        }
        if (!hasMigrated) {
          const localOnlyDrafts = loadDrafts().filter(
            (ld) => !nextDrafts.some((rd) => rd.id === ld.id)
          );
          if (localOnlyDrafts.length > 0) {
            const migrated: MedicineRequest[] = [];
            for (const ld of localOnlyDrafts) {
              const upRes = await upsertDraftInSupabase(ld);
              if (upRes.ok && upRes.data) {
                migrated.push(upRes.data);
              }
            }
            if (syncEpochRef.current !== startEpoch) return;
            if (migrated.length > 0) {
              nextDrafts = [...migrated, ...nextDrafts];
            }
          }
          try {
            window.localStorage.setItem(migratedFlagKey, '1');
          } catch {
            // ignore storage errors
          }
        }

        setRequests(res.data.requests);
        setDrafts(nextDrafts);
        setStaffNotices(res.data.staffNotices);
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [notify]
  );

  // Load latest data from Supabase on startup
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void syncFromSupabase(false);
  }, [syncFromSupabase]);

  // Keep requests/users/companies live across tabs and devices (Staff <-> Manager)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncFromSupabase(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromSupabase(true);
      }
    }, 8000);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [syncFromSupabase]);

  // Sync local drafts & requests across tabs of the same browser
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.drafts && !isSupabaseConfigured) {
        setDrafts(loadDrafts());
      } else if (e.key === STORAGE_KEYS.requests && !isSupabaseConfigured) {
        setRequests(loadRequests());
      } else if (e.key === STORAGE_KEYS.staffNotices && !isSupabaseConfigured) {
        setStaffNotices(loadStaffNotices());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleDismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLogin = useCallback(
    (user: User) => {
      setSessionUserId(user.id);
      saveSessionUserId(user.id);
      notify('success', `Welcome back, ${user.fullName}.`);
      if (isSupabaseConfigured) {
        void syncFromSupabase(true);
      }
    },
    [notify, syncFromSupabase]
  );

  const handleLogout = useCallback(() => {
    setSessionUserId(null);
    saveSessionUserId(null);
    setPreview(null);
  }, []);

  // Admin user management
  const handleCreateUser = useCallback(
    (newUser: User) => {
      setUsers((prev) => [newUser, ...prev]);
      if (isSupabaseConfigured) {
        void upsertUserInSupabase(newUser).then((res) => {
          if (!res.ok) notify('error', `Failed to save user to Supabase: ${res.error}`);
        });
      }
    },
    [notify]
  );

  const handleUpdateUser = useCallback(
    (updated: User) => {
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      if (updated.id === sessionUserId && !updated.isActive) {
        setSessionUserId(null);
        saveSessionUserId(null);
      }
      if (isSupabaseConfigured) {
        void upsertUserInSupabase(updated).then((res) => {
          if (!res.ok) notify('error', `Failed to update user in Supabase: ${res.error}`);
        });
      }
    },
    [sessionUserId, notify]
  );

  const handleUpdateProfile = useCallback(
    async (updated: User): Promise<{ ok: boolean; error?: string }> => {
      if (isSupabaseConfigured) {
        const res = await upsertUserInSupabase(updated);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to update settings in Supabase.' };
        }
      }
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      return { ok: true };
    },
    []
  );

  const handleDeleteUser = useCallback(
    (userId: string) => {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      if (userId === sessionUserId) {
        setSessionUserId(null);
        saveSessionUserId(null);
      }
      if (isSupabaseConfigured) {
        void deleteUserInSupabase(userId).then((res) => {
          if (!res.ok) notify('error', `Failed to delete user in Supabase: ${res.error}`);
        });
      }
    },
    [sessionUserId, notify]
  );

  // Company list management (shared between Admin Panel and Employee forms)
  const handleAddCompany = useCallback(
    (companyName: string): boolean => {
      const clean = companyName.trim();
      if (!clean) return false;
      const exists = companies.some((c) => c.toLowerCase() === clean.toLowerCase());
      if (exists) return false;
      setCompanies((prev) => {
        if (prev.some((c) => c.toLowerCase() === clean.toLowerCase())) return prev;
        return [...prev, clean].sort((a, b) => a.localeCompare(b));
      });
      if (isSupabaseConfigured) {
        void addCompanyInSupabase(clean, isDefaultCompany(clean)).then((res) => {
          if (!res.ok) notify('error', `Failed to add company in Supabase: ${res.error}`);
        });
      }
      return true;
    },
    [companies, notify]
  );

  const handleDeleteCompany = useCallback(
    (companyName: string) => {
      setCompanies((prev) => prev.filter((c) => c !== companyName));
      if (isSupabaseConfigured) {
        void deleteCompanyInSupabase(companyName).then((res) => {
          if (!res.ok) notify('error', `Failed to delete company in Supabase: ${res.error}`);
        });
      }
    },
    [notify]
  );

  const handleRestoreDefaultCompanies = useCallback(() => {
    setCompanies((prev) => {
      const next = [...prev];
      DEFAULT_COMPANIES.forEach((dc) => {
        if (!next.some((c) => c.toLowerCase() === dc.toLowerCase())) {
          next.push(dc);
        }
      });
      return next.sort((a, b) => a.localeCompare(b));
    });
    if (isSupabaseConfigured) {
      void restoreDefaultCompaniesInSupabase(DEFAULT_COMPANIES).then((res) => {
        if (!res.ok) notify('error', `Failed to restore companies in Supabase: ${res.error}`);
      });
    }
  }, [notify]);

  const handleResetSystem = useCallback(() => {
    const fresh = resetAllSystemData();
    setUsers(fresh.users);
    setRequests(fresh.requests);
    setDrafts([]);
    setStaffNotices([]);
    setCompanies(fresh.companies);
    setPreview(null);
    setPrintJob(null);
    if (isSupabaseConfigured) {
      void resetSystemInSupabase(fresh.users, fresh.companies).then((res) => {
        if (!res.ok) {
          notify('error', `Supabase reset failed: ${res.error}`);
        } else {
          notify('success', 'System reset complete in Supabase.');
        }
      });
    } else {
      notify('success', 'System reset complete. All forms cleared and defaults restored.');
    }
  }, [notify]);

  // Request workflow
  const handleSubmitRequest = useCallback(
    async (
      req: MedicineRequest
    ): Promise<{ ok: boolean; request?: MedicineRequest; error?: string }> => {
      if (isSupabaseConfigured) {
        const res = await insertRequestWithUniqueRefNo(req);
        if (!res.ok || !res.data) {
          const message = res.error || 'Failed to submit request to Supabase.';
          notify('error', `Submit failed: ${message}`);
          return { ok: false, error: message };
        }
        const savedReq = res.data;
        syncEpochRef.current += 1;
        setRequests((prev) => [savedReq, ...prev.filter((r) => r.id !== savedReq.id)]);
        return { ok: true, request: savedReq };
      }

      const nextRefNo = generateRefNo(req.type, requests);
      const localReq: MedicineRequest = { ...req, refNo: nextRefNo };
      setRequests((prev) => [localReq, ...prev.filter((r) => r.id !== localReq.id)]);
      return { ok: true, request: localReq };
    },
    [requests, notify]
  );

  const handleSaveDraft = useCallback(
    async (
      draft: MedicineRequest
    ): Promise<{ ok: boolean; draft?: MedicineRequest; error?: string }> => {
      if (isSupabaseConfigured) {
        const res = await upsertDraftInSupabase(draft);
        if (!res.ok || !res.data) {
          const message = res.error || 'Failed to save draft to Supabase.';
          notify('error', `Save draft failed: ${message}`);
          return { ok: false, error: message };
        }
        const savedDraft = res.data;
        syncEpochRef.current += 1;
        setDrafts((prev) => {
          const next = [savedDraft, ...prev.filter((d) => d.id !== savedDraft.id)];
          saveDrafts(next);
          return next;
        });
        return { ok: true, draft: savedDraft };
      }

      const next = (() => {
        const idx = drafts.findIndex((d) => d.id === draft.id);
        if (idx >= 0) {
          return [draft, ...drafts.filter((d) => d.id !== draft.id)];
        }
        return [draft, ...drafts];
      })();
      const saved = saveDrafts(next);
      if (!saved) {
        const message =
          'Failed to save draft in browser storage (storage may be full or blocked).';
        notify('error', message);
        return { ok: false, error: message };
      }
      setDrafts(next);
      return { ok: true, draft };
    },
    [drafts, notify]
  );

  const handleDeleteDraft = useCallback(
    async (draftId: string) => {
      if (isSupabaseConfigured) {
        const res = await deleteRequestInSupabase(draftId);
        if (!res.ok) {
          notify('error', `Failed to delete draft in Supabase: ${res.error}`);
          return;
        }
      }
      syncEpochRef.current += 1;
      setDrafts((prev) => {
        const next = prev.filter((d) => d.id !== draftId);
        saveDrafts(next);
        return next;
      });
      setPreview((prev) => (prev?.request.id === draftId ? null : prev));
      setPrintJob((prev) => (prev?.request.id === draftId ? null : prev));
      setPdfJob((prev) => (prev?.request.id === draftId ? null : prev));
    },
    [notify]
  );

  const handleApproveRequest = useCallback(
    (requestId: string) => {
      if (!currentUser || currentUser.role !== 'manager') return;
      const target = requests.find((r) => r.id === requestId);
      const reviewedAt = new Date().toISOString();
      syncEpochRef.current += 1;
      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            status: 'approved',
            approvedById: currentUser.id,
            approvedByName: currentUser.fullName,
            approvedBySignature: currentUser.signatureDataUrl,
            reviewedAt,
            rejectionReason: undefined,
          };
        })
      );
      if (isSupabaseConfigured) {
        void updateRequestStatusInSupabase(requestId, {
          status: 'approved',
          approvedById: currentUser.id,
          approvedByName: currentUser.fullName,
          approvedBySignature: currentUser.signatureDataUrl,
          reviewedAt,
        }).then((res) => {
          if (!res.ok) notify('error', `Failed to save approval in Supabase: ${res.error}`);
        });
      }
      if (target) {
        notify('success', `Approved and signed ${target.refNo}.`);
      }
    },
    [currentUser, requests, notify]
  );

  const handleRejectRequest = useCallback(
    async (requestId: string, reason: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || currentUser.role !== 'manager') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        return { ok: false, error: 'Please enter a reason for returning this request.' };
      }

      const target = requests.find((r) => r.id === requestId);
      const reviewedAt = new Date().toISOString();

      if (isSupabaseConfigured) {
        const res = await updateRequestStatusInSupabase(requestId, {
          status: 'rejected',
          approvedById: currentUser.id,
          approvedByName: currentUser.fullName,
          reviewedAt,
          rejectionReason: trimmedReason,
        });
        if (!res.ok) {
          const message = res.error || 'Failed to return request in Supabase.';
          notify('error', `Rejected Return failed: ${message}`);
          return { ok: false, error: message };
        }
      }

      syncEpochRef.current += 1;
      setRequests((prev) =>
        prev.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            status: 'rejected',
            approvedById: currentUser.id,
            approvedByName: currentUser.fullName,
            approvedBySignature: undefined,
            reviewedAt,
            rejectionReason: trimmedReason,
          };
        })
      );
      setPreview((prev) => (prev?.request.id === requestId ? null : prev));
      setPrintJob((prev) => (prev?.request.id === requestId ? null : prev));
      setPdfJob((prev) => (prev?.request.id === requestId ? null : prev));

      if (target) {
        notify('info', `Returned ${target.refNo} to ${target.staffName} for correction.`);
      }
      return { ok: true };
    },
    [currentUser, requests, notify]
  );

  const handleResubmitRequest = useCallback(
    async (
      req: MedicineRequest
    ): Promise<{ ok: boolean; request?: MedicineRequest; error?: string }> => {
      const cleanReq: MedicineRequest = {
        ...req,
        status: 'pending',
        approvedById: undefined,
        approvedByName: undefined,
        approvedBySignature: undefined,
        reviewedAt: undefined,
        rejectionReason: undefined,
      } as MedicineRequest;

      if (isSupabaseConfigured) {
        const res = await resubmitRequestInSupabase(cleanReq);
        if (!res.ok || !res.data) {
          const message = res.error || 'Failed to resubmit request to Supabase.';
          notify('error', `Resubmit failed: ${message}`);
          return { ok: false, error: message };
        }
        const savedReq = res.data;
        syncEpochRef.current += 1;
        setRequests((prev) => [savedReq, ...prev.filter((r) => r.id !== savedReq.id)]);
        return { ok: true, request: savedReq };
      }

      setRequests((prev) => [cleanReq, ...prev.filter((r) => r.id !== cleanReq.id)]);
      return { ok: true, request: cleanReq };
    },
    [notify]
  );

  const handlePermanentRejectRequest = useCallback(
    async (requestId: string) => {
      if (!currentUser || currentUser.role !== 'manager') return;
      const target = requests.find((r) => r.id === requestId);
      if (isSupabaseConfigured) {
        const res = await deleteRequestInSupabase(requestId);
        if (!res.ok) {
          notify('error', `Failed to reject and delete request in Supabase: ${res.error}`);
          return;
        }
      }
      syncEpochRef.current += 1;
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      setPreview((prev) => (prev?.request.id === requestId ? null : prev));
      setPrintJob((prev) => (prev?.request.id === requestId ? null : prev));
      setPdfJob((prev) => (prev?.request.id === requestId ? null : prev));
      if (target) {
        notify('info', `Rejected and permanently deleted ${target.refNo}.`);
      }
    },
    [currentUser, requests, notify]
  );

  const handleDeleteApprovedRequest = useCallback(
    async (requestId: string) => {
      if (!currentUser || currentUser.role !== 'manager') return;
      const target = requests.find((r) => r.id === requestId);
      if (isSupabaseConfigured) {
        const res = await deleteRequestInSupabase(requestId);
        if (!res.ok) {
          notify('error', `Failed to delete approved form in Supabase: ${res.error}`);
          return;
        }
      }
      syncEpochRef.current += 1;
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      setPreview((prev) => (prev?.request.id === requestId ? null : prev));
      setPrintJob((prev) => (prev?.request.id === requestId ? null : prev));
      setPdfJob((prev) => (prev?.request.id === requestId ? null : prev));
      if (target) {
        notify('info', `Permanently deleted ${target.refNo}.`);
      }
    },
    [currentUser, requests, notify]
  );

  const handleDeleteRejectedRequest = useCallback(
    async (requestId: string) => {
      if (!currentUser || currentUser.role !== 'employee') return;
      const target = requests.find((r) => r.id === requestId);
      if (!target || target.staffId !== currentUser.id || target.status !== 'rejected') return;
      if (isSupabaseConfigured) {
        const res = await deleteRequestInSupabase(requestId);
        if (!res.ok) {
          notify('error', `Failed to delete rejected file in Supabase: ${res.error}`);
          return;
        }
      }
      syncEpochRef.current += 1;
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      setPreview((prev) => (prev?.request.id === requestId ? null : prev));
      setPrintJob((prev) => (prev?.request.id === requestId ? null : prev));
      setPdfJob((prev) => (prev?.request.id === requestId ? null : prev));
      notify('info', `Permanently deleted ${target.refNo}.`);
    },
    [currentUser, requests, notify]
  );

  const handleSaveStaffNotice = useCallback(
    async (staff: User, message: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'manager')) {
        return { ok: false, error: 'Only Admin or Manager can set staff dashboard notices.' };
      }
      const trimmed = message.trim();
      if (!trimmed) {
        return { ok: false, error: 'Please enter a message.' };
      }
      const notice: StaffDashboardNotice = {
        staffId: staff.id,
        staffName: staff.fullName,
        message: trimmed,
        updatedById: currentUser.id,
        updatedByName: currentUser.fullName,
        updatedByRole: currentUser.role,
        updatedAt: new Date().toISOString(),
      };
      if (isSupabaseConfigured) {
        const res = await upsertStaffNoticeInSupabase(notice);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to save staff notice in Supabase.' };
        }
      }
      syncEpochRef.current += 1;
      setStaffNotices((prev) => {
        const next = [notice, ...prev.filter((n) => n.staffId !== staff.id)];
        saveStaffNotices(next);
        return next;
      });
      return { ok: true };
    },
    [currentUser]
  );

  const handleClearStaffNotice = useCallback(
    async (staffId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'manager')) {
        return { ok: false, error: 'Only Admin or Manager can clear staff dashboard notices.' };
      }
      if (isSupabaseConfigured) {
        const res = await deleteStaffNoticeInSupabase(staffId);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to clear staff notice in Supabase.' };
        }
      }
      syncEpochRef.current += 1;
      setStaffNotices((prev) => {
        const next = prev.filter((n) => n.staffId !== staffId);
        saveStaffNotices(next);
        return next;
      });
      return { ok: true };
    },
    [currentUser]
  );

  const triggerFallbackPrint = useCallback((req: MedicineRequest) => {
    setPrintJob((prev) => ({ request: req, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handlePrintRequest = useCallback(
    (req: MedicineRequest) => {
      if (pdfJob) return;
      let newTab: Window | null = null;
      try {
        newTab = window.open('about:blank', '_blank');
        if (newTab && !newTab.closed) {
          newTab.document.title = `Medicine Home - ${req.refNo}`;
          if (newTab.document.body) {
            newTab.document.body.innerHTML =
              '<div style="font-family:system-ui,sans-serif;padding:32px;color:#0F1D18;font-size:14px;">Preparing PDF for print...</div>';
          }
        }
      } catch {
        newTab = null;
      }
      setPdfJob({
        mode: 'print',
        request: req,
        tab: newTab,
        nonce: Date.now(),
      });
    },
    [pdfJob]
  );

  useEffect(() => {
    if (!printJob) return;
    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      const node = printRef.current;
      if (!node || cancelled) return;
      const imgs = Array.from(node.querySelectorAll('img'));
      const waitImgs = Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.addEventListener('load', () => resolve(), { once: true });
                img.addEventListener('error', () => resolve(), { once: true });
              })
        )
      );
      void waitImgs.then(() => {
        if (cancelled) return;
        if (printTimerRef.current !== null) {
          window.clearTimeout(printTimerRef.current);
        }
        printTimerRef.current = window.setTimeout(() => {
          if (!cancelled) {
            window.print();
          }
        }, 80);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [printJob]);

  const handleDownloadRequest = useCallback(
    (req: MedicineRequest) => {
      if (pdfJob) return;
      setPdfJob({
        mode: 'download',
        request: req,
        nonce: Date.now(),
      });
    },
    [pdfJob]
  );

  useEffect(() => {
    if (!pdfJob) return;
    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      const node = downloadRef.current;
      if (!node || cancelled) {
        if (pdfJob.tab && !pdfJob.tab.closed) {
          pdfJob.tab.close();
        }
        setPdfJob(null);
        return;
      }

      if (pdfJob.mode === 'download') {
        void downloadElementAsPdf(node, `Medicine-Home-${pdfJob.request.refNo}.pdf`)
          .then(() => {
            if (!cancelled) {
              notify('success', `Downloaded PDF: ${pdfJob.request.refNo}.pdf`);
            }
          })
          .catch(() => {
            if (!cancelled) {
              notify('info', 'Opening print dialog to save as PDF.');
              triggerFallbackPrint(pdfJob.request);
            }
          })
          .finally(() => {
            if (!cancelled) setPdfJob(null);
          });
      } else {
        void openElementPdfForPrint(
          node,
          `Medicine-Home-${pdfJob.request.refNo}`,
          pdfJob.tab
        )
          .then((opened) => {
            if (!cancelled && !opened) {
              notify('info', 'Opening print dialog directly (pop-up blocked).');
              triggerFallbackPrint(pdfJob.request);
            }
          })
          .catch(() => {
            if (pdfJob.tab && !pdfJob.tab.closed) {
              pdfJob.tab.close();
            }
            if (!cancelled) {
              notify('info', 'Opening print dialog directly.');
              triggerFallbackPrint(pdfJob.request);
            }
          })
          .finally(() => {
            if (!cancelled) setPdfJob(null);
          });
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [pdfJob, notify, triggerFallbackPrint]);

  return (
    <>
      {/* Dedicated A4 Print Container — fallback for direct browser printing */}
      <div ref={printRef} className="print-only" aria-hidden="true">
        {printJob && (
          <PrintableFormDocument
            request={printJob.request}
            forExport
            staffSignatureFallback={
              users.find((u) => u.id === printJob.request.staffId)?.signatureDataUrl
            }
            managerSignatureFallback={
              printJob.request.approvedById
                ? users.find((u) => u.id === printJob.request.approvedById)?.signatureDataUrl
                : undefined
            }
          />
        )}
      </div>

      {/* Offscreen A4 Container for PDF Download & New-Tab Print PDF */}
      {pdfJob && (
        <div
          aria-hidden="true"
          className="no-print fixed -left-[10000px] top-0 w-[820px] bg-white pointer-events-none overflow-visible"
        >
          <div ref={downloadRef} className="bg-white overflow-visible">
            <PrintableFormDocument
              request={pdfJob.request}
              forExport
              staffSignatureFallback={
                users.find((u) => u.id === pdfJob.request.staffId)?.signatureDataUrl
              }
              managerSignatureFallback={
                pdfJob.request.approvedById
                  ? users.find((u) => u.id === pdfJob.request.approvedById)?.signatureDataUrl
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {/* Main Screen Application */}
      <div className="no-print">
        {!currentUser ? (
          <LoginView users={users} onLogin={handleLogin} />
        ) : currentUser.role === 'admin' ? (
          <AdminPanel
            currentUser={currentUser}
            users={users}
            requests={requests}
            staffNotices={staffNotices}
            companies={companies}
            onLogout={handleLogout}
            onCreateUser={handleCreateUser}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onAddCompany={handleAddCompany}
            onDeleteCompany={handleDeleteCompany}
            onRestoreDefaultCompanies={handleRestoreDefaultCompanies}
            onResetSystem={handleResetSystem}
            onPreviewRequest={(request) => setPreview({ request, canReview: false })}
            onPrintRequest={handlePrintRequest}
            onDownloadRequest={handleDownloadRequest}
            onSaveStaffNotice={handleSaveStaffNotice}
            onClearStaffNotice={handleClearStaffNotice}
            onNotify={notify}
          />
        ) : currentUser.role === 'employee' ? (
          <EmployeePanel
            currentUser={currentUser}
            users={users}
            requests={requests}
            drafts={drafts}
            staffNotices={staffNotices}
            companies={companies}
            onLogout={handleLogout}
            onUpdateProfile={handleUpdateProfile}
            onSubmitRequest={handleSubmitRequest}
            onResubmitRequest={handleResubmitRequest}
            onDeleteRejectedRequest={handleDeleteRejectedRequest}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            onAddCompany={handleAddCompany}
            onPreviewRequest={(request) => setPreview({ request, canReview: false })}
            onPrintRequest={handlePrintRequest}
            onDownloadRequest={handleDownloadRequest}
            onNotify={notify}
          />
        ) : (
          <ManagerPanel
            currentUser={currentUser}
            users={users}
            requests={requests}
            staffNotices={staffNotices}
            onLogout={handleLogout}
            onUpdateProfile={handleUpdateProfile}
            onNotify={notify}
            onPreviewRequest={(request, canReview) => setPreview({ request, canReview })}
            onPrintRequest={handlePrintRequest}
            onDownloadRequest={handleDownloadRequest}
            onApproveRequest={handleApproveRequest}
            onRejectRequest={handleRejectRequest}
            onPermanentRejectRequest={handlePermanentRejectRequest}
            onDeleteRequest={handleDeleteApprovedRequest}
            onSaveStaffNotice={handleSaveStaffNotice}
            onClearStaffNotice={handleClearStaffNotice}
          />
        )}
      </div>

      {/* Form Preview Modal */}
      {preview && currentUser && (() => {
        const activeReq =
          requests.find((r) => r.id === preview.request.id) ||
          drafts.find((d) => d.id === preview.request.id) ||
          preview.request;
        const staffSig = users.find((u) => u.id === activeReq.staffId)?.signatureDataUrl;
        const managerSig = activeReq.approvedById
          ? users.find((u) => u.id === activeReq.approvedById)?.signatureDataUrl
          : undefined;
        return (
          <FormPreviewModal
            request={activeReq}
            currentUser={currentUser}
            staffSignatureFallback={staffSig}
            managerSignatureFallback={managerSig}
            canReview={preview.canReview}
            onClose={() => setPreview(null)}
            onPrint={handlePrintRequest}
            onDownload={handleDownloadRequest}
            onApprove={handleApproveRequest}
            onReject={handleRejectRequest}
            onPermanentReject={handlePermanentRejectRequest}
            onDelete={handleDeleteApprovedRequest}
          />
        );
      })()}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="no-print fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start gap-2.5 px-4 py-3 rounded-md border text-sm bg-white shadow-md ${
                toast.kind === 'success'
                  ? 'border-[#86EFAC] text-[#14532D]'
                  : toast.kind === 'error'
                    ? 'border-[#FCA5A5] text-[#7F1D1D]'
                    : 'border-[#DCE3E0] text-[#0F1D18]'
              }`}
            >
              {toast.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
              ) : toast.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
              ) : (
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0B6B53]" />
              )}
              <span className="flex-1 text-xs sm:text-sm font-medium">{toast.message}</span>
              <button
                type="button"
                onClick={() => handleDismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#788C84] hover:text-[#0F1D18] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
