import React, { useState, useEffect } from 'react';
import { api, downloadFile } from '../api';
import ProfileTab from './ProfileTab';
import {
  Users, UserCheck, ShieldAlert, Award, Building2, ShieldCheck,
  Plus, Edit, Trash2, KeyRound, Eye, Download, Search, ArrowLeft, X, CheckSquare, RotateCcw
} from 'lucide-react';

const PrincipalDashboard = ({ activeTab, setActiveTab }) => {
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Class Monitor states
  const [departments, setDepartments] = useState([]);
  const [morningClasses, setMorningClasses] = useState([]);
  const [monitorLoading, setMonitorLoading] = useState(false);
  const [monitorDeptFilter, setMonitorDeptFilter] = useState('');
  const [monitorYearFilter, setMonitorYearFilter] = useState('');
  const [monitorSearch, setMonitorSearch] = useState('');
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [classGridData, setClassGridData] = useState(null);
  const [classGridLoading, setClassGridLoading] = useState(false);

  // Deans & HODs management states
  const [deans, setDeans] = useState([]);
  const [hods, setHods] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Dean modal
  const [deanFormOpen, setDeanFormOpen] = useState(false);
  const [editingDean, setEditingDean] = useState(null);
  const [deanUsername, setDeanUsername] = useState('');
  const [deanFirstName, setDeanFirstName] = useState('');
  const [deanLastName, setDeanLastName] = useState('');
  const [deanEmail, setDeanEmail] = useState('');
  const [deanPhone, setDeanPhone] = useState('');
  const [deanPassword, setDeanPassword] = useState('');
  const [selectedHodIds, setSelectedHodIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Assign HODs modal
  const [assignModalDean, setAssignModalDean] = useState(null);
  const [assignHodIds, setAssignHodIds] = useState([]);

  // HOD modal
  const [hodFormOpen, setHodFormOpen] = useState(false);
  const [editingHod, setEditingHod] = useState(null);
  const [hodUsername, setHodUsername] = useState('');
  const [hodFirstName, setHodFirstName] = useState('');
  const [hodLastName, setHodLastName] = useState('');
  const [hodEmail, setHodEmail] = useState('');
  const [hodPhone, setHodPhone] = useState('');
  const [hodDeptId, setHodDeptId] = useState('');
  const [hodPassword, setHodPassword] = useState('');
  const [hodManagingDeanId, setHodManagingDeanId] = useState('');

  // Department modal
  const [deptFormOpen, setDeptFormOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');

  // Reset password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  // System Reset modal
  const [systemResetOpen, setSystemResetOpen] = useState(false);
  const [systemResetPassword, setSystemResetPassword] = useState('');
  const [systemResetConfirm, setSystemResetConfirm] = useState('');
  const [systemResetError, setSystemResetError] = useState('');
  const [systemResetting, setSystemResetting] = useState(false);

  // Reports states
  const [classes, setClasses] = useState([]);
  const [reportDeptId, setReportDeptId] = useState('');
  const [reportClassId, setReportClassId] = useState('');
  const [reportMode, setReportMode] = useState('day');
  const [reportFromDate, setReportFromDate] = useState(new Date().toISOString().substring(0, 10));
  const [reportToDate, setReportToDate] = useState(new Date().toISOString().substring(0, 10));
  const [reportData, setReportData] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  const showSuccess = (text) => setFeedback({ type: 'success', text });
  const showError = (text) => setFeedback({ type: 'error', text });

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const data = await api.get('/api/hod/dashboard-stats/');
      setStats(data);
    } catch (err) {
      showError(err.message || 'Failed to load dashboard stats.');
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchMonitorData = async (deptId = monitorDeptFilter) => {
    setMonitorLoading(true);
    try {
      const url = deptId ? `/api/hod/morning-attendance/?department_id=${deptId}` : '/api/hod/morning-attendance/';
      const [mData, deptsData] = await Promise.all([
        api.get(url),
        api.get('/api/departments/'),
      ]);
      setMorningClasses(Array.isArray(mData) ? mData : []);
      setDepartments(Array.isArray(deptsData) ? deptsData : []);
    } catch (err) {
      showError(err.message || 'Failed to load class monitor.');
    } finally {
      setMonitorLoading(false);
    }
  };

  const fetchClassGrid = async (classId) => {
    setSelectedClassId(classId);
    setClassGridLoading(true);
    try {
      const data = await api.get(`/api/hod/morning-attendance/?class_id=${classId}`);
      setClassGridData(data);
    } catch (err) {
      showError(err.message || 'Failed to load class live grid.');
    } finally {
      setClassGridLoading(false);
    }
  };

  const fetchDeansAndHods = async () => {
    setUsersLoading(true);
    try {
      const [deansData, hodsData, deptsData] = await Promise.all([
        api.get('/api/users/?role=dean'),
        api.get('/api/users/?role=hod'),
        api.get('/api/departments/'),
      ]);
      setDeans(Array.isArray(deansData) ? deansData : []);
      setHods(Array.isArray(hodsData) ? hodsData : []);
      setDepartments(Array.isArray(deptsData) ? deptsData : []);
    } catch (err) {
      showError(err.message || 'Failed to load Deans and HODs.');
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchReportsMeta = async () => {
    try {
      const [deptsData, classesData] = await Promise.all([
        api.get('/api/departments/'),
        api.get('/api/classes/'),
      ]);
      setDepartments(Array.isArray(deptsData) ? deptsData : []);
      setClasses(Array.isArray(classesData) ? classesData : []);
    } catch (err) {
      showError(err.message || 'Failed to load report filters.');
    }
  };

  useEffect(() => {
    setFeedback({ type: '', text: '' });
    if (activeTab === 'dashboard') {
      fetchStats();
    } else if (activeTab === 'monitor') {
      setSelectedClassId(null);
      setClassGridData(null);
      fetchMonitorData();
    } else if (activeTab === 'deans' || activeTab === 'hods') {
      fetchDeansAndHods();
    } else if (activeTab === 'reports') {
      fetchReportsMeta();
    }
  }, [activeTab]);

  // Dean CRUD
  const openCreateDean = () => {
    setEditingDean(null);
    setDeanUsername('');
    setDeanFirstName('');
    setDeanLastName('');
    setDeanEmail('');
    setDeanPhone('');
    setDeanPassword('');
    setSelectedHodIds([]);
    setDeanFormOpen(true);
  };

  const openEditDean = (dean) => {
    setEditingDean(dean);
    setDeanUsername(dean.username || '');
    setDeanFirstName(dean.first_name || '');
    setDeanLastName(dean.last_name || '');
    setDeanEmail(dean.email || '');
    setDeanPhone(dean.phone_number || '');
    setDeanPassword('');
    setSelectedHodIds(dean.managed_hods || []);
    setDeanFormOpen(true);
  };

  const handleSaveDean = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        username: deanUsername.trim(),
        first_name: deanFirstName.trim(),
        last_name: deanLastName.trim(),
        email: deanEmail.trim(),
        phone_number: deanPhone.trim(),
        role: 'dean',
        managed_hods: selectedHodIds,
      };
      if (deanPassword) payload.password = deanPassword;

      if (editingDean) {
        await api.patch(`/api/users/${editingDean.id}/`, payload);
        showSuccess(`Updated Dean "${payload.username}".`);
      } else {
        if (!deanPassword) {
          showError('Password is required for a new Dean.');
          setSubmitting(false);
          return;
        }
        await api.post('/api/users/', payload);
        showSuccess(`Created Dean "${payload.username}".`);
      }
      setDeanFormOpen(false);
      await fetchDeansAndHods();
    } catch (err) {
      showError(err.message || 'Failed to save Dean.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (targetUser, label) => {
    if (!window.confirm(`Delete ${label} "${targetUser.first_name || targetUser.username}"?`)) return;
    try {
      await api.delete(`/api/users/${targetUser.id}/`);
      showSuccess(`Deleted ${label} "${targetUser.username}".`);
      await fetchDeansAndHods();
    } catch (err) {
      showError(err.message || `Failed to delete ${label}.`);
    }
  };

  const openAssignHods = (dean) => {
    setAssignModalDean(dean);
    setAssignHodIds(dean.managed_hods || []);
  };

  const handleSaveAssignHods = async (e) => {
    e.preventDefault();
    if (!assignModalDean) return;
    setSubmitting(true);
    try {
      await api.post(`/api/users/${assignModalDean.id}/assign_hods/`, { hod_ids: assignHodIds });
      showSuccess(`Updated controlled HODs for Dean "${assignModalDean.username}".`);
      setAssignModalDean(null);
      await fetchDeansAndHods();
    } catch (err) {
      showError(err.message || 'Failed to assign HODs.');
    } finally {
      setSubmitting(false);
    }
  };

  // HOD CRUD
  const openCreateHod = () => {
    setEditingHod(null);
    setHodUsername('');
    setHodFirstName('');
    setHodLastName('');
    setHodEmail('');
    setHodPhone('');
    setHodDeptId(departments[0]?.id || '');
    setHodPassword('');
    setHodManagingDeanId('');
    setHodFormOpen(true);
  };

  const openEditHod = (hod) => {
    setEditingHod(hod);
    setHodUsername(hod.username || '');
    setHodFirstName(hod.first_name || '');
    setHodLastName(hod.last_name || '');
    setHodEmail(hod.email || '');
    setHodPhone(hod.phone_number || '');
    setHodDeptId(hod.department || '');
    setHodPassword('');
    setHodManagingDeanId('');
    setHodFormOpen(true);
  };

  const handleSaveHod = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        username: hodUsername.trim(),
        first_name: hodFirstName.trim(),
        last_name: hodLastName.trim(),
        email: hodEmail.trim(),
        phone_number: hodPhone.trim(),
        department: hodDeptId ? Number(hodDeptId) : null,
        role: 'hod',
      };
      if (hodPassword) payload.password = hodPassword;
      if (!editingHod && hodManagingDeanId) payload.managing_dean_id = Number(hodManagingDeanId);

      if (editingHod) {
        await api.patch(`/api/users/${editingHod.id}/`, payload);
        showSuccess(`Updated HOD "${payload.username}".`);
      } else {
        if (!hodPassword) {
          showError('Password is required for a new HOD.');
          setSubmitting(false);
          return;
        }
        await api.post('/api/users/', payload);
        showSuccess(`Created HOD "${payload.username}".`);
      }
      setHodFormOpen(false);
      await fetchDeansAndHods();
    } catch (err) {
      showError(err.message || 'Failed to save HOD.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    try {
      await api.post('/api/departments/', { name: newDeptName.trim() });
      showSuccess(`Department "${newDeptName.trim()}" created.`);
      setNewDeptName('');
      setDeptFormOpen(false);
      await fetchDeansAndHods();
    } catch (err) {
      showError(err.message || 'Failed to create department.');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || !resetPasswordVal) return;
    try {
      await api.post(`/api/users/${resetTarget.id}/change_password/`, { new_password: resetPasswordVal });
      showSuccess(`Password updated for "${resetTarget.username}".`);
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      showError(err.message || 'Failed to reset password.');
    }
  };

  const handleSystemReset = async (e) => {
    e.preventDefault();
    setSystemResetError('');
    if (systemResetConfirm.trim() !== 'RESET') {
      setSystemResetError('Please type RESET in all caps to confirm.');
      return;
    }
    if (!systemResetPassword) {
      setSystemResetError('Please enter your password.');
      return;
    }
    setSystemResetting(true);
    try {
      const res = await api.post('/api/system/reset/', {
        password: systemResetPassword,
        confirmation: systemResetConfirm.trim(),
      });
      const d = res.deleted || {};
      showSuccess(
        `System reset complete (only Principal preserved). Deleted: ${d.users ?? 0} user records, ${d.attendances ?? 0} attendances, ${d.subjects ?? 0} subjects, ${d.schedules ?? 0} schedules, ${d.leaves ?? 0} leaves, ${d.classes ?? 0} classes, ${d.departments ?? 0} departments.`
      );
      setSystemResetOpen(false);
      setSystemResetPassword('');
      setSystemResetConfirm('');
      await fetchStats();
    } catch (err) {
      setSystemResetError(err.message || 'System reset failed.');
    } finally {
      setSystemResetting(false);
    }
  };

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setReportsLoading(true);
    setFeedback({ type: '', text: '' });
    try {
      const params = new URLSearchParams();
      params.append('report_mode', reportMode);
      params.append('report_type', reportClassId ? 'class' : 'department');
      if (reportDeptId) params.append('department_id', reportDeptId);
      if (reportClassId) params.append('class_id', reportClassId);
      if (reportFromDate) params.append('from_date', reportFromDate);
      if (reportToDate) params.append('to_date', reportToDate);
      const data = await api.get(`/api/attendance/reports/?${params.toString()}`);
      setReportData(Array.isArray(data) ? data : []);
    } catch (err) {
      showError(err.message || 'Failed to generate report.');
    } finally {
      setReportsLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      params.append('report_mode', reportMode);
      params.append('report_type', reportClassId ? 'class' : 'department');
      if (reportDeptId) params.append('department_id', reportDeptId);
      if (reportClassId) params.append('class_id', reportClassId);
      if (reportFromDate) params.append('from_date', reportFromDate);
      if (reportToDate) params.append('to_date', reportToDate);
      await downloadFile(`/api/attendance/reports/export-excel/?${params.toString()}`, `Principal_Attendance_Report.xlsx`);
    } catch (err) {
      showError(err.message || 'Failed to export Excel.');
    }
  };

  const toggleIdInList = (id, list, setList) => {
    if (list.includes(id)) {
      setList(list.filter((item) => item !== id));
    } else {
      setList([...list, id]);
    }
  };

  const renderFeedback = () => {
    if (!feedback.text) return null;
    const isErr = feedback.type === 'error';
    return (
      <div style={{
        padding: '12px 16px',
        borderRadius: 'var(--radius-sm)',
        marginBottom: '16px',
        fontSize: '14px',
        color: isErr ? 'var(--danger)' : 'var(--success)',
        backgroundColor: isErr ? 'var(--danger-light)' : 'var(--success-light)',
      }}>
        {feedback.text}
      </div>
    );
  };

  // ==================== DASHBOARD TAB ====================
  if (activeTab === 'dashboard') {
    const depts = stats?.department_stats || [];
    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <h1>Principal Institution Dashboard</h1>
          <button
            className="btn btn-danger"
            onClick={() => {
              setSystemResetPassword('');
              setSystemResetConfirm('');
              setSystemResetError('');
              setSystemResetOpen(true);
            }}
          >
            <RotateCcw size={16} />
            <span>Reset System Data</span>
          </button>
        </div>
        {renderFeedback()}
        {statsLoading ? (
          <div>Loading institution overview...</div>
        ) : stats && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="grid grid-cols-4">
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#E0F2FE', color: '#0369A1' }}>
                  <Building2 size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_departments ?? 0}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Departments</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#F3E8FF', color: '#7C3AED' }}>
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_deans ?? 0}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Deans</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#FEF3C7', color: '#D97706' }}>
                  <UserCheck size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_hods ?? 0}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>HODs</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                  <Users size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Total Students ({stats.total_classes ?? 0} Classes)</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3">
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                  <CheckSquare size={24} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--success)' }}>{stats.present_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Present Today (Period 1)</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                  <ShieldAlert size={24} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--danger)' }}>{stats.absent_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Absent Today (Period 1)</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--warning-light)', color: 'var(--warning)' }}>
                  <Award size={24} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--warning)' }}>{stats.od_students_today}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>On-Duty (OD) Today</div>
                </div>
              </div>
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>Department-Wise Today Attendance</h2>
                <button className="btn btn-primary" onClick={() => setActiveTab('monitor')}>
                  Open Full Class Monitor
                </button>
              </div>
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Classes</th>
                      <th>Staff</th>
                      <th>Total Students</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>OD</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {depts.length === 0 ? (
                      <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No departments found.</td></tr>
                    ) : depts.map((d) => (
                      <tr key={d.department_id}>
                        <td style={{ fontWeight: '600' }}>{d.department_name}</td>
                        <td>{d.total_classes}</td>
                        <td>{d.total_staff}</td>
                        <td>{d.total_students}</td>
                        <td><span className="badge badge-present">{d.present}</span></td>
                        <td><span className="badge badge-absent">{d.absent}</span></td>
                        <td><span className="badge badge-od">{d.od}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '13px' }}
                            onClick={() => {
                              setMonitorDeptFilter(String(d.department_id));
                              setActiveTab('monitor');
                            }}
                          >
                            <Eye size={14} />
                            <span>View Classes</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Secure System Reset Modal */}
        {systemResetOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '480px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                    <ShieldAlert size={20} />
                  </div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--danger)' }}>Secure System Reset</h2>
                </div>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setSystemResetOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FFF1F2', border: '1px solid #FECDD3', fontSize: '13px', color: '#9F1239', marginBottom: '16px', lineHeight: '1.5' }}>
                <strong>This permanently deletes:</strong> all Students, Staff, HODs, Deans, Attendances, OTP sessions, Period Locks, Leaves &amp; ODs, Timetable Schedules, Subjects, Classes, and Departments.
                <br />
                <strong>Preserved:</strong> Only Principal account(s).
              </div>

              {systemResetError && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', fontSize: '13px', fontWeight: '600', marginBottom: '14px' }}>
                  {systemResetError}
                </div>
              )}

              <form onSubmit={handleSystemReset}>
                <div className="form-group">
                  <label className="form-label">Type <code>RESET</code> to confirm *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="RESET"
                    value={systemResetConfirm}
                    onChange={(e) => setSystemResetConfirm(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Enter Your Password *</label>
                  <input
                    type="password"
                    className="input"
                    placeholder="Principal password"
                    value={systemResetPassword}
                    onChange={(e) => setSystemResetPassword(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSystemResetOpen(false)} disabled={systemResetting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={systemResetting}>
                    {systemResetting ? 'Resetting...' : 'Confirm System Reset'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== CLASS MONITOR TAB ====================
  if (activeTab === 'monitor') {
    if (selectedClassId && classGridData) {
      return (
        <div>
          <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={() => { setSelectedClassId(null); setClassGridData(null); }}>
                <ArrowLeft size={16} />
                <span>Back to Classes</span>
              </button>
              <div>
                <h1>{classGridData.class_name}</h1>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  {classGridData.class_dept} | Date: {classGridData.date}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                onClick={() => downloadFile(`/api/attendances/hod-morning-download/?class_id=${selectedClassId}&action_type=1st`, `${classGridData.class_name}_1st_Period.xlsx`)}
              >
                <Download size={15} />
                <span>1st Period Excel</span>
              </button>
              <button
                className="btn btn-primary"
                onClick={() => downloadFile(`/api/attendances/hod-morning-download/?class_id=${selectedClassId}&action_type=grid`, `${classGridData.class_name}_Live_Grid.xlsx`)}
              >
                <Download size={15} />
                <span>Live Grid Excel</span>
              </button>
            </div>
          </div>

          <div className="card">
            {classGridLoading ? (
              <div style={{ padding: '24px' }}>Loading live grid...</div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Reg No</th>
                      <th>Student Name</th>
                      {(classGridData.schedules || []).map((s) => (
                        <th key={s.id}>
                          P{s.period}
                          <div style={{ fontSize: '11px', fontWeight: '400', color: 'var(--text-muted)' }}>{s.subject_name}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(classGridData.students || []).map((st) => (
                      <tr key={st.id || st.username}>
                        <td><code>{st.reg_no || st.username}</code></td>
                        <td style={{ fontWeight: '600' }}>{st.name}</td>
                        {(classGridData.schedules || []).map((s) => {
                          const cell = st.periods?.[s.period] || '-';
                          const badgeClass =
                            cell === 'Present' ? 'badge-present' :
                            cell === 'Absent' ? 'badge-absent' :
                            cell === 'OD' ? 'badge-od' : '';
                          return (
                            <td key={s.id}>
                              {badgeClass ? <span className={`badge ${badgeClass}`}>{cell}</span> : <span style={{ color: 'var(--text-muted)' }}>{cell}</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      );
    }

    const filteredClasses = morningClasses.filter((c) => {
      if (monitorDeptFilter && String(c.department_id) !== String(monitorDeptFilter)) return false;
      if (monitorYearFilter && String(c.year) !== String(monitorYearFilter)) return false;
      if (monitorSearch.trim()) {
        const q = monitorSearch.toLowerCase();
        const hay = `${c.class_name} ${c.section} ${c.department_name} ${c.advisor_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totals = filteredClasses.reduce(
      (acc, c) => ({
        students: acc.students + (c.total_students || 0),
        present: acc.present + (c.present_count || 0),
        absent: acc.absent + (c.absent_count || 0),
        od: acc.od + (c.od_count || 0),
      }),
      { students: 0, present: 0, absent: 0, od: 0 }
    );

    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1>Class & Attendance Monitor</h1>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Monitor Present, Absent, and OD counts across all departments, years, and classes.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              const url = monitorDeptFilter
                ? `/api/hod/morning-status-excel/?department_id=${monitorDeptFilter}`
                : '/api/hod/morning-status-excel/';
              downloadFile(url, 'Institution_Morning_Status.xlsx');
            }}
          >
            <Download size={16} />
            <span>Export Morning Status Excel</span>
          </button>
        </div>

        {renderFeedback()}

        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="grid grid-cols-3" style={{ gap: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Department</label>
              <select
                className="input"
                value={monitorDeptFilter}
                onChange={(e) => {
                  setMonitorDeptFilter(e.target.value);
                  fetchMonitorData(e.target.value);
                }}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Year</label>
              <select className="input" value={monitorYearFilter} onChange={(e) => setMonitorYearFilter(e.target.value)}>
                <option value="">All Years</option>
                <option value="1">1st Year</option>
                <option value="2">2nd Year</option>
                <option value="3">3rd Year</option>
                <option value="4">4th Year</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Search Class / Advisor</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Search class, section, advisor..."
                  value={monitorSearch}
                  onChange={(e) => setMonitorSearch(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4" style={{ marginBottom: '20px' }}>
          <div className="card">
            <div style={{ fontSize: '22px', fontWeight: '700' }}>{totals.students}</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Filtered Students ({filteredClasses.length} Classes)</div>
          </div>
          <div className="card">
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--success)' }}>{totals.present}</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Present (Period 1)</div>
          </div>
          <div className="card">
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--danger)' }}>{totals.absent}</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Absent (Period 1)</div>
          </div>
          <div className="card">
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--warning)' }}>{totals.od}</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>OD (Period 1)</div>
          </div>
        </div>

        <div className="card">
          {monitorLoading ? (
            <div style={{ padding: '24px' }}>Loading classes...</div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Year</th>
                    <th>Class & Section</th>
                    <th>Advisor</th>
                    <th>Total</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>OD</th>
                    <th style={{ textAlign: 'right' }}>Live Grid</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClasses.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No matching classes found.</td></tr>
                  ) : filteredClasses.map((c) => (
                    <tr key={c.class_id}>
                      <td>{c.department_name || '-'}</td>
                      <td>Year {c.year}</td>
                      <td style={{ fontWeight: '600' }}>{c.class_name} - {c.section}</td>
                      <td>{c.advisor_name}</td>
                      <td>{c.total_students}</td>
                      <td><span className="badge badge-present">{c.present_count}</span></td>
                      <td><span className="badge badge-absent">{c.absent_count}</span></td>
                      <td><span className="badge badge-od">{c.od_count}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => fetchClassGrid(c.class_id)}>
                          <Eye size={14} />
                          <span>Live Grid</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== MANAGE DEANS TAB ====================
  if (activeTab === 'deans') {
    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1>Manage Deans</h1>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Create Deans and assign selective HODs under each Dean's control.
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreateDean}>
            <Plus size={18} />
            <span>Add Dean</span>
          </button>
        </div>

        {renderFeedback()}

        <div className="card">
          {usersLoading ? (
            <div style={{ padding: '24px' }}>Loading Deans...</div>
          ) : deans.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No Deans added yet. Click <strong>Add Dean</strong> to create one.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email / Phone</th>
                    <th>Controlled HODs</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deans.map((d) => (
                    <tr key={d.id}>
                      <td style={{ fontWeight: '600' }}>{`${d.first_name || ''} ${d.last_name || ''}`.trim() || d.username}</td>
                      <td><code>{d.username}</code></td>
                      <td>
                        <div>{d.email || '-'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{d.phone_number || ''}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {(d.managed_hod_details || []).length === 0 ? (
                            <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No HODs assigned</span>
                          ) : (d.managed_hod_details || []).map((h) => (
                            <span key={h.id} className="badge badge-present">
                              {h.first_name || h.username} ({h.department_name || 'No Dept'})
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: '13px' }} onClick={() => openAssignHods(d)}>
                            <ShieldCheck size={14} />
                            <span>Assign HODs</span>
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Edit Dean" onClick={() => openEditDean(d)}>
                            <Edit size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Reset Password" onClick={() => { setResetTarget(d); setResetPasswordVal(''); }}>
                            <KeyRound size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--danger)' }} title="Delete Dean" onClick={() => handleDeleteUser(d, 'Dean')}>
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

        {/* Create / Edit Dean Modal */}
        {deanFormOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '540px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>{editingDean ? 'Edit Dean' : 'Add New Dean'}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setDeanFormOpen(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveDean}>
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input type="text" className="input" value={deanUsername} onChange={(e) => setDeanUsername(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">First Name</label>
                    <input type="text" className="input" value={deanFirstName} onChange={(e) => setDeanFirstName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last Name</label>
                    <input type="text" className="input" value={deanLastName} onChange={(e) => setDeanLastName(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input type="email" className="input" value={deanEmail} onChange={(e) => setDeanEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input type="text" className="input" value={deanPhone} onChange={(e) => setDeanPhone(e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{editingDean ? 'New Password (optional)' : 'Password *'}</label>
                  <input type="password" className="input" value={deanPassword} onChange={(e) => setDeanPassword(e.target.value)} required={!editingDean} />
                </div>
                <div className="form-group">
                  <label className="form-label">Controlled HODs (Selective)</label>
                  <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '10px' }}>
                    {hods.length === 0 ? (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No HODs available yet.</div>
                    ) : hods.map((h) => (
                      <label key={h.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', cursor: 'pointer', fontSize: '14px' }}>
                        <input
                          type="checkbox"
                          checked={selectedHodIds.includes(h.id)}
                          onChange={() => toggleIdInList(h.id, selectedHodIds, setSelectedHodIds)}
                        />
                        <span>{h.first_name || h.username} {h.last_name || ''} — <strong>{h.department_name || 'No Dept'}</strong></span>
                      </label>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDeanFormOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : (editingDean ? 'Update Dean' : 'Create Dean')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Assign HODs Modal */}
        {assignModalDean && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '480px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>Assign HODs to {assignModalDean.first_name || assignModalDean.username}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setAssignModalDean(null)}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveAssignHods}>
                <div style={{ maxHeight: '240px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '12px', marginBottom: '16px' }}>
                  {hods.length === 0 ? (
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No HODs available.</div>
                  ) : hods.map((h) => (
                    <label key={h.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 0', cursor: 'pointer', fontSize: '14px' }}>
                      <input
                        type="checkbox"
                        checked={assignHodIds.includes(h.id)}
                        onChange={() => toggleIdInList(h.id, assignHodIds, setAssignHodIds)}
                      />
                      <span>{h.first_name || h.username} {h.last_name || ''} ({h.department_name || 'No Dept'})</span>
                    </label>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setAssignModalDean(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>Save Assignments</button>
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
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setResetTarget(null)}><X size={18} /></button>
              </div>
              <form onSubmit={handleResetPassword}>
                <div className="form-group">
                  <label className="form-label">New Password *</label>
                  <input type="password" className="input" value={resetPasswordVal} onChange={(e) => setResetPasswordVal(e.target.value)} required />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Update Password</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Secure System Reset Modal */}
        {systemResetOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '480px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                    <ShieldAlert size={20} />
                  </div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--danger)' }}>Secure System Reset</h2>
                </div>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setSystemResetOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FFF1F2', border: '1px solid #FECDD3', fontSize: '13px', color: '#9F1239', marginBottom: '16px', lineHeight: '1.5' }}>
                <strong>This permanently deletes:</strong> all Students, Staff, HODs, Deans, Attendances, OTP sessions, Period Locks, Leaves &amp; ODs, Timetable Schedules, Subjects, Classes, and Departments.
                <br />
                <strong>Preserved:</strong> Only Principal account(s).
              </div>

              {systemResetError && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', fontSize: '13px', fontWeight: '600', marginBottom: '14px' }}>
                  {systemResetError}
                </div>
              )}

              <form onSubmit={handleSystemReset}>
                <div className="form-group">
                  <label className="form-label">Type <code>RESET</code> to confirm *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="RESET"
                    value={systemResetConfirm}
                    onChange={(e) => setSystemResetConfirm(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Enter Your Password *</label>
                  <input
                    type="password"
                    className="input"
                    placeholder="Principal password"
                    value={systemResetPassword}
                    onChange={(e) => setSystemResetPassword(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSystemResetOpen(false)} disabled={systemResetting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={systemResetting}>
                    {systemResetting ? 'Resetting...' : 'Confirm System Reset'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== MANAGE HODS TAB ====================
  if (activeTab === 'hods') {
    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1>Manage HODs & Departments</h1>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Create and control HODs across all departments and see which Dean oversees each HOD.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-secondary" onClick={() => setDeptFormOpen(true)}>
              <Building2 size={16} />
              <span>Add Department</span>
            </button>
            <button className="btn btn-primary" onClick={openCreateHod}>
              <Plus size={18} />
              <span>Add HOD</span>
            </button>
          </div>
        </div>

        {renderFeedback()}

        <div className="card">
          {usersLoading ? (
            <div style={{ padding: '24px' }}>Loading HODs...</div>
          ) : hods.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>No HODs found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Department</th>
                    <th>Managed By Dean(s)</th>
                    <th>Email / Phone</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {hods.map((h) => (
                    <tr key={h.id}>
                      <td style={{ fontWeight: '600' }}>{`${h.first_name || ''} ${h.last_name || ''}`.trim() || h.username}</td>
                      <td><code>{h.username}</code></td>
                      <td><span className="badge badge-present">{h.department_name || 'Unassigned'}</span></td>
                      <td>
                        {(h.managing_deans || []).length === 0 ? (
                          <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Unassigned</span>
                        ) : (h.managing_deans || []).map((md) => (
                          <span key={md.id} className="badge badge-od" style={{ marginRight: '4px' }}>
                            {md.first_name || md.username}
                          </span>
                        ))}
                      </td>
                      <td>
                        <div>{h.email || '-'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{h.phone_number || ''}</div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Edit HOD" onClick={() => openEditHod(h)}>
                            <Edit size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px' }} title="Reset Password" onClick={() => { setResetTarget(h); setResetPasswordVal(''); }}>
                            <KeyRound size={15} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--danger)' }} title="Delete HOD" onClick={() => handleDeleteUser(h, 'HOD')}>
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
        {hodFormOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>{editingHod ? 'Edit HOD' : 'Add HOD Under Department'}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setHodFormOpen(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveHod}>
                <div className="form-group">
                  <label className="form-label">Department *</label>
                  <select className="input" value={hodDeptId} onChange={(e) => setHodDeptId(e.target.value)} required>
                    <option value="">Select Department</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                {!editingHod && deans.length > 0 && (
                  <div className="form-group">
                    <label className="form-label">Assign Under Dean (Optional)</label>
                    <select className="input" value={hodManagingDeanId} onChange={(e) => setHodManagingDeanId(e.target.value)}>
                      <option value="">-- No Dean Assigned --</option>
                      {deans.map((d) => <option key={d.id} value={d.id}>{d.first_name || d.username} ({d.username})</option>)}
                    </select>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input type="text" className="input" value={hodUsername} onChange={(e) => setHodUsername(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">First Name</label>
                    <input type="text" className="input" value={hodFirstName} onChange={(e) => setHodFirstName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last Name</label>
                    <input type="text" className="input" value={hodLastName} onChange={(e) => setHodLastName(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input type="email" className="input" value={hodEmail} onChange={(e) => setHodEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input type="text" className="input" value={hodPhone} onChange={(e) => setHodPhone(e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{editingHod ? 'New Password (optional)' : 'Password *'}</label>
                  <input type="password" className="input" value={hodPassword} onChange={(e) => setHodPassword(e.target.value)} required={!editingHod} />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setHodFormOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving...' : (editingHod ? 'Update HOD' : 'Create HOD')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Department Modal */}
        {deptFormOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '400px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '17px', fontWeight: '700' }}>Add Department</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setDeptFormOpen(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleCreateDept}>
                <div className="form-group">
                  <label className="form-label">Department Name *</label>
                  <input type="text" className="input" value={newDeptName} onChange={(e) => setNewDeptName(e.target.value)} placeholder="e.g. Information Technology" required />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDeptFormOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create Department</button>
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
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setResetTarget(null)}><X size={18} /></button>
              </div>
              <form onSubmit={handleResetPassword}>
                <div className="form-group">
                  <label className="form-label">New Password *</label>
                  <input type="password" className="input" value={resetPasswordVal} onChange={(e) => setResetPasswordVal(e.target.value)} required />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Update Password</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Secure System Reset Modal */}
        {systemResetOpen && (
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '480px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                    <ShieldAlert size={20} />
                  </div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--danger)' }}>Secure System Reset</h2>
                </div>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setSystemResetOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FFF1F2', border: '1px solid #FECDD3', fontSize: '13px', color: '#9F1239', marginBottom: '16px', lineHeight: '1.5' }}>
                <strong>This permanently deletes:</strong> all Students, Staff, HODs, Deans, Attendances, OTP sessions, Period Locks, Leaves &amp; ODs, Timetable Schedules, Subjects, Classes, and Departments.
                <br />
                <strong>Preserved:</strong> Only Principal account(s).
              </div>

              {systemResetError && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', fontSize: '13px', fontWeight: '600', marginBottom: '14px' }}>
                  {systemResetError}
                </div>
              )}

              <form onSubmit={handleSystemReset}>
                <div className="form-group">
                  <label className="form-label">Type <code>RESET</code> to confirm *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="RESET"
                    value={systemResetConfirm}
                    onChange={(e) => setSystemResetConfirm(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Enter Your Password *</label>
                  <input
                    type="password"
                    className="input"
                    placeholder="Principal password"
                    value={systemResetPassword}
                    onChange={(e) => setSystemResetPassword(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSystemResetOpen(false)} disabled={systemResetting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={systemResetting}>
                    {systemResetting ? 'Resetting...' : 'Confirm System Reset'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== REPORTS TAB ====================
  if (activeTab === 'reports') {
    const filteredClasses = reportDeptId
      ? classes.filter((c) => String(c.department) === String(reportDeptId))
      : classes;

    return (
      <div>
        <div className="header">
          <h1>Institution Attendance Reports</h1>
        </div>
        {renderFeedback()}

        <form className="card" style={{ marginBottom: '20px' }} onSubmit={handleGenerateReport}>
          <div className="grid grid-cols-3" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Report Mode</label>
              <select className="input" value={reportMode} onChange={(e) => setReportMode(e.target.value)}>
                <option value="day">Day-wise Attendance</option>
                <option value="percentage">Overall Percentage</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <select className="input" value={reportDeptId} onChange={(e) => { setReportDeptId(e.target.value); setReportClassId(''); }}>
                <option value="">All Departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Class (Optional)</label>
              <select className="input" value={reportClassId} onChange={(e) => setReportClassId(e.target.value)}>
                <option value="">All Classes</option>
                {filteredClasses.map((c) => <option key={c.id} value={c.id}>{c.year} - {c.name} - {c.section}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">From Date</label>
              <input type="date" className="input" value={reportFromDate} onChange={(e) => setReportFromDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">To Date</label>
              <input type="date" className="input" value={reportToDate} onChange={(e) => setReportToDate(e.target.value)} />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
              <button type="submit" className="btn btn-primary" disabled={reportsLoading}>
                {reportsLoading ? 'Loading...' : 'Generate Report'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleExportExcel}>
                <Download size={16} />
                <span>Excel</span>
              </button>
            </div>
          </div>
        </form>

        <div className="card">
          {reportData.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Select filters and click <strong>Generate Report</strong> to view attendance records.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Reg No</th>
                    <th>Student Name</th>
                    <th>Department</th>
                    <th>Class</th>
                    {reportMode === 'day' ? (
                      <>
                        <th>Date</th>
                        <th>Status</th>
                      </>
                    ) : (
                      <>
                        <th>Present / Total</th>
                        <th>Percentage</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {reportData.slice(0, 200).map((row, idx) => (
                    <tr key={idx}>
                      <td><code>{row.student_reg_no}</code></td>
                      <td style={{ fontWeight: '600' }}>{row.student_name}</td>
                      <td>{row.department_name || '-'}</td>
                      <td>{row.class_name}</td>
                      {reportMode === 'day' ? (
                        <>
                          <td>{row.date}</td>
                          <td>
                            <span className={`badge ${row.status === 'Present' ? 'badge-present' : row.status === 'OD' ? 'badge-od' : 'badge-absent'}`}>
                              {row.status}
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{row.present_periods ?? 0} / {row.total_periods ?? 0}</td>
                          <td><strong>{row.percentage ?? 0}%</strong></td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== PROFILE TAB ====================
  if (activeTab === 'profile') {
    return (
      <ProfileTab
        title="Principal Profile Settings"
        idLabel="Principal ID"
        extraInfoRows={[
          { label: 'Authority Level', value: 'Institution Top-Most (Principal)' },
        ]}
      />
    );
  }

  return null;
};

export default PrincipalDashboard;
