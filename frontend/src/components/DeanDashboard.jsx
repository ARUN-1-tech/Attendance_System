import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import HODDashboard from './HODDashboard';
import ProfileTab from './ProfileTab';
import { Plus, Edit, Trash2, ShieldCheck, Building2, X, KeyRound } from 'lucide-react';

const DeanDashboard = ({ activeTab, setActiveTab }) => {
  const { user, checkAuth } = useAuth();
  const [hods, setHods] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Add/Edit HOD modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingHod, setEditingHod] = useState(null);
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const fetchHodsAndDepts = async () => {
    setLoading(true);
    setError('');
    try {
      const [hodsData, deptsData] = await Promise.all([
        api.get('/api/users/?role=hod&managed_only=true'),
        api.get('/api/departments/'),
      ]);
      setHods(Array.isArray(hodsData) ? hodsData : []);
      setDepartments(Array.isArray(deptsData) ? deptsData : []);
    } catch (err) {
      setError(err.message || 'Failed to load HODs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'hods') {
      fetchHodsAndDepts();
    }
  }, [activeTab]);

  const openCreateForm = () => {
    setEditingHod(null);
    setUsername('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setDepartmentId(departments[0]?.id || '');
    setPassword('');
    setError('');
    setFormOpen(true);
  };

  const openEditForm = (hod) => {
    setEditingHod(hod);
    setUsername(hod.username || '');
    setFirstName(hod.first_name || '');
    setLastName(hod.last_name || '');
    setEmail(hod.email || '');
    setPhone(hod.phone_number || '');
    setDepartmentId(hod.department || '');
    setPassword('');
    setError('');
    setFormOpen(true);
  };

  const handleSaveHod = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        username: username.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone_number: phone.trim(),
        department: departmentId ? Number(departmentId) : null,
        role: 'hod',
      };
      if (password) {
        payload.password = password;
      }

      if (editingHod) {
        await api.patch(`/api/users/${editingHod.id}/`, payload);
        setSuccessMsg(`Updated HOD "${payload.username}" successfully.`);
      } else {
        if (!password) {
          setError('Password is required for a new HOD.');
          setSubmitting(false);
          return;
        }
        await api.post('/api/users/', payload);
        setSuccessMsg(`Created HOD "${payload.username}" and added under your control.`);
      }
      setFormOpen(false);
      await Promise.all([fetchHodsAndDepts(), checkAuth()]);
    } catch (err) {
      setError(err.message || 'Failed to save HOD.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHod = async (hod) => {
    if (!window.confirm(`Delete HOD "${hod.first_name || hod.username}" (${hod.department_name || 'No Dept'})?`)) return;
    setError('');
    setSuccessMsg('');
    try {
      await api.delete(`/api/users/${hod.id}/`);
      setSuccessMsg(`Deleted HOD "${hod.username}".`);
      await Promise.all([fetchHodsAndDepts(), checkAuth()]);
    } catch (err) {
      setError(err.message || 'Failed to delete HOD.');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || !newPassword) return;
    setError('');
    setSuccessMsg('');
    try {
      await api.post(`/api/users/${resetTarget.id}/change_password/`, { new_password: newPassword });
      setSuccessMsg(`Password updated for HOD "${resetTarget.username}".`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    }
  };

  if (activeTab === 'hods') {
    const managedDepts = user?.managed_departments || [];
    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1>Manage Controlled HODs</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '4px' }}>
              Add HODs under a department and manage the HODs assigned to you.
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreateForm}>
            <Plus size={18} />
            <span>Add HOD</span>
          </button>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-2" style={{ marginBottom: '20px' }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#F3E8FF', color: '#7C3AED' }}>
              <ShieldCheck size={22} />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: '700' }}>{hods.length}</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Controlled HODs</div>
            </div>
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
              <Building2 size={22} />
            </div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: '700' }}>
                {managedDepts.length > 0 ? managedDepts.map((d) => d.name).join(', ') : (user?.department_name || 'No Departments Assigned')}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Managed Departments</div>
            </div>
          </div>
        </div>

        {error && (
          <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', marginBottom: '16px', fontSize: '14px' }}>
            {error}
          </div>
        )}
        {successMsg && (
          <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--success-light)', color: 'var(--success)', marginBottom: '16px', fontSize: '14px' }}>
            {successMsg}
          </div>
        )}

        <div className="card">
          {loading ? (
            <div style={{ padding: '24px', color: 'var(--text-muted)' }}>Loading HODs...</div>
          ) : hods.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No HODs under your control yet. Click <strong>Add HOD</strong> to create one under a department.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Department</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {hods.map((h) => (
                    <tr key={h.id}>
                      <td style={{ fontWeight: '600' }}>
                        {`${h.first_name || ''} ${h.last_name || ''}`.trim() || h.username}
                      </td>
                      <td><code>{h.username}</code></td>
                      <td>
                        <span className="badge badge-present">{h.department_name || 'Unassigned'}</span>
                      </td>
                      <td>{h.email || '-'}</td>
                      <td>{h.phone_number || '-'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Edit HOD" onClick={() => openEditForm(h)}>
                            <Edit size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Reset Password" onClick={() => { setResetTarget(h); setNewPassword(''); }}>
                            <KeyRound size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--danger)' }} title="Delete HOD" onClick={() => handleDeleteHod(h)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create / Edit HOD Modal */}
        {formOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>{editingHod ? 'Edit HOD' : 'Add HOD Under Department'}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setFormOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveHod}>
                <div className="form-group">
                  <label className="form-label">Department *</label>
                  <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input type="text" className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">First Name</label>
                    <input type="text" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last Name</label>
                    <input type="text" className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input type="text" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{editingHod ? 'New Password (leave blank to keep current)' : 'Password *'}</label>
                  <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required={!editingHod} />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : (editingHod ? 'Update HOD' : 'Create HOD')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetTarget && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '400px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '17px', fontWeight: '700' }}>Reset Password: {resetTarget.username}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setResetTarget(null)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleResetPassword}>
                <div className="form-group">
                  <label className="form-label">New Password *</label>
                  <input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Update Password</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'profile') {
    const deptNames = (user?.managed_departments || []).map((d) => d.name).join(', ') || user?.department_name || 'None Assigned';
    const hodCount = (user?.managed_hods || []).length;
    return (
      <ProfileTab
        title="Dean Profile Settings"
        idLabel="Dean ID"
        extraInfoRows={[
          { label: 'Managed Departments', value: deptNames },
          { label: 'Controlled HODs', value: `${hodCount} HOD(s)` },
        ]}
      />
    );
  }

  const allowedDeanTab = ['dashboard', 'reports'].includes(activeTab) ? activeTab : 'dashboard';
  return <HODDashboard activeTab={allowedDeanTab} setActiveTab={setActiveTab} />;
};

export default DeanDashboard;
