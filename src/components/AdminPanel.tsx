import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Pencil,
  Trash2,
  Upload,
  X,
  FileText,
  Printer,
  Download,
  Eye,
  Power,
  Building2,
  Plus,
  RotateCcw,
  User as UserIcon,
  Megaphone,
} from 'lucide-react';
import { MedicineRequest, StaffDashboardNotice, User, UserRole } from '../types';
import {
  DEFAULT_COMPANIES,
  formatDisplayDate,
  formatTimestamp,
  generateId,
  getFormTypeTitle,
  isDefaultCompany,
  readImageAsDataUrl,
  readProfilePhotoAsDataUrl,
} from '../utils/storage';
import { AppShell, NavItem } from './AppShell';
import { StaffNoticeManager } from './StaffNoticeManager';

interface AdminPanelProps {
  currentUser: User;
  users: User[];
  requests: MedicineRequest[];
  staffNotices: StaffDashboardNotice[];
  companies: string[];
  onLogout: () => void;
  onCreateUser: (user: User) => void;
  onUpdateUser: (user: User) => void;
  onDeleteUser: (userId: string) => void;
  onAddCompany: (companyName: string) => boolean;
  onDeleteCompany: (companyName: string) => void;
  onRestoreDefaultCompanies: () => void;
  onResetSystem: () => void;
  onPreviewRequest: (req: MedicineRequest) => void;
  onPrintRequest: (req: MedicineRequest) => void;
  onDownloadRequest: (req: MedicineRequest) => void;
  onSaveStaffNotice: (staff: User, message: string) => Promise<{ ok: boolean; error?: string }>;
  onClearStaffNotice: (staffId: string) => Promise<{ ok: boolean; error?: string }>;
  onNotify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

interface UserFormState {
  role: 'employee' | 'manager';
  fullName: string;
  mobile: string;
  password: string;
  signatureDataUrl: string;
  photoDataUrl: string;
  isActive: boolean;
}

const EMPTY_FORM: UserFormState = {
  role: 'employee',
  fullName: '',
  mobile: '',
  password: '',
  signatureDataUrl: '',
  photoDataUrl: '',
  isActive: true,
};

export function AdminPanel({
  currentUser,
  users,
  requests,
  staffNotices,
  companies,
  onLogout,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onAddCompany,
  onDeleteCompany,
  onRestoreDefaultCompanies,
  onResetSystem,
  onPreviewRequest,
  onPrintRequest,
  onDownloadRequest,
  onSaveStaffNotice,
  onClearStaffNotice,
  onNotify,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'companies' | 'notices' | 'requests'>('users');
  const [noticeTargetStaffId, setNoticeTargetStaffId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'employee' | 'manager'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [newCompanyName, setNewCompanyName] = useState('');
  const [companyError, setCompanyError] = useState('');
  const [companySearch, setCompanySearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState<'all' | 'default' | 'custom'>('all');
  const [confirmDeleteCompany, setConfirmDeleteCompany] = useState<string | null>(null);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [reqSearch, setReqSearch] = useState('');
  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'approved'>('all');

  const manageableUsers = useMemo(
    () => users.filter((u) => u.role !== 'admin'),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return manageableUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.mobile.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [manageableUsers, roleFilter, search]);

  const filteredRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    return requests.filter((r) => {
      if (reqFilter !== 'all' && r.status !== reqFilter) return false;
      if (!q) return true;
      return (
        r.refNo.toLowerCase().includes(q) ||
        r.staffName.toLowerCase().includes(q) ||
        ((r.type === 'expired' || r.type === 'expired_list') &&
          r.companyName.toLowerCase().includes(q))
      );
    });
  }, [requests, reqFilter, reqSearch]);

  const stats = useMemo(() => {
    const activeEmployees = manageableUsers.filter((u) => u.role === 'employee' && u.isActive).length;
    const activeManagers = manageableUsers.filter((u) => u.role === 'manager' && u.isActive).length;
    const inactiveCount = manageableUsers.filter((u) => !u.isActive).length;
    return {
      total: manageableUsers.length,
      activeEmployees,
      activeManagers,
      inactiveCount,
    };
  }, [manageableUsers]);

  const companyStats = useMemo(() => {
    const defaultCount = companies.filter((c) => isDefaultCompany(c)).length;
    const customCount = companies.length - defaultCount;
    const missingDefaults = DEFAULT_COMPANIES.filter(
      (dc) => !companies.some((c) => c.toLowerCase() === dc.toLowerCase())
    ).length;
    return {
      total: companies.length,
      defaultCount,
      customCount,
      missingDefaults,
    };
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return companies.filter((c) => {
      const isDef = isDefaultCompany(c);
      if (companyFilter === 'default' && !isDef) return false;
      if (companyFilter === 'custom' && isDef) return false;
      if (!q) return true;
      return c.toLowerCase().includes(q);
    });
  }, [companies, companyFilter, companySearch]);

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
      id: 'users',
      label: 'User Accounts',
      icon: <Users className="w-4 h-4" />,
      count: manageableUsers.length,
    },
    {
      id: 'companies',
      label: 'Companies',
      icon: <Building2 className="w-4 h-4" />,
      count: companies.length,
    },
    {
      id: 'notices',
      label: 'Staff Notices',
      icon: <Megaphone className="w-4 h-4" />,
      count: activeNoticeCount > 0 ? activeNoticeCount : undefined,
    },
    {
      id: 'requests',
      label: 'All Forms Archive',
      icon: <FileText className="w-4 h-4" />,
      count: requests.length,
    },
  ];

  function handleAddCompanySubmit(e: FormEvent) {
    e.preventDefault();
    setCompanyError('');
    const trimmed = newCompanyName.trim();
    if (!trimmed) {
      setCompanyError('Please enter a company name.');
      return;
    }
    const added = onAddCompany(trimmed);
    if (!added) {
      setCompanyError(`"${trimmed}" is already in the company list.`);
      return;
    }
    setNewCompanyName('');
    onNotify('success', `Added company "${trimmed}".`);
  }

  function openCreateModal() {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(user: User) {
    setEditingUser(user);
    setForm({
      role: user.role === 'manager' ? 'manager' : 'employee',
      fullName: user.fullName,
      mobile: user.mobile,
      password: user.password,
      signatureDataUrl: user.signatureDataUrl || '',
      photoDataUrl: user.photoDataUrl || '',
      isActive: user.isActive,
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSignatureUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setForm((prev) => ({ ...prev, signatureDataUrl: dataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to upload image.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const dataUrl = await readProfilePhotoAsDataUrl(file);
      setForm((prev) => ({ ...prev, photoDataUrl: dataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    }
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  function handleSaveUser(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const fullName = form.fullName.trim();
    const mobile = form.mobile.trim();
    const password = form.password.trim();

    if (!fullName) {
      setFormError('Full Name is required.');
      return;
    }
    if (!mobile) {
      setFormError('Mobile Number is required.');
      return;
    }
    if (!password) {
      setFormError('Password is required.');
      return;
    }

    const duplicate = users.find(
      (u) => u.mobile.trim().toLowerCase() === mobile.toLowerCase() && u.id !== editingUser?.id
    );
    if (duplicate) {
      setFormError('An account with this Mobile Number already exists.');
      return;
    }

    if (!editingUser && !form.signatureDataUrl) {
      setFormError('Please upload a PNG or JPG signature image for this account.');
      return;
    }

    if (editingUser) {
      const updated: User = {
        ...editingUser,
        role: form.role,
        fullName,
        mobile,
        password,
        signatureDataUrl: form.signatureDataUrl || undefined,
        photoDataUrl: form.photoDataUrl || undefined,
        isActive: form.isActive,
      };
      onUpdateUser(updated);
      onNotify('success', `Updated account for ${fullName}.`);
    } else {
      const created: User = {
        id: generateId(form.role === 'manager' ? 'usr-mgr' : 'usr-emp'),
        role: form.role,
        fullName,
        mobile,
        password,
        signatureDataUrl: form.signatureDataUrl || undefined,
        photoDataUrl: form.photoDataUrl || undefined,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      onCreateUser(created);
      onNotify('success', `Created ${form.role} account for ${fullName}.`);
    }

    setModalOpen(false);
    setEditingUser(null);
    setForm(EMPTY_FORM);
  }

  function toggleActive(user: User) {
    onUpdateUser({ ...user, isActive: !user.isActive });
    onNotify(
      'info',
      `${user.fullName} marked as ${!user.isActive ? 'Active' : 'Inactive'}.`
    );
  }

  function renderRoleText(role: UserRole) {
    return role === 'manager' ? 'Manager' : role === 'employee' ? 'Employee' : 'Admin';
  }

  return (
    <AppShell
      currentUser={currentUser}
      onLogout={onLogout}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as 'users' | 'companies' | 'notices' | 'requests')}
      pageTitle={
        activeTab === 'users'
          ? 'Admin Panel — User Accounts'
          : activeTab === 'companies'
            ? 'Companies Directory'
            : activeTab === 'notices'
              ? 'Staff Dashboard Notices'
              : 'All Forms Archive'
      }
      headerAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset System
          </button>
          {activeTab === 'users' && (
            <button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-[#0B6B53] hover:bg-[#085441] text-white text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create User
            </button>
          )}
        </div>
      }
    >
      {activeTab === 'users' ? (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Total Accounts</p>
              <p className="text-2xl font-bold text-[#0F1D18] mt-1 tabular-nums">{stats.total}</p>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Active Employees</p>
              <p className="text-2xl font-bold text-[#0B6B53] mt-1 tabular-nums">
                {stats.activeEmployees}
              </p>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Active Managers</p>
              <p className="text-2xl font-bold text-[#0F1D18] mt-1 tabular-nums">
                {stats.activeManagers}
              </p>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Inactive Accounts</p>
              <p className="text-2xl font-bold text-[#556A62] mt-1 tabular-nums">
                {stats.inactiveCount}
              </p>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#788C84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or mobile number..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#DCE3E0] rounded-md focus:border-[#0B6B53] outline-none"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#E9EFEC] rounded-md self-start sm:self-auto">
              {(['all', 'employee', 'manager'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRoleFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    roleFilter === tab
                      ? 'bg-white text-[#0F1D18] shadow-xs'
                      : 'text-[#556A62] hover:text-[#0F1D18]'
                  }`}
                >
                  {tab === 'all' ? 'All Roles' : tab === 'employee' ? 'Employees' : 'Managers'}
                </button>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Full Name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Mobile Number</th>
                    <th className="px-4 py-3">Signature</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#556A62]">
                        <p>No matching user accounts found.</p>
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="mt-3 h-9 px-4 bg-[#0B6B53] hover:bg-[#085441] text-white text-xs font-semibold rounded-md cursor-pointer"
                        >
                          Create First Account
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#F2F8F6] border border-[#DCE3E0] overflow-hidden flex items-center justify-center shrink-0">
                              {user.photoDataUrl ? (
                                <img
                                  src={user.photoDataUrl}
                                  alt={user.fullName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <UserIcon className="w-3.5 h-3.5 text-[#788C84]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0F1D18] truncate">{user.fullName}</p>
                              <p className="text-xs text-[#788C84] tabular-nums">
                                Added {formatTimestamp(user.createdAt)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#2C3E37] font-medium">
                          {renderRoleText(user.role)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#2C3E37] tabular-nums">
                          {user.mobile}
                        </td>
                        <td className="px-4 py-3">
                          {user.signatureDataUrl ? (
                            <div className="h-9 w-24 border border-[#DCE3E0] bg-white rounded flex items-center justify-center p-1">
                              <img
                                src={user.signatureDataUrl}
                                alt={`${user.fullName} signature`}
                                referrerPolicy="no-referrer"
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                          ) : (
                            <span className="text-xs text-[#788C84]">Not uploaded</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              user.isActive ? 'text-[#15803D]' : 'text-[#788C84]'
                            }`}
                          >
                            {user.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {user.role === 'employee' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNoticeTargetStaffId(user.id);
                                  setActiveTab('notices');
                                }}
                                title="Set Staff Dashboard scroll notice"
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded transition-colors cursor-pointer"
                              >
                                <Megaphone className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Notice</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(user)}
                              title="Edit user"
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#2C3E37] border border-[#DCE3E0] hover:border-[#0B6B53] rounded transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleActive(user)}
                              title={user.isActive ? 'Deactivate user' : 'Activate user'}
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#2C3E37] border border-[#DCE3E0] hover:border-[#B45309] hover:text-[#B45309] rounded transition-colors cursor-pointer"
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">
                                {user.isActive ? 'Disable' : 'Enable'}
                              </span>
                            </button>
                            {confirmDeleteId === user.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteUser(user.id);
                                    setConfirmDeleteId(null);
                                    onNotify('info', `Deleted account ${user.fullName}.`);
                                  }}
                                  className="h-8 px-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(user.id)}
                                title="Delete user"
                                className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#B91C1C] border border-[#DCE3E0] hover:border-[#FCA5A5] rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
      ) : activeTab === 'companies' ? (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Total Companies</p>
              <p className="text-2xl font-bold text-[#0F1D18] mt-1 tabular-nums">
                {companyStats.total}
              </p>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Default Companies</p>
              <p className="text-2xl font-bold text-[#0B6B53] mt-1 tabular-nums">
                {companyStats.defaultCount}
              </p>
            </div>
            <div className="bg-white border border-[#DCE3E0] rounded-lg px-5 py-4">
              <p className="text-xs font-medium text-[#556A62]">Custom Companies</p>
              <p className="text-2xl font-bold text-[#0F1D18] mt-1 tabular-nums">
                {companyStats.customCount}
              </p>
            </div>
          </div>

          {/* Add Company Form */}
          <form
            onSubmit={handleAddCompanySubmit}
            className="bg-white border border-[#DCE3E0] rounded-lg p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <label
                  htmlFor="admin-new-company"
                  className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
                >
                  Add New Company
                </label>
                <input
                  id="admin-new-company"
                  type="text"
                  value={newCompanyName}
                  onChange={(e) => {
                    setNewCompanyName(e.target.value);
                    if (companyError) setCompanyError('');
                  }}
                  placeholder="e.g. Beacon Pharmaceuticals PLC"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 px-4 inline-flex items-center justify-center gap-1.5 bg-[#0B6B53] hover:bg-[#085441] text-white text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Company
              </button>
              {companyStats.missingDefaults > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaultCompanies();
                    onNotify('info', 'Restored all default companies.');
                  }}
                  className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Defaults ({companyStats.missingDefaults})
                </button>
              )}
            </div>
            {companyError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {companyError}
              </p>
            )}
          </form>

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#788C84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={companySearch}
                onChange={(e) => setCompanySearch(e.target.value)}
                placeholder="Search company name..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#DCE3E0] rounded-md focus:border-[#0B6B53] outline-none"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#E9EFEC] rounded-md self-start sm:self-auto">
              {(['all', 'default', 'custom'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCompanyFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    companyFilter === tab
                      ? 'bg-white text-[#0F1D18] shadow-xs'
                      : 'text-[#556A62] hover:text-[#0F1D18]'
                  }`}
                >
                  {tab === 'all'
                    ? `All (${companyStats.total})`
                    : tab === 'default'
                      ? `Default (${companyStats.defaultCount})`
                      : `Custom (${companyStats.customCount})`}
                </button>
              ))}
            </div>
          </div>

          {/* Companies Table */}
          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3 w-14 text-center">SL</th>
                    <th className="px-4 py-3">Company Name</th>
                    <th className="px-4 py-3 w-36">Source</th>
                    <th className="px-4 py-3 text-right w-40">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredCompanies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-12 text-center text-sm text-[#556A62]">
                        No companies match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredCompanies.map((name, idx) => {
                      const isDef = isDefaultCompany(name);
                      return (
                        <tr key={name} className="hover:bg-[#F9FBFA] transition-colors">
                          <td className="px-4 py-3 text-center font-mono text-xs text-[#556A62] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#0F1D18]">{name}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs font-semibold ${
                                isDef ? 'text-[#0B6B53]' : 'text-[#556A62]'
                              }`}
                            >
                              {isDef ? 'Default' : 'Custom'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {confirmDeleteCompany === name ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteCompany(name);
                                    setConfirmDeleteCompany(null);
                                    onNotify('info', `Removed "${name}".`);
                                  }}
                                  className="h-8 px-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded cursor-pointer"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCompany(null)}
                                  className="h-8 px-2 text-xs text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCompany(name)}
                                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#556A62] hover:text-[#B91C1C] border border-[#DCE3E0] hover:border-[#FCA5A5] rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === 'notices' ? (
        <StaffNoticeManager
          staffUsers={staffUsers}
          staffNotices={staffNotices}
          initialStaffId={noticeTargetStaffId}
          onSaveNotice={onSaveStaffNotice}
          onClearNotice={onClearStaffNotice}
          onNotify={onNotify}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#788C84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={reqSearch}
                onChange={(e) => setReqSearch(e.target.value)}
                placeholder="Search by ref, staff, or company..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#DCE3E0] rounded-md focus:border-[#0B6B53] outline-none"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#E9EFEC] rounded-md self-start sm:self-auto">
              {(['all', 'pending', 'approved'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setReqFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    reqFilter === status
                      ? 'bg-white text-[#0F1D18] shadow-xs'
                      : 'text-[#556A62] hover:text-[#0F1D18]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#DCE3E0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE3E0] bg-[#F9FBFA] text-xs font-semibold text-[#556A62]">
                    <th className="px-4 py-3">Ref No</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#556A62]">
                        No forms match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-[#0F1D18] tabular-nums">
                          {req.refNo}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#0F1D18]">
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
                        <td className="px-4 py-3 text-right tabular-nums text-[#2C3E37]">
                          {req.items.length}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPreviewRequest(req)}
                              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadRequest(req)}
                              className="h-8 w-8 inline-flex items-center justify-center text-[#0B3B2E] bg-[#E5F3EE] hover:bg-[#D4ECE3] rounded cursor-pointer"
                              title="Download PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onPrintRequest(req)}
                              className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] border border-[#DCE3E0] hover:border-[#0B6B53] rounded cursor-pointer"
                              title="Print"
                            >
                              <Printer className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* System Reset Confirmation Modal */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D18]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reset System Confirmation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-white border border-[#DCE3E0] rounded-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F1D18]">Reset System Data</h2>
            <p className="text-sm text-[#3B4E47] leading-relaxed">
              This will clear all submitted Requisitions and Expired Medicine Lists, restore the
              default company list ({DEFAULT_COMPANIES.length} companies), and reset user accounts
              back to default demo accounts. Your Admin login (`Admin` / `Admin`) will remain active.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E9EFEC]">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="h-9 px-4 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] rounded-md hover:bg-[#F6F8F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSystem();
                  setResetConfirmOpen(false);
                }}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D18]/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingUser ? 'Edit Account' : 'Create User Account'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white border border-[#DCE3E0] rounded-lg overflow-hidden my-6">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE3E0]">
              <h2 className="text-base font-semibold text-[#0F1D18]">
                {editingUser ? 'Edit Account' : 'Create User Account'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="h-8 w-8 inline-flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#2C3E37] mb-1.5">Role</label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['employee', 'manager'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, role: r }))}
                      className={`h-10 text-sm font-medium rounded-md border transition-colors cursor-pointer ${
                        form.role === r
                          ? 'bg-[#E5F3EE] border-[#0B6B53] text-[#0B3B2E]'
                          : 'bg-white border-[#C5D1CC] text-[#3B4E47] hover:bg-[#F6F8F7]'
                      }`}
                    >
                      {r === 'employee' ? 'Employee (Staff)' : 'Manager'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-fullname"
                  className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="user-fullname"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="e.g. Md. Karim Hossain"
                  className="w-full h-10 px-3 text-sm border border-[#C5D1CC] rounded-md focus:border-[#0B6B53] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="user-mobile"
                    className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="user-mobile"
                    type="text"
                    value={form.mobile}
                    onChange={(e) => setForm((prev) => ({ ...prev, mobile: e.target.value }))}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 px-3 text-sm font-mono border border-[#C5D1CC] rounded-md focus:border-[#0B6B53] outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="user-password"
                    className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="user-password"
                    type="text"
                    value={form.password}
                    onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                    placeholder="Set login password"
                    className="w-full h-10 px-3 text-sm border border-[#C5D1CC] rounded-md focus:border-[#0B6B53] outline-none"
                  />
                </div>
              </div>

              {/* Profile Photo Upload (Max 100 KB) */}
              <div>
                <label className="block text-xs font-semibold text-[#2C3E37] mb-1.5">
                  User Profile Photo (Optional · Max 100 KB)
                </label>
                <div className="border border-dashed border-[#9AAEA6] rounded-md p-3.5 bg-[#F9FBFA] flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-white border border-[#DCE3E0] overflow-hidden flex items-center justify-center shrink-0">
                    {form.photoDataUrl ? (
                      <img
                        src={form.photoDataUrl}
                        alt="Profile preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="w-6 h-6 text-[#9AAEA6]" />
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left space-y-1.5">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      id="user-photo-file-input"
                    />
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <label
                        htmlFor="user-photo-file-input"
                        className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1D18] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {form.photoDataUrl ? 'Replace Photo' : 'Upload Photo'}
                      </label>
                      {form.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, photoDataUrl: '' }))}
                          className="h-8 px-2 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#556A62]">
                      PNG, JPG, or WebP format, max 100 KB.
                    </p>
                  </div>
                </div>
              </div>

              {/* Signature Upload */}
              <div>
                <label className="block text-xs font-semibold text-[#2C3E37] mb-1.5">
                  Signature Upload (PNG / JPG)
                </label>
                <div className="border border-dashed border-[#9AAEA6] rounded-md p-4 bg-[#F9FBFA] flex flex-col sm:flex-row items-center gap-4">
                  <div className="h-20 w-44 bg-white border border-[#DCE3E0] rounded flex items-center justify-center p-2 shrink-0">
                    {form.signatureDataUrl ? (
                      <img
                        src={form.signatureDataUrl}
                        alt="Signature preview"
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[#788C84]">No signature preview</span>
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg"
                      onChange={handleSignatureUpload}
                      className="hidden"
                      id="signature-file-input"
                    />
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <label
                        htmlFor="signature-file-input"
                        className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1D18] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {form.signatureDataUrl ? 'Replace Image' : 'Upload Signature'}
                      </label>
                      {form.signatureDataUrl && (
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, signatureDataUrl: '' }))}
                          className="h-9 px-2.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#556A62]">
                      PNG or JPG format, max 1 MB. Stored locally and stamped onto approved forms.
                    </p>
                  </div>
                </div>
              </div>

              {editingUser && (
                <label className="flex items-center gap-2.5 text-sm text-[#2C3E37] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                    className="w-4 h-4 accent-[#0B6B53]"
                  />
                  <span>Account is active (can log in)</span>
                </label>
              )}

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2"
                >
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E9EFEC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 text-xs font-medium text-[#2C3E37] bg-white border border-[#C5D1CC] rounded-md hover:bg-[#F6F8F7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] rounded-md transition-colors cursor-pointer"
                >
                  {editingUser ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
