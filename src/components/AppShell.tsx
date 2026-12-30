import { ReactNode, useState } from 'react';
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { User } from '../types';
import { BRAND_INFO } from '../utils/storage';
import { BrandEmblem } from './BrandEmblem';

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
  count?: number;
}

interface AppShellProps {
  currentUser: User;
  onLogout: () => void;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  pageTitle: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  currentUser,
  onLogout,
  navItems,
  activeTab,
  onSelectTab,
  pageTitle,
  headerAction,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const roleLabel =
    currentUser.role === 'admin'
      ? 'Admin'
      : currentUser.role === 'manager'
        ? 'Manager'
        : 'Staff';

  function handleNavClick(id: string) {
    onSelectTab(id);
    setMobileOpen(false);
  }

  function renderUserAvatar(sizeClass = 'w-9 h-9') {
    return (
      <div
        className={`${sizeClass} rounded-full bg-[#F2F8F6] border border-[#DCE3E0] overflow-hidden flex items-center justify-center shrink-0`}
      >
        {currentUser.photoDataUrl ? (
          <img
            src={currentUser.photoDataUrl}
            alt={currentUser.fullName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <UserIcon className="w-4 h-4 text-[#556A62]" />
        )}
      </div>
    );
  }

  return (
    <div className="no-print min-h-screen flex bg-[#F6F8F7] text-[#0F1D18]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#DCE3E0] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#DCE3E0]">
          <BrandEmblem className="w-8 h-8 shrink-0" />
          <span className="text-base font-bold tracking-tight text-[#0B3B2E] whitespace-nowrap truncate">
            {BRAND_INFO.name}
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-[#E5F3EE] text-[#0B3B2E]'
                    : 'text-[#3B4E47] hover:bg-[#F2F8F6] hover:text-[#0F1D18]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums shrink-0 ${
                      active ? 'text-[#0B3B2E] font-semibold' : 'text-[#556A62]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCE3E0] space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {renderUserAvatar()}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F1D18] truncate">{currentUser.fullName}</p>
              <p className="text-xs text-[#556A62] tabular-nums truncate">
                {roleLabel} · {currentUser.mobile}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#2C3E37] bg-white border border-[#DCE3E0] hover:border-[#B91C1C] hover:text-[#B91C1C] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F1D18]/45 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-white border-r border-[#DCE3E0] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/1__1__61e499bf.png"
                  alt="Medicine Home Logo"
                  className="w-8 h-8 shrink-0 object-contain"
                />
                <span className="text-base font-bold text-[#0B3B2E]">{BRAND_INFO.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="h-9 w-9 flex items-center justify-center text-[#556A62] hover:text-[#0F1D18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-3 rounded-md text-sm font-medium transition-colors text-left ${
                      active
                        ? 'bg-[#E5F3EE] text-[#0B3B2E]'
                        : 'text-[#3B4E47] hover:bg-[#F2F8F6]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-xs font-mono tabular-nums shrink-0">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#DCE3E0] space-y-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderUserAvatar()}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F1D18] truncate">
                    {currentUser.fullName}
                  </p>
                  <p className="text-xs text-[#556A62] tabular-nums truncate">
                    {roleLabel} · {currentUser.mobile}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="w-full h-10 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#2C3E37] bg-white border border-[#DCE3E0] rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#DCE3E0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden h-10 w-10 -ml-1 flex items-center justify-center text-[#2C3E37] hover:bg-[#F2F8F6] rounded-md shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-[#0F1D18] truncate whitespace-nowrap">
              {pageTitle}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {headerAction}
            {currentUser.photoDataUrl && (
              <img
                src={currentUser.photoDataUrl}
                alt={currentUser.fullName}
                referrerPolicy="no-referrer"
                className="lg:hidden w-8 h-8 rounded-full object-cover border border-[#DCE3E0] shrink-0"
              />
            )}
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#2C3E37] border border-[#DCE3E0] rounded-md whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
