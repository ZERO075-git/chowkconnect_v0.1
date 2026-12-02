import { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Search, Users } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { adminApi, extractApiErrorMessage } from '../../services/api';

export const AdminUsersPage = () => {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listUsers({
        ...(search ? { search } : {}),
        ...(role ? { role } : {}),
      });
      setUsers(res.data.users || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, role, toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleBlock = async (u) => {
    try {
      await adminApi.blockUser(u._id, {
        isBlocked: !u.isBlocked,
        blockedReason: !u.isBlocked ? 'Blocked by admin review' : '',
      });
      toast.success(u.isBlocked ? 'User unblocked' : 'User blocked');
      loadUsers();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6 text-brand-700" />
          <h1 className="text-2xl font-extrabold">User Management</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search phone or name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent px-2.5 py-2 text-sm focus:outline-none"
            />
          </div>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Roles</option>
            <option value="worker">Workers</option>
            <option value="hirer">Hirers</option>
            <option value="admin">Admins</option>
          </select>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="card h-32 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : users.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">No users found.</div>
        ) : (
          users.map((u) => (
            <div key={u._id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  {u.name || 'Unnamed'} ({u.role})
                </h2>
                <p className="text-xs text-slate-500">
                  {u.phone} • Joined {new Date(u.createdAt).toLocaleDateString()}
                </p>
              </div>
              {u.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => toggleBlock(u)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    u.isBlocked
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  {u.isBlocked ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Unblock
                    </>
                  ) : (
                    <>
                      <Ban className="h-4 w-4" /> Block
                    </>
                  )}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
