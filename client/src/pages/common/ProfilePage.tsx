import { useQuery } from '@tanstack/react-query';
import { Building2, Mail, Phone, ShieldCheck } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { getApiErrorMessage } from '@/services/api-client';
import { authService } from '@/services/auth.service';
import { ROLE_LABELS } from '@/types/auth.types';

export function ProfilePage() {
  const profileQuery = useQuery({
    queryKey: ['auth-me'],
    queryFn: () => authService.me(),
  });

  if (profileQuery.isLoading) {
    return <LoadingState message="Loading your profile from MediCore..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Could not load profile"
        message={getApiErrorMessage(profileQuery.error)}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const user = profileQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Verified account identity, role, and branch permissions from the MediCore server.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Account Details" />
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Full Name</span>
              <span className="font-medium text-slate-900">
                {user.firstName} {user.lastName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Mail className="h-4 w-4" /> Email
              </span>
              <span className="font-medium text-slate-900">{user.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Phone className="h-4 w-4" /> Phone
              </span>
              <span className="font-medium text-slate-900">{user.phone ?? 'Not provided'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <ShieldCheck className="h-4 w-4" /> Role
              </span>
              <Badge tone="teal">{ROLE_LABELS[user.role]}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Assigned Branches"
            description="Branches your account is authorized to access."
          />
          <CardContent>
            {user.branches.length === 0 ? (
              <p className="text-sm text-slate-500">
                No branch-specific assignments (centralized patient or global access).
              </p>
            ) : (
              <ul className="space-y-2.5">
                {user.branches.map((branch) => (
                  <li
                    key={branch.branchId}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-teal-700" />
                      <span className="font-medium text-slate-900">
                        {branch.branchCode} — {branch.branchName}
                      </span>
                    </div>
                    {branch.isPrimary && <Badge tone="emerald">Primary</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
