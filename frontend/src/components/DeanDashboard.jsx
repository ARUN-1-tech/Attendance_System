import React, { useState, useEffect } from 'react';
import { api, downloadFile } from '../api';
import { useAuth } from '../AuthContext';
import ProfileTab from './ProfileTab';
import {
  Plus, Edit, Trash2, ShieldCheck, Building2, X, KeyRound,
  Users, UserCheck, CheckSquare, ShieldAlert, Award, Eye, Download, ArrowLeft
} from 'lucide-react';

const DeanDashboard = ({ activeTab }) => {
  const { user, checkAuth } = useAuth();

  // Dashboard & Live Monitor states
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [morningClasses, setMorningClasses] = useState([]);
  const [monitorLoading, setMonitorLoading] = useState(false);
  const [deptFilter, setDeptFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [classGridData, setClassGridData] = useState(null);
  const [classGridLoading, setClassGridLoading] = useState(false);

  // Controlled HODs management states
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

  // Reports states
  const [classes, setClasses] = useState([]);
  const [reportDeptId, setReportDeptId] = useState('');
  const [reportClassId, setReportClassId] = useState('');
  const [reportMode, setReportMode] = useState('day');
  const [reportFromDate, setReportFromDate] = useState(new Date().toISOString().substring(0, 10));
  const [reportToDate, setReportToDate] = useState(new Date().toISOString().substring(0, 10));
  const [reportData, setReportData] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  const fetchDeanOverview = async (selectedDeptId = deptFilter) => {
    setStatsLoading(true);
    setMonitorLoading(true);
    setError('');
    try {
      const statsUrl = selectedDeptId
        ? `/api/hod/dashboard-stats/?department_id=${selectedDeptId}`
        : '/api/hod/dashboard-stats/';
      const morningUrl = selectedDeptId
        ? `/api/hod/morning-attendance/?department_id=${selectedDeptId}`
        : '/api/hod/morning-attendance/';
      const [statsRes, morningRes] = await Promise.all([
        api.get(statsUrl),
        api.get(morningUrl),
      ]);
      setStats(statsRes);
      setMorningClasses(Array.isArray(morningRes) ? morningRes : []);
    } catch (err) {
      setError(err.message || 'Failed to load Dean dashboard data.');
    } finally {
      setStatsLoading(false);
      setMonitorLoading(false);
    }
  };

  const fetchClassGrid = async (classId) => {
    setSelectedClassId(classId);
    setClassGridLoading(true);
    setError('');
    try {
      const data = await api.get(`/api/hod/morning-attendance/?class_id=${classId}`);
      setClassGridData(data);
    } catch (err) {
      setError(err.message || 'Failed to load live class grid.');
    } finally {
      setClassGridLoading(false);
    }
  };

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

  const fetchReportsMeta = async () => {
    try {
      const classesData = await api.get('/api/classes/');
      setClasses(Array.isArray(classesData) ? classesData : []);
    } catch (err) {
      setError(err.message || 'Failed to load classes for reports.');
    }
  };

  useEffect(() => {
    setError('');
    setSuccessMsg('');
    if (activeTab === 'dashboard') {
      setSelectedClassId(null);
      setClassGridData(null);
      fetchDeanOverview(deptFilter);
    } else if (activeTab === 'hods') {
      fetchHodsAndDepts();
    } else if (activeTab === 'reports') {
      fetchReportsMeta();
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
      if (password) payload.password = password;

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

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setReportsLoading(true);
    setError('');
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
      setError(err.message || 'Failed to generate report.');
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
      await downloadFile(`/api/attendance/reports/export-excel/?${params.toString()}`, 'Dean_Attendance_Report.xlsx');
    } catch (err) {
      setError(err.message || 'Failed to export Excel.');
    }
  };

  // ==================== DEAN DASHBOARD TAB ====================
  if (activeTab === 'dashboard') {
    if (selectedClassId && classGridData) {
      return (
        <div>
          <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={() => { setSelectedClassId(null); setClassGridData(null); }}>
                <ArrowLeft size={16} />
                <span>Back to Dean Overview</span>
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
              <div className="table-container">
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

    const managedDepts = user?.managed_departments || [];
    const deptStats = stats?.department_stats || [];
    const filteredClasses = morningClasses.filter((c) => {
      if (yearFilter && String(c.year) !== String(yearFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${c.class_name} ${c.section} ${c.department_name} ${c.advisor_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return (
      <div>
        <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1>Dean Executive Dashboard</h1>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Multi-department oversight across your controlled HODs and departments.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              const url = deptFilter
                ? `/api/hod/morning-status-excel/?department_id=${deptFilter}`
                : '/api/hod/morning-status-excel/';
              downloadFile(url, 'Dean_Morning_Status.xlsx');
            }}
          >
            <Download size={16} />
            <span>Export Morning Status</span>
          </button>
        </div>

        {error && (
          <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', marginBottom: '16px', fontSize: '14px' }}>
            {error}
          </div>
        )}

        {statsLoading ? (
          <div>Loading Dean overview...</div>
        ) : stats && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Top-Level Dean Oversight KPIs */}
            <div className="grid grid-cols-4">
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#F3E8FF', color: '#7C3AED' }}>
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_hods ?? (user?.managed_hods || []).length}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Controlled HODs</div>
                </div>
              </div>

              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#E0F2FE', color: '#0284C7' }}>
                  <Building2 size={22} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_departments ?? managedDepts.length}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Managed Departments</div>
                </div>
              </div>

              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                  <Users size={22} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Students ({stats.total_classes ?? 0} Classes)</div>
                </div>
              </div>

              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                  <UserCheck size={22} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700' }}>{stats.total_staff}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Managed Faculty</div>
                </div>
              </div>
            </div>

            {/* Today's Attendance Summary */}
            <div className="grid grid-cols-3">
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                  <CheckSquare size={24} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700', color: 'var(--success)' }}>{stats.present_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Present Today (Period 1)</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                  <ShieldAlert size={24} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700', color: 'var(--danger)' }}>{stats.absent_students}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Absent Today (Period 1)</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--warning-light)', color: 'var(--warning)' }}>
                  <Award size={24} />
                </div>
                <div>
                  <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: '700', color: 'var(--warning)' }}>{stats.od_students_today}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>On-Duty (OD) Today</div>
                </div>
              </div>
            </div>

            {/* Department-Wise Summary */}
            <div className="card">
              <h2 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px' }}>Managed Departments Overview</h2>
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Classes</th>
                      <th>Faculty</th>
                      <th>Students</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>OD</th>
                      <th style={{ textAlign: 'right' }}>Filter</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deptStats.length === 0 ? (
                      <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No departments assigned yet. Add an HOD under Manage HODs.</td></tr>
                    ) : deptStats.map((d) => (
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
                              const next = String(d.department_id) === String(deptFilter) ? '' : String(d.department_id);
                              setDeptFilter(next);
                              fetchDeanOverview(next);
                            }}
                          >
                            {String(d.department_id) === String(deptFilter) ? 'Show All' : 'Focus Dept'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Class-by-Class Live Monitor */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>Class Attendance Monitor</h2>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <select
                    className="input"
                    style={{ width: 'auto', minWidth: '170px' }}
                    value={deptFilter}
                    onChange={(e) => {
                      setDeptFilter(e.target.value);
                      fetchDeanOverview(e.target.value);
                    }}
                  >
                    <option value="">All Managed Depts</option>
                    {managedDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <select
                    className="input"
                    style={{ width: 'auto', minWidth: '120px' }}
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                  >
                    <option value="">All Years</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                  <input
                    type="text"
                    className="input"
                    style={{ width: '210px' }}
                    placeholder="Search class or advisor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {monitorLoading ? (
                <div style={{ padding: '24px' }}>Loading classes...</div>
              ) : (
                <div className="table-container">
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
                        <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No classes found.</td></tr>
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
        )}
      </div>
    );
  }

  // ==================== MANAGE HODS TAB ====================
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

        <div className="grid grid-cols-2" style={{ marginBottom: '20px' }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#F3E8FF', color: '#7C3AED' }}>
              <ShieldCheck size={22} />
            </div>
            <div>
              <div className="tabular-nums" style={{ fontSize: '22px', fontWeight: '700' }}>{hods.length}</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Controlled HODs</div>
            </div>
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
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
            <div className="table-container">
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
                      <td style={{ fontWeight: '600' }}>{`${h.first_name || ''} ${h.last_name || ''}`.trim() || h.username}</td>
                      <td><code>{h.username}</code></td>
                      <td><span className="badge badge-present">{h.department_name || 'Unassigned'}</span></td>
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
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '700' }}>{editingHod ? 'Edit HOD' : 'Add HOD Under Department'}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setFormOpen(false)}><X size={18} /></button>
              </div>
              <form onSubmit={handleSaveHod}>
                <div className="form-group">
                  <label className="form-label">Department *</label>
                  <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
                    <option value="">Select Department</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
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
          <div className="modal-overlay" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
            <div className="card" style={{ maxWidth: '400px', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '17px', fontWeight: '700' }}>Reset Password: {resetTarget.username}</h2>
                <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => setResetTarget(null)}><X size={18} /></button>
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

  // ==================== DEAN REPORTS TAB ====================
  if (activeTab === 'reports') {
    const managedDepts = user?.managed_departments || [];
    const filteredClasses = reportDeptId
      ? classes.filter((c) => String(c.department) === String(reportDeptId))
      : classes;

    return (
      <div>
        <div className="header">
          <h1>Dean Attendance Reports</h1>
        </div>
        {error && (
          <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', marginBottom: '16px', fontSize: '14px' }}>
            {error}
          </div>
        )}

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
              <label className="form-label">Managed Department</label>
              <select className="input" value={reportDeptId} onChange={(e) => { setReportDeptId(e.target.value); setReportClassId(''); }}>
                <option value="">All Managed Departments</option>
                {managedDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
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
            <div className="table-container">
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
                          <td><strong className="tabular-nums">{row.percentage ?? 0}%</strong></td>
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

  return null;
};

export default DeanDashboard;
