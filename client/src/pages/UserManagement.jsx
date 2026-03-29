import { useState, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineX } from 'react-icons/hi';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'employee', managerId: '' });

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const [usersRes, managersRes] = await Promise.all([
        api.get('/users'),
        api.get('/users/managers')
      ]);
      setUsers(usersRes.data);
      setManagers(managersRes.data);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/users', form);
      toast.success(`${form.role} created! Password: ${form.password}`, { duration: 8000 });
      setShowModal(false);
      resetForm();
      loadUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create user'); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/users/${editUser._id}`, {
        name: form.name,
        role: form.role,
        managerId: form.managerId || null
      });
      toast.success('User updated');
      setEditUser(null);
      setShowModal(false);
      resetForm();
      loadUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to update'); }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('User deleted');
      loadUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to delete'); }
  };

  const openEdit = (user) => {
    setEditUser(user);
    setForm({ name: user.name, email: user.email, password: '', role: user.role, managerId: user.managerId?._id || '' });
    setShowModal(true);
  };

  const resetForm = () => {
    setForm({ name: '', email: '', password: '', role: 'employee', managerId: '' });
    setEditUser(null);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
    let pwd = '';
    for (let i = 0; i < 10; i++) pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    setForm({ ...form, password: pwd });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Create and manage employees & managers</p>
        </div>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowModal(true); }}>
          <HiOutlinePlus /> Add User
        </button>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: '30vh' }}><div className="loading-spinner" /></div>
      ) : users.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <div className="empty-state-title">No users yet</div>
            <div className="empty-state-text">Add employees and managers to your company.</div>
          </div>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Manager</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u._id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                  <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                  <td>{u.managerId?.name || '—'}</td>
                  <td>
                    {u.role !== 'admin' && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button className="btn btn-ghost btn-icon" onClick={() => openEdit(u)}><HiOutlinePencil /></button>
                        <button className="btn btn-ghost btn-icon" style={{ color: 'var(--accent-rose)' }}
                          onClick={() => handleDelete(u._id, u.name)}><HiOutlineTrash /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); resetForm(); }}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editUser ? 'Edit User' : 'Add New User'}</h2>
              <button className="modal-close" onClick={() => { setShowModal(false); resetForm(); }}><HiOutlineX /></button>
            </div>
            <form onSubmit={editUser ? handleUpdate : handleCreate}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" required placeholder="John Doe"
                    value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>

                {!editUser && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Email</label>
                      <input className="form-input" type="email" required placeholder="user@company.com"
                        value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Password</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input className="form-input" required minLength={6} placeholder="Min 6 characters"
                          value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                        <button type="button" className="btn btn-secondary btn-sm" onClick={generatePassword}>Generate</button>
                      </div>
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select className="form-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Assigned Manager</label>
                  <select className="form-select" value={form.managerId} onChange={e => setForm({ ...form, managerId: e.target.value })}>
                    <option value="">No manager assigned</option>
                    {managers.map(m => <option key={m._id} value={m._id}>{m.name} ({m.role})</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => { setShowModal(false); resetForm(); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editUser ? 'Update' : 'Create User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
