import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { User } from 'lucide-react';

const ProfileTab = ({ title = 'Profile Settings', idLabel = 'User ID', extraInfoRows = [] }) => {
  const { user, checkAuth } = useAuth();
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone_number || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [profilePhoto, setProfilePhoto] = useState(user?.profile_photo || '');
  const [profileMessage, setProfileMessage] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setEmail(user.email || '');
      setPhone(user.phone_number || '');
      setDob(user.dob || '');
      setProfilePhoto(user.profile_photo || '');
    }
  }, [user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMessage('');
    setPasswordMessage('');
    setPasswordError('');
    setPasswordSubmitting(true);

    try {
      await api.patch(`/api/users/${user.id}/`, {
        first_name: firstName,
        last_name: lastName,
        email,
        phone_number: phone,
        dob: dob || null,
        profile_photo: profilePhoto || null,
      });

      if (newPassword) {
        if (newPassword !== confirmPassword) {
          setPasswordError('New passwords do not match.');
          setPasswordSubmitting(false);
          return;
        }
        await api.post(`/api/users/${user.id}/change_password/`, {
          current_password: currentPassword,
          new_password: newPassword,
        });
        setPasswordMessage('Password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }

      await checkAuth();
      setProfileMessage('Profile updated successfully.');
      setProfileEditMode(false);
    } catch (err) {
      const msg = err.message || 'Error updating profile.';
      if (newPassword && msg.toLowerCase().includes('password')) {
        setPasswordError(msg);
      } else {
        setProfileMessage(`Error: ${msg}`);
      }
    } finally {
      setPasswordSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div>
      <div className="header">
        <h1>{title}</h1>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '28px' }}>
          {user.profile_photo ? (
            <img
              src={user.profile_photo}
              alt="Profile"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid var(--accent-primary)',
              }}
            />
          ) : (
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--accent-light)',
                color: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <User size={32} />
            </div>
          )}
          <div>
            <h2 style={{ fontSize: '20px' }}>
              {user.first_name || user.username} {user.last_name || ''}
            </h2>
            <span className="badge badge-present" style={{ marginTop: '4px' }}>
              {idLabel}: {user.username}
            </span>
          </div>
        </div>

        {!profileEditMode ? (
          <div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '14px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                <div style={{ width: '170px', color: 'var(--text-muted)' }}>Email</div>
                <div>{user.email || '-'}</div>
              </div>
              <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                <div style={{ width: '170px', color: 'var(--text-muted)' }}>Phone Number</div>
                <div>{user.phone_number || '-'}</div>
              </div>
              <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                <div style={{ width: '170px', color: 'var(--text-muted)' }}>Date of Birth</div>
                <div>{user.dob || '-'}</div>
              </div>
              {extraInfoRows.map((row) => (
                <div key={row.label} style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <div style={{ width: '170px', color: 'var(--text-muted)' }}>{row.label}</div>
                  <div>{row.value}</div>
                </div>
              ))}
            </div>
            <button className="btn btn-primary" onClick={() => setProfileEditMode(true)}>
              Edit Details
            </button>
          </div>
        ) : (
          <form onSubmit={handleUpdateProfile}>
            {profileMessage && (
              <div
                style={{
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '16px',
                  fontSize: '14px',
                  color: profileMessage.includes('Error') ? 'var(--danger)' : 'var(--success)',
                  backgroundColor: profileMessage.includes('Error') ? 'var(--danger-light)' : 'var(--success-light)',
                }}
              >
                {profileMessage}
              </div>
            )}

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

            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input type="text" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Date of Birth</label>
              <input type="date" className="input" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Profile Photo</label>
              <input
                type="file"
                className="input"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => setProfilePhoto(reader.result);
                    reader.readAsDataURL(file);
                  }
                }}
              />
              {profilePhoto && (
                <div style={{ marginTop: '10px' }}>
                  <img
                    src={profilePhoto}
                    alt="Preview"
                    style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border-color)' }}
                  />
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>Change Password (Optional)</h3>

              {passwordMessage && (
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '14px', color: 'var(--success)', backgroundColor: 'var(--success-light)' }}>
                  {passwordMessage}
                </div>
              )}
              {passwordError && (
                <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '14px', color: 'var(--danger)', backgroundColor: 'var(--danger-light)' }}>
                  {passwordError}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password to make changes"
                  required={newPassword.length > 0}
                />
              </div>

              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Confirm New Password</label>
                <input
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="submit" className="btn btn-primary" disabled={passwordSubmitting}>
                {passwordSubmitting ? 'Updating...' : 'Update Profile Settings'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setProfileEditMode(false);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setPasswordMessage('');
                  setPasswordError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ProfileTab;
