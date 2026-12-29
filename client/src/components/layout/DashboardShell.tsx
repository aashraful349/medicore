import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { notificationsService } from '@/services/notifications.service';
import { ROLE_LABELS, type RoleName } from '@/types/auth.types';
import { cn } from '@/utils/cn';

const ROLE_NOTIFICATIONS_ROUTES: Record<RoleName, string> = {
  PATIENT: '/patient/notifications',
  RECEPTIONIST: '/receptionist/notifications',
  DOCTOR: '/doctor/notifications',
  LAB_TECHNICIAN: '/laboratory/notifications',
  LAB_REVIEWER: '/laboratory/reviewer-notifications',
  ADMIN: '/admin/notifications',
};

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
}

export interface DashboardShellProps {
  role: RoleName;
  accentLabel: string;
  navItems: NavItem[];
  profilePath: string;
}

export function DashboardShell({ role, accentLabel, navItems, profilePath }: DashboardShellProps) {
  const { user, logout, logoutAll, selectedBranchId, setSelectedBranchId } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutDialogMode, setLogoutDialogMode] = useState<'single' | 'all' | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => notificationsService.list({ isRead: false, limit: 1 }),
    enabled: Boolean(user),
    retry: false,
  });
  const unreadCount = Number(unreadQuery.data?.meta?.unreadCount ?? 0);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      if (logoutDialogMode === 'all') {
        await logoutAll();
      } else {
        await logout();
      }
      setLogoutDialogMode(null);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : 'MC';

  const sidebarContent = (collapsed = false) => (
    <div className="flex h-full flex-col bg-[#0c1f26] text-slate-100">
      {/* Brand header */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-white/10',
          collapsed ? 'justify-center px-2' : 'justify-between px-5',
        )}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
            <Activity className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold tracking-tight text-white">
                MediCore
              </p>
              <p className="truncate text-[11px] font-medium text-teal-300/90">{accentLabel}</p>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation section */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        {!collapsed && (
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400/80">
            Workspace
          </p>
        )}
        <nav className="space-y-1" aria-label="Role navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center rounded-xl text-[13px] font-medium transition-all duration-150',
                  collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5',
                  isActive
                    ? 'bg-teal-600/90 text-white shadow-[0_2px_10px_rgba(13,148,136,0.3)]'
                    : 'text-slate-300/90 hover:bg-white/[0.07] hover:text-white',
                )
              }
            >
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Sidebar footer */}
      <div className="border-t border-white/10 p-3">
        {!collapsed && (
          <div className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-white/[0.05] px-3 py-2.5 ring-1 ring-white/[0.06]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-xs font-bold text-teal-200">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-white">
                {user ? `${user.firstName} ${user.lastName}` : 'Authenticated User'}
              </p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setLogoutDialogMode('single')}
          title={collapsed ? 'Sign out' : undefined}
          className={cn(
            'flex w-full items-center rounded-xl text-[13px] font-medium text-slate-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200',
            collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2',
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7f9]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 ease-out lg:block',
          sidebarCollapsed ? 'w-[74px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{sidebarContent(false)}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="hidden rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <Badge tone="teal" dot>
              {ROLE_LABELS[role]}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user && user.branches.length > 0 && (
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 transition-colors hover:border-slate-300 sm:flex">
                <Building2 className="h-3.5 w-3.5 text-teal-700" />
                <select
                  aria-label="Active Branch"
                  value={selectedBranchId ?? ''}
                  onChange={(e) => setSelectedBranchId(e.target.value || null)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  {user.branches.map((branch) => (
                    <option key={branch.branchId} value={branch.branchId}>
                      {branch.branchCode} — {branch.branchName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link
              to={ROLE_NOTIFICATIONS_ROUTES[role]}
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-teal-700"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* User Profile Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-label="User profile menu"
                className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white py-1 pr-2.5 pl-1.5 text-sm font-medium text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-[11px] font-bold text-white">
                  {initials}
                </span>
                <span className="hidden max-w-32 truncate text-[13px] font-semibold text-slate-800 sm:inline">
                  {user ? `${user.firstName} ${user.lastName}` : 'Account'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="animate-modal-in absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-xl">
                  <div className="border-b border-slate-100 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user ? `${user.firstName} ${user.lastName}` : ''}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>

                  <Link
                    to={profilePath}
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <UserIcon className="h-4 w-4 text-slate-500" />
                    My Profile
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutDialogMode('all');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Shield className="h-4 w-4 text-slate-500" />
                    Sign out all devices
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutDialogMode('single');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Logout Confirmation Dialog */}
      <Dialog
        open={logoutDialogMode !== null}
        onClose={() => !isLoggingOut && setLogoutDialogMode(null)}
        title={logoutDialogMode === 'all' ? 'Sign out of all devices?' : 'Sign out of MediCore?'}
        description={
          logoutDialogMode === 'all'
            ? 'This will revoke every active refresh session associated with your account.'
            : 'Your current session will be closed and you will be redirected to the login screen.'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setLogoutDialogMode(null)}
              disabled={isLoggingOut}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmLogout} isLoading={isLoggingOut}>
              {logoutDialogMode === 'all' ? 'Revoke all sessions' : 'Confirm sign out'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Any unsaved form entries in your current view will be discarded.
        </p>
      </Dialog>
    </div>
  );
}
