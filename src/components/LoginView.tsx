import { FormEvent, useState } from 'react';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { UiLanguage, User } from '../types';
import { BRAND_INFO } from '../utils/storage';
import { BrandEmblem } from './BrandEmblem';

interface LoginViewProps {
  users: User[];
  language: UiLanguage;
  onToggleLanguage: () => void;
  onLogin: (user: User) => void;
}

export function LoginView({ users, language, onToggleLanguage, onLogin }: LoginViewProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const isMixed = language === 'mixed';

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const normalizedId = identifier.trim().toLowerCase();
    if (!normalizedId || !password) {
      setError(
        isMixed
          ? 'Please enter your Mobile Number / Admin ID and Password.'
          : 'Please enter your Mobile Number / Admin ID and Password.'
      );
      return;
    }

    const matched = users.find(
      (u) => u.mobile.trim().toLowerCase() === normalizedId && u.password === password
    );

    if (!matched) {
      setError('Invalid Mobile Number / Admin ID or password. Please try again.');
      return;
    }

    if (!matched.isActive) {
      setError('This account has been deactivated by the Admin.');
      return;
    }

    onLogin(matched);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <div className="flex items-center justify-end px-6 pt-5">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="text-xs font-medium px-3 py-1.5 rounded-md border border-[#DCE3E0] bg-white text-[#2C3E37] hover:border-[#0B6B53] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isMixed ? 'বাংলা + EN' : 'English Only'}
        </button>
      </div>

      {/* Centered Login Column */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center gap-3 mb-6">
            <BrandEmblem className="w-11 h-11 shrink-0" />
            <span className="text-2xl font-bold tracking-tight text-[#0B3B2E]">
              {BRAND_INFO.name}
            </span>
          </div>

          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F1D18]">
              {isMixed ? 'Sign in (লগইন করুন)' : 'Sign in to your account'}
            </h2>
            <p className="text-sm text-[#556A62] mt-1.5">
              Use your registered Mobile Number or Admin ID with your password.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#DCE3E0] rounded-lg p-6 sm:p-7 space-y-5"
          >
            <div>
              <label
                htmlFor="login-id"
                className="block text-sm font-medium text-[#2C3E37] mb-1.5"
              >
                {isMixed ? 'Mobile Number / Admin ID (মোবাইল নম্বর)' : 'Mobile Number / Admin ID'}
              </label>
              <input
                id="login-id"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter Your ID"
                className="w-full h-11 px-3.5 text-sm border border-[#C5D1CC] rounded-md bg-white text-[#0F1D18] placeholder:text-[#788C84] focus:border-[#0B6B53] outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#2C3E37] mb-1.5"
              >
                {isMixed ? 'Password (পাসওয়ার্ড)' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-11 pl-3.5 pr-11 text-sm border border-[#C5D1CC] rounded-md bg-white text-[#0F1D18] placeholder:text-[#788C84] focus:border-[#0B6B53] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-[#556A62] hover:text-[#0F1D18]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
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

            <button
              type="submit"
              className="w-full h-11 flex items-center justify-center gap-2 bg-[#0B6B53] hover:bg-[#085441] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
            >
              <span>{isMixed ? 'Sign In (প্রবেশ করুন)' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
