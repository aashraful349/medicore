import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2, Radio, Send } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { TriggerRemindersModal } from '@/components/notifications/TriggerRemindersModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { useNotificationSocket } from '@/hooks/useNotificationSocket';
import { getApiErrorMessage } from '@/services/api-client';
import { notificationsService } from '@/services/notifications.service';
import {
  NOTIFICATION_TYPE_LABELS,
  type NotificationType,
} from '@/types/notification.types';

export function NotificationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canTriggerReminders = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';

  const { connected } = useNotificationSocket(Boolean(user));

  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [typeFilter, setTypeFilter] = useState<NotificationType | ''>('');
  const [page, setPage] = useState(1);
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', { readFilter, typeFilter, page }],
    queryFn: () =>
      notificationsService.list({
        ...(readFilter === 'all' ? {} : { isRead: readFilter === 'read' }),
        ...(typeFilter ? { type: typeFilter } : {}),
        page,
        limit: 10,
      }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onMutate: (id) => {
      setBusyId(id);
      setActionError(null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
    onSettled: () => setBusyId(null),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onMutate: () => setActionError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      setBanner('All notifications marked as read.');
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const notifications = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const unreadCount = Number(meta?.unreadCount ?? 0);
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
            {unreadCount > 0 && <Badge tone="teal">{unreadCount} unread</Badge>}
            <Badge tone={connected ? 'emerald' : 'neutral'}>
              <Radio className="mr-1 h-3 w-3" />
              {connected ? 'Live' : 'Synced'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Stay updated on appointments, live queue turns, lab reports, and billing events.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            leftIcon={<CheckCheck className="h-4 w-4" />}
            disabled={unreadCount === 0}
            isLoading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            Mark all read
          </Button>
          {canTriggerReminders && (
            <Button
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => setIsRemindersOpen(true)}
            >
              Send reminders
            </Button>
          )}
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {actionError}
        </div>
      )}

      <Card>
        <CardHeader title="Filter Notifications" />
        <CardContent className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by read status"
            value={readFilter}
            onChange={(e) => {
              setReadFilter(e.target.value as 'all' | 'unread' | 'read');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">All notifications</option>
            <option value="unread">Unread only</option>
            <option value="read">Read only</option>
          </select>

          <select
            aria-label="Filter by notification type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as NotificationType | '');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All types</option>
            {Object.entries(NOTIFICATION_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {notificationsQuery.isLoading ? (
        <LoadingState message="Loading notifications..." />
      ) : notificationsQuery.isError ? (
        <ErrorState
          title="Unable to load notifications"
          message={getApiErrorMessage(notificationsQuery.error)}
          onRetry={() => void notificationsQuery.refetch()}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          description="You are all caught up. No notifications match the current filters."
        />
      ) : (
        <Card>
          <CardHeader title={`Inbox (${meta?.total ?? notifications.length})`} />
          <CardContent className="space-y-3">
            {notifications.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${
                  item.isRead
                    ? 'border-slate-200 bg-white'
                    : 'border-teal-200 bg-teal-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <Badge tone={item.isRead ? 'neutral' : 'teal'}>
                      {NOTIFICATION_TYPE_LABELS[item.type]}
                    </Badge>
                    {!item.isRead && <Badge tone="sky">Unread</Badge>}
                  </div>
                  <p className="text-sm text-slate-600">{item.message}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>

                {!item.isRead && (
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={busyId === item.id}
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => markReadMutation.mutate(item.id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            ))}

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span>
                  Page {meta?.page ?? page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <TriggerRemindersModal
        open={isRemindersOpen}
        onClose={() => setIsRemindersOpen(false)}
        onSuccess={(result) =>
          setBanner(
            `Appointment reminders triggered${
              typeof result.sentCount === 'number' ? ` (${result.sentCount} sent)` : ''
            }.`,
          )
        }
      />
    </div>
  );
}
