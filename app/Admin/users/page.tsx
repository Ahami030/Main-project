'use client';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import {
  AdminPage, PageHeader, HeaderButton, FilterTabs, SearchBar, TableCard, HeadRow, Th, Tr, Td,
  DocCell, StatusBadge, Dash, RowIconButton, LoadingCard, EmptyCard, type TabItem,
} from '@/components/admin/AdminUI';

type UserRole = 'user' | 'employee' | 'admin';

interface UserDoc {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  permissions: string[];
  createdAt: string;
}
// Permission labels for display
//
const PERMISSION_LABELS: Record<string, string> = {
  quotation: 'Manage RFQ',
  po:        'Manage PO',
  billing:   'Billing',
  payments:  'Payment',
};
const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);
const STARTER_PERMISSIONS = ['quotation', 'po'];

const ROLE_TONE: Record<UserRole, 'error' | 'warning' | 'neutral'> = {
  admin:    'error',
  employee: 'warning',
  user:     'neutral',
};

type RoleFilter = 'all' | UserRole;

const ROLE_LABELS: Record<UserRole, string> = {
  admin:    'Admin',
  employee: 'Employee',
  user:     'Customer',
};

export default function UsersPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  const [users, setUsers]           = useState<UserDoc[]>([]);
  const [loading, setLoading]       = useState(true);
  const [editUser, setEditUser]     = useState<UserDoc | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [search, setSearch]         = useState('');

  // create form state
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    role: 'employee' as UserRole,
    permissions: [...STARTER_PERMISSIONS],
  });

  useEffect(() => {
    if (role && role !== 'admin') router.replace('/Admin');
  }, [role, router]);

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowCreate(false);
      setForm({ name: '', email: '', password: '', role: 'employee', permissions: [...STARTER_PERMISSIONS] });
      fetchUsers();
    } else {
      const d = await res.json();
      alert(d.message ?? 'เกิดข้อผิดพลาด');
    }
  }

  async function handleSaveEdit() {
    if (!editUser) return;
    const res = await fetch(`/api/admin/users/${editUser._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: editUser.role, permissions: editUser.permissions ?? [] }),
    });
    if (res.ok) {
      setEditUser(null);
      fetchUsers();
    } else {
      let message = 'เกิดข้อผิดพลาด';
      try { const d = await res.json(); message = d.message ?? message; } catch {}
      alert(message);
    }
  }

  async function handleDelete(u: UserDoc) {
    if (!confirm(`ลบ ${u.name} (${u.email}) ออกจากระบบ?`)) return;
    const res = await fetch(`/api/admin/users/${u._id}`, { method: 'DELETE' });
    if (res.ok) fetchUsers();
    else { const d = await res.json(); alert(d.message ?? 'เกิดข้อผิดพลาด'); }
  }

  function togglePermission(key: string, current: string[], onChange: (p: string[]) => void) {
    onChange(current.includes(key) ? current.filter((p) => p !== key) : [...current, key]);
  }

  const roleCount = (r: UserRole) => users.filter((u) => u.role === r).length;
  const tabs: TabItem<RoleFilter>[] = [
    { key: 'all',      label: 'ทั้งหมด',   count: users.length },
    { key: 'admin',    label: 'Admin',    count: roleCount('admin') },
    { key: 'employee', label: 'Employee', count: roleCount('employee') },
    { key: 'user',     label: 'Customer', count: roleCount('user') },
  ];
  const q = search.trim().toLowerCase();
  const shown = users.filter((u) =>
    (roleFilter === 'all' || u.role === roleFilter) &&
    (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
  );

  return (
    <AdminPage>
      <PageHeader
        title="จัดการผู้ใช้งาน"
        badge={{ label: `${users.length} คน` }}
        subtitle="เพิ่ม แก้ไข และกำหนดสิทธิ์การเข้าถึงของ Employee"
        actions={<HeaderButton variant="accent" icon="plus" onClick={() => setShowCreate(true)}>เพิ่มผู้ใช้</HeaderButton>}
      />

      <FilterTabs tabs={tabs} value={roleFilter} onChange={setRoleFilter} />
      <SearchBar value={search} onChange={setSearch} placeholder="ค้นหาชื่อหรืออีเมล…" />

      {loading ? (
        <LoadingCard />
      ) : shown.length === 0 ? (
        <EmptyCard icon="user" title={users.length === 0 ? 'ยังไม่มีผู้ใช้' : 'ไม่พบผู้ใช้'} onClear={search ? () => setSearch('') : undefined} />
      ) : (
        <TableCard minWidth={720}>
          <HeadRow>
            <Th>ชื่อ / อีเมล</Th><Th>Role</Th><Th>Permissions</Th><Th align="right">Action</Th>
          </HeadRow>
          <tbody>
            {shown.map((u) => (
              <Tr key={u._id}>
                <Td><DocCell icon="user" title={u.name} sub={u.email} /></Td>
                <Td><StatusBadge tone={ROLE_TONE[u.role] ?? 'neutral'}>{ROLE_LABELS[u.role] ?? u.role}</StatusBadge></Td>
                <Td>
                  {u.role === 'employee' ? (
                    <div className="flex flex-wrap gap-1">
                      <span className="badge badge-xs badge-info">Chat</span>
                      {(u.permissions ?? []).map((p) => (
                        <span key={p} className="badge badge-xs badge-outline">{PERMISSION_LABELS[p] ?? p}</span>
                      ))}
                    </div>
                  ) : <Dash />}
                </Td>
                <Td align="right">
                  <div className="flex justify-end gap-1">
                    <RowIconButton icon="edit" label="แก้ไข" onClick={() => setEditUser({ ...u })} />
                    <RowIconButton icon="trash" label="ลบ" danger onClick={() => handleDelete(u)} />
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </TableCard>
      )}

      <p className="text-[11px] text-base-content/40 px-1">
        * Chat เป็นสิทธิ์พื้นฐานของทุก Employee — ไม่ต้องกำหนดเพิ่มเติม
      </p>

      {/* ── Create modal ── */}
      {showCreate && (
        <div className="modal modal-open">
          <div className="modal-box rounded-3xl max-w-md">
            <h3 className="font-medium text-lg mb-4">เพิ่มผู้ใช้ใหม่</h3>
            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <input
                className="input input-bordered input-sm rounded-xl w-full"
                placeholder="ชื่อ"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <input
                className="input input-bordered input-sm rounded-xl w-full"
                placeholder="อีเมล"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
              <input
                className="input input-bordered input-sm rounded-xl w-full"
                placeholder="รหัสผ่าน"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              <select
                className="select select-bordered select-sm rounded-xl w-full"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              >
                <option value="user">Customer</option>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>

              {form.role === 'employee' && (
                <div className="bg-base-200 rounded-2xl p-4 flex flex-col gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-base-content/50">Permissions</p>
                  <div className="flex items-center gap-2 opacity-60">
                    <input type="checkbox" className="checkbox checkbox-xs checkbox-info" checked disabled readOnly />
                    <span className="text-sm">Chat (default)</span>
                  </div>
                  {PERMISSION_KEYS.map((key) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-xs"
                        checked={form.permissions.includes(key)}
                        onChange={() => togglePermission(key, form.permissions, (p) => setForm({ ...form, permissions: p }))}
                      />
                      <span className="text-sm">{PERMISSION_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              )}

              <div className="modal-action mt-2">
                <button type="button" className="btn btn-ghost btn-sm rounded-xl" onClick={() => setShowCreate(false)}>ยกเลิก</button>
                <button type="submit" className="btn btn-primary btn-sm rounded-xl">สร้าง</button>
              </div>
            </form>
          </div>
          <div className="modal-backdrop" onClick={() => setShowCreate(false)} />
        </div>
      )}

      {/* ── Edit modal ── */}
      {editUser && (
        <div className="modal modal-open">
          <div className="modal-box rounded-3xl max-w-md">
            <h3 className="font-medium text-lg mb-1">แก้ไขสิทธิ์</h3>
            <p className="text-sm text-base-content/50 mb-4">{editUser.name} · {editUser.email}</p>
            <div className="flex flex-col gap-3">
              <select
                className="select select-bordered select-sm rounded-xl w-full"
                value={editUser.role}
                onChange={(e) => setEditUser({ ...editUser, role: e.target.value as UserRole })}
              >
                <option value="user">Customer</option>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>

              {editUser.role === 'employee' && (
                <div className="bg-base-200 rounded-2xl p-4 flex flex-col gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-base-content/50">Permissions</p>
                  <div className="flex items-center gap-2 opacity-60">
                    <input type="checkbox" className="checkbox checkbox-xs checkbox-info" checked disabled readOnly />
                    <span className="text-sm">Chat (default)</span>
                  </div>
                  {PERMISSION_KEYS.map((key) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-xs"
                        checked={(editUser.permissions ?? []).includes(key)}
                        onChange={() =>
                          togglePermission(key, editUser.permissions ?? [], (p) =>
                            setEditUser({ ...editUser, permissions: p })
                          )
                        }
                      />
                      <span className="text-sm">{PERMISSION_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-action mt-4">
              <button className="btn btn-ghost btn-sm rounded-xl" onClick={() => setEditUser(null)}>ยกเลิก</button>
              <button className="btn btn-primary btn-sm rounded-xl" onClick={handleSaveEdit}>บันทึก</button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setEditUser(null)} />
        </div>
      )}
    </AdminPage>
  );
}
