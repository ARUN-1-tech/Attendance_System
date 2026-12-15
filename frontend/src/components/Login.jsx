import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import {
  LogIn, Lock, User, ShieldCheck, GraduationCap,
  CheckCircle2, Sparkles, Eye, EyeOff
} from 'lucide-react';

const Login = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inputsUnlocked, setInputsUnlocked] = useState(false);

  useEffect(() => {
    setUsername('');
    setPassword('');
    setInputsUnlocked(false);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100vw',
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        overflowY: 'auto',
        backgroundColor: '#F8FAFC',
        backgroundImage: 'radial-gradient(rgba(203, 213, 225, 0.24) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '20px 24px',
      }}
    >
      {/* Ambient Floating Pastel & Indigo Mesh Orbs */}
      <div
        style={{
          position: 'fixed',
          top: '-12%',
          left: '-6%',
          width: '460px',
          height: '460px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(254, 249, 238, 0.95) 0%, rgba(79, 70, 229, 0.14) 45%, transparent 72%)',
          filter: 'blur(70px)',
          animation: 'loginOrbFloat 9s ease-in-out infinite',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'fixed',
          top: '-8%',
          right: '-8%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(239, 246, 255, 0.95) 0%, rgba(2, 132, 199, 0.14) 45%, transparent 72%)',
          filter: 'blur(75px)',
          animation: 'loginOrbFloat 11s ease-in-out infinite reverse',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'fixed',
          bottom: '-15%',
          left: '30%',
          width: '520px',
          height: '520px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245, 243, 255, 0.95) 0%, rgba(124, 58, 237, 0.12) 45%, transparent 72%)',
          filter: 'blur(80px)',
          animation: 'loginOrbFloat 13s ease-in-out infinite',
          pointerEvents: 'none',
        }}
      />

      {/* Top Floating Glass Capsule Header */}
      <header
        className="login-stagger-1"
        style={{
          position: 'relative',
          zIndex: 2,
          maxWidth: '1040px',
          width: '100%',
          margin: '0 auto',
          padding: '12px 22px',
          borderRadius: '9999px',
          backgroundColor: 'rgba(255, 255, 255, 0.85)',
          backdropFilter: 'blur(18px) saturate(180%)',
          WebkitBackdropFilter: 'blur(18px) saturate(180%)',
          border: '1px solid rgba(15, 23, 42, 0.06)',
          borderTop: '1px solid #FFFFFF',
          boxShadow: '0 12px 32px -8px rgba(15, 23, 42, 0.06), 0 4px 10px -2px rgba(15, 23, 42, 0.03)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
              color: '#FFFFFF',
              fontWeight: '900',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 16px -4px rgba(79, 70, 229, 0.35)',
              letterSpacing: '-0.03em',
            }}
          >
            NGP
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A', letterSpacing: '-0.02em', lineHeight: '1.2' }}>
              Dr. NGP Institute of Technology
            </div>
            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>
              Autonomous Campus Attendance & ERP
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', color: '#64748B', fontWeight: '600' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <CheckCircle2 size={14} style={{ color: '#059669' }} />
            AICTE Approved
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <GraduationCap size={14} style={{ color: '#4F46E5' }} />
            Anna Univ Affiliated
          </span>
        </div>
      </header>

      {/* Center Stage: Frosted Glass Bento Sign-In Card */}
      <main
        style={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 0',
        }}
      >
        <div
          className="card login-card-animated"
          style={{
            width: '100%',
            maxWidth: '450px',
            padding: '40px 36px',
            borderRadius: '26px',
            backgroundColor: 'rgba(255, 255, 255, 0.84)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid rgba(15, 23, 42, 0.06)',
            borderTop: '1px solid #FFFFFF',
            boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.10), 0 8px 20px -4px rgba(79, 70, 229, 0.08)',
          }}
        >
          <div className="login-stagger-1" style={{ textAlign: 'center', marginBottom: '28px' }}>
            <span
              className="ngp-header-badge"
              style={{
                marginBottom: '14px',
                display: 'inline-flex',
                animation: 'antigravityFloat 6s ease-in-out infinite',
              }}
            >
              <ShieldCheck size={13} style={{ color: '#D97706' }} />
              Official ERP Portal
            </span>
            <h1
              style={{
                fontSize: '28px',
                fontWeight: '800',
                color: '#0F172A',
                marginBottom: '6px',
                letterSpacing: '-0.02em',
              }}
            >
              Welcome Back
            </h1>
            <p style={{ color: '#64748B', fontSize: '13.5px', fontWeight: '500', lineHeight: '1.5' }}>
              Sign in to access Student, Faculty, HOD, Dean & Principal Dashboards
            </p>
          </div>

          {error && (
            <div
              style={{
                backgroundColor: '#FFF1F2',
                color: '#E11D48',
                padding: '12px 16px',
                borderRadius: '12px',
                fontSize: '13px',
                fontWeight: '600',
                marginBottom: '20px',
                border: '1px solid #FECDD3',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off">
            <div className="form-group login-stagger-2" style={{ marginBottom: '18px' }}>
              <label className="form-label" htmlFor="username" style={{ fontSize: '13px', fontWeight: '700', color: '#1E293B' }}>
                Username / Register No
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                  }}
                />
                <input
                  id="username"
                  name="erp_login_user"
                  type="text"
                  className="input"
                  style={{ paddingLeft: '44px', height: '48px', fontSize: '14px', borderRadius: '14px' }}
                  placeholder="Enter Username or Register No"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onFocus={() => setInputsUnlocked(true)}
                  readOnly={!inputsUnlocked}
                  autoComplete="off"
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="form-group login-stagger-3" style={{ marginBottom: '26px' }}>
              <label className="form-label" htmlFor="password" style={{ fontSize: '13px', fontWeight: '700', color: '#1E293B' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                  }}
                />
                <input
                  id="password"
                  name="erp_login_pass"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingLeft: '44px', paddingRight: '44px', height: '48px', fontSize: '14px', borderRadius: '14px' }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setInputsUnlocked(true)}
                  readOnly={!inputsUnlocked}
                  autoComplete="new-password"
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94A3B8',
                    cursor: 'pointer',
                    padding: '4px',
                  }}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary login-stagger-4"
              style={{
                width: '100%',
                height: '50px',
                fontSize: '15px',
                fontWeight: '700',
                borderRadius: '9999px',
              }}
              disabled={submitting}
            >
              {submitting ? (
                'Authenticating...'
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <LogIn size={17} />
                </>
              )}
            </button>
          </form>

          <div
            className="login-stagger-4"
            style={{
              marginTop: '26px',
              paddingTop: '18px',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              flexWrap: 'wrap',
              fontSize: '11.5px',
              color: '#64748B',
              fontWeight: '600',
            }}
          >
            <Sparkles size={13} style={{ color: '#4F46E5' }} />
            <span>Smart Attendance · Real-Time Analytics · Role-Based Access</span>
          </div>
        </div>
      </main>

      {/* Subtle Bottom Copyright */}
      <footer
        style={{
          position: 'relative',
          zIndex: 2,
          textAlign: 'center',
          fontSize: '12px',
          color: '#94A3B8',
          fontWeight: '500',
        }}
      >
        Dr. NGP Institute of Technology · Coimbatore · Autonomous Campus ERP
      </footer>
    </div>
  );
};

export default Login;
