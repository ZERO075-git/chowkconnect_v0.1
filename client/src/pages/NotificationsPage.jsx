import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2 } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { extractApiErrorMessage, notificationsApi } from '../services/api';

export const NotificationsPage = () => {
  const toast = useToast();
  const { setUnreadCount, lastEvent } = useSocket();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await notificationsApi.list({ page: 1, limit: 30 });
      setItems(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount, toast]);

  useEffect(() => {
    load();
  }, [load, lastEvent]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Bell className="h-6 w-6 text-brand-700" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Notifications
          </h1>
        </div>
        <button type="button" onClick={handleMarkAll} className="btn-secondary text-sm">
          <CheckCheck className="h-4 w-4" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="card h-28 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : items.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No notifications yet. Live job alerts and booking updates appear here.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n._id}
              className={`card flex items-start justify-between gap-4 ${
                !n.isRead ? 'border-brand-300 bg-brand-50/40 dark:border-brand-800 dark:bg-brand-950/20' : ''
              }`}
            >
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">{n.title}</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{n.body}</p>
                <p className="mt-2 text-xs text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n._id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50 dark:border-brand-800 dark:bg-slate-900 dark:text-brand-300"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
