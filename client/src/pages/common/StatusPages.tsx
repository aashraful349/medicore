import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { ROLE_DEFAULT_ROUTES } from '@/types/auth.types';

export function UnauthorizedPage() {
  const { user } = useAuth();
  const homePath = user ? ROLE_DEFAULT_ROUTES[user.role] : '/login';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-700">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Access Denied</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        Your current role does not have permission to view this page.
      </p>
      <Link to={homePath} className="mt-6">
        <Button>Return to your dashboard</Button>
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">404</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        The page you requested does not exist or has moved.
      </p>
      <Link to="/" className="mt-6">
        <Button variant="outline">Go home</Button>
      </Link>
    </div>
  );
}
