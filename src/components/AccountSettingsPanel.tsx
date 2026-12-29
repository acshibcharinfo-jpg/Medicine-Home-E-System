import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Save, Trash2, Upload, User as UserIcon } from 'lucide-react';
import { User } from '../types';
import { readProfilePhotoAsDataUrl } from '../utils/storage';

interface AccountSettingsPanelProps {
  currentUser: User;
  users: User[];
  onUpdateProfile: (updated: User) => Promise<{ ok: boolean; error?: string }>;
  onNotify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

export function AccountSettingsPanel({
  currentUser,
  users,
  onUpdateProfile,
  onNotify,
}: AccountSettingsPanelProps) {
  const [mobile, setMobile] = useState(currentUser.mobile);
  const [password, setPassword] = useState(currentUser.password);
  const [photoDataUrl, setPhotoDataUrl] = useState(currentUser.photoDataUrl || '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMobile(currentUser.mobile);
    setPassword(currentUser.password);
    setPhotoDataUrl(currentUser.photoDataUrl || '');
  }, [currentUser.id, currentUser.mobile, currentUser.password, currentUser.photoDataUrl]);

  const roleLabel =
    currentUser.role === 'manager'
      ? 'Manager'
      : currentUser.role === 'admin'
        ? 'Admin'
        : 'Employee (Staff)';

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readProfilePhotoAsDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError('');

    const cleanMobile = mobile.trim();
    const cleanPassword = password.trim();

    if (!cleanMobile) {
      setError('Mobile Number is required.');
      return;
    }
    if (!cleanPassword) {
      setError('Password cannot be empty.');
      return;
    }

    const duplicate = users.find(
      (u) => u.id !== currentUser.id && u.mobile.trim().toLowerCase() === cleanMobile.toLowerCase()
    );
    if (duplicate) {
      setError('This Mobile Number is already registered to another account.');
      return;
    }

    const updated: User = {
      ...currentUser,
      mobile: cleanMobile,
      password: cleanPassword,
      photoDataUrl: photoDataUrl || undefined,
    };

    setSaving(true);
    try {
      const result = await onUpdateProfile(updated);
      if (!result.ok) {
        setError(result.error || 'Failed to update account settings.');
        return;
      }
      onNotify('success', 'Account settings updated successfully.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#DCE3E0] rounded-lg p-6 sm:p-8 max-w-2xl space-y-6"
    >
      <div className="border-b border-[#E9EFEC] pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F1D18]">Account &amp; Profile Settings</h2>
          <p className="text-xs text-[#556A62] mt-0.5">
            Update your login mobile number, password, and profile photo.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#0B3B2E] bg-[#E5F3EE] px-2.5 py-1 rounded">
          {roleLabel}
        </span>
      </div>

      {/* Account Holder */}
      <div>
        <label className="block text-xs font-semibold text-[#2C3E37] mb-1.5">Full Name</label>
        <input
          type="text"
          value={currentUser.fullName}
          readOnly
          className="w-full h-10 px-3 text-sm font-semibold bg-[#F6F8F7] border border-[#DCE3E0] rounded-md text-[#0F1D18]"
        />
      </div>

      {/* Profile Photo Upload (Max 100 KB) */}
      <div>
        <label className="block text-xs font-semibold text-[#2C3E37] mb-1.5">
          Profile Photo (Max 100 KB)
        </label>
        <div className="border border-dashed border-[#9AAEA6] rounded-md p-4 bg-[#F9FBFA] flex flex-col sm:flex-row items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-white border border-[#DCE3E0] overflow-hidden flex items-center justify-center shrink-0">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt={`${currentUser.fullName} photo`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserIcon className="w-8 h-8 text-[#9AAEA6]" />
            )}
          </div>
          <div className="flex-1 text-center sm:text-left space-y-2">
            <input
              ref={fileInputRef}
              id="settings-photo-input"
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <label
                htmlFor="settings-photo-input"
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1D18] bg-white border border-[#C5D1CC] hover:border-[#0B6B53] rounded-md cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {photoDataUrl ? 'Change Photo' : 'Upload Photo'}
              </label>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#556A62]">
              PNG, JPG, or WebP format. Maximum file size: 100 KB.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Number & Password */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="settings-mobile"
            className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
          >
            Mobile Number (Login ID)
          </label>
          <input
            id="settings-mobile"
            type="text"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="settings-password"
            className="block text-xs font-semibold text-[#2C3E37] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="settings-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#C5D1CC] rounded-md text-[#0F1D18] focus:border-[#0B6B53] outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-[#556A62] hover:text-[#0F1D18] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
        >
          {error}
        </p>
      )}

      <div className="pt-4 border-t border-[#E9EFEC] flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#0B6B53] hover:bg-[#085441] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
