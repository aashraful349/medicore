import {
  Activity,
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">MediCore</p>
            <p className="text-[11px] font-medium text-teal-300">{accentLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Role navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white',
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-800/80 px-3 py-2.5">
          <p className="truncate text-sm font-medium text-white">
            {user ? `${user.firstName} ${user.lastName}` : 'Authenticated User'}
          </p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => setLogoutDialogMode('single')}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Badge tone="teal">{ROLE_LABELS[role]}</Badge>
          </div>

          <div className="flex items-center gap-3">
            {user && user.branches.length > 0 && (
              <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:flex">
                <Building2 className="h-4 w-4 text-teal-700" />
                <select
                  aria-label="Active Branch"
                  value={selectedBranchId ?? ''}
                  onChange={(e) => setSelectedBranchId(e.target.value || null)}
                  className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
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
              className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-teal-700"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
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
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">
                  {initials}
                </span>
                <span className="hidden max-w-32 truncate sm:inline">
                  {user ? `${user.firstName} ${user.lastName}` : 'Account'}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user ? `${user.firstName} ${user.lastName}` : ''}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>

                  <Link
                    to={profilePath}
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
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
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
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
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Logout Confirmation Dialog */}
      <Dialog
        open={logoutDialogMode !== null}
        onClose={() => setLogoutDialogMode(null)}
        title={logoutDialogMode === 'all' ? 'Sign out of all devices?' : 'Sign out of MediCore?'}
        description={
          logoutDialogMode === 'all'
            ? 'This will revoke all active refresh sessions across every device and browser.'
            : 'Your current session will be ended and your refresh token will be revoked.'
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
            <Button
              variant="danger"
              onClick={handleConfirmLogout}
              isLoading={isLoggingOut}
            >
              {logoutDialogMode === 'all' ? 'Sign out everywhere' : 'Confirm sign out'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Signed in as <span className="font-medium text-slate-900">{user?.email}</span>.
        </p>
      </Dialog>
    </div>
  );
}
