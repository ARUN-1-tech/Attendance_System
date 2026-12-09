import React, { useState, useEffect, Component } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import Sidebar from './components/Sidebar';
import Login from './components/Login';
import StudentDashboard from './components/StudentDashboard';
import StaffDashboard from './components/StaffDashboard';
import HODDashboard from './components/HODDashboard';
import DeanDashboard from './components/DeanDashboard';
import PrincipalDashboard from './components/PrincipalDashboard';
import { Menu, ShieldAlert, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from './api';
import './App.css';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Portal Error Boundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: 'var(--bg-primary)',
          padding: '24px'
        }}>
          <div className="card" style={{ maxWidth: '480px', width: '100%', padding: '36px', textAlign: 'center' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '16px',
              backgroundColor: 'var(--danger-light)', color: 'var(--danger)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px auto'
            }}>
              <ShieldAlert size={28} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '8px' }}>
              Portal Refresh Notice
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', lineHeight: '1.6' }}>
              The portal session experienced a temporary network state reset. Please click below to refresh and reload your session.
            </p>
            <button 
              className="btn btn-primary"
              style={{ width: '100%', height: '44px', fontWeight: '700' }}
              onClick={() => window.location.reload()}
            >
              <RefreshCw size={18} />
              <span>Reload ERP Portal</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MainPortal = () => {
  const { user, loading, checkAuth } = useAuth();
  const [activeTab, setActiveTabState] = useState('dashboard');
  const [transitionClass, setTransitionClass] = useState('page-transition-in');
  const [mobileOpen, setMobileOpen] = useState(false);

  const setActiveTab = (nextTab) => {
    if (nextTab === activeTab) return;
    setTransitionClass('page-transition-out');
    setTimeout(() => {
      setActiveTabState(nextTab);
      setTransitionClass('page-transition-in');
    }, 140);
  };

  // Reset tab to default when user changes/logs out
  useEffect(() => {
    setActiveTabState('dashboard');
    setTransitionClass('page-transition-in');
  }, [user?.username]);

  // Poll auth details every 15 seconds for students to update logout availability dynamically
  useEffect(() => {
    if (user && user.role === 'student') {
      const interval = setInterval(() => {
        checkAuth();
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [user?.username, user?.role, checkAuth]);

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        color: '#0F172A',
        flexDirection: 'column',
        gap: '28px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Ambient Liquid Mesh Glow */}
        <div style={{
          position: 'absolute',
          width: '340px',
          height: '340px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(79, 70, 229, 0.14) 0%, rgba(124, 58, 237, 0.08) 45%, transparent 70%)',
          filter: 'blur(40px)',
          animation: 'loginOrbFloat 6s ease-in-out infinite',
          pointerEvents: 'none'
        }} />

        {/* Premium Liquid Morphing Orb */}
        <div style={{ position: 'relative', width: '104px', height: '104px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* Outer Liquid Ripple */}
          <div style={{
            position: 'absolute',
            inset: '-8px',
            borderRadius: '50%',
            border: '2px solid rgba(79, 70, 229, 0.25)',
            animation: 'liquidRipple 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite'
          }} />

          {/* Morphing Frosted Liquid Vessel */}
          <div style={{
            position: 'relative',
            width: '96px',
            height: '96px',
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            border: '2px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 16px 36px -8px rgba(79, 70, 229, 0.28), inset 0 2px 8px rgba(255, 255, 255, 0.9)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'liquidMorph 5.5s ease-in-out infinite'
          }}>
            {/* Animated Liquid Wave Layer 1 */}
            <div style={{
              position: 'absolute',
              bottom: '-45%',
              left: '-50%',
              width: '200%',
              height: '110%',
              borderRadius: '38%',
              background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.85) 0%, rgba(124, 58, 237, 0.85) 100%)',
              animation: 'liquidWaveSlide 4s linear infinite'
            }} />
            {/* Animated Liquid Wave Layer 2 */}
            <div style={{
              position: 'absolute',
              bottom: '-52%',
              left: '-45%',
              width: '200%',
              height: '110%',
              borderRadius: '42%',
              background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.55) 0%, rgba(79, 70, 229, 0.65) 100%)',
              animation: 'liquidWaveSlide 6s linear infinite reverse'
            }} />

            {/* Center Floating NGP Emblem */}
            <div style={{
              position: 'relative',
              zIndex: 2,
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.94)',
              color: '#4F46E5',
              fontWeight: '900',
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.14)',
              letterSpacing: '-0.03em'
            }}>
              NGP
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
          <div style={{ fontSize: '18px', fontWeight: '800', color: '#0F172A', letterSpacing: '-0.02em', marginBottom: '4px' }}>
            Dr. NGP Institute of Technology
          </div>
          <span style={{ fontSize: '13px', fontWeight: '600', color: '#64748B' }}>
            Preparing Your Workspace...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-transition-in">
        <Login />
      </div>
    );
  }

  const renderDashboard = () => {
    switch (user.role) {
      case 'student':
        return <StudentDashboard activeTab={activeTab} />;
      case 'staff':
        return <StaffDashboard activeTab={activeTab} />;
      case 'hod':
        return <HODDashboard activeTab={activeTab} setActiveTab={setActiveTab} />;
      case 'dean':
        return <DeanDashboard activeTab={activeTab} setActiveTab={setActiveTab} />;
      case 'principal':
        return <PrincipalDashboard activeTab={activeTab} setActiveTab={setActiveTab} />;
      case 'admin':
        return (
          <div style={{ maxWidth: '680px', marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: '10px',
                  backgroundColor: 'rgba(11, 37, 69, 0.1)', color: 'var(--ngp-blue)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <ShieldAlert size={24} />
                </div>
                <div>
                  <h1 style={{ fontSize: '22px', fontWeight: '800', color: 'var(--ngp-navy-header)' }}>System Administrator Control Panel</h1>
                  <span className="ngp-header-badge">Dr. NGP IT ERP Administration</span>
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '14px', lineHeight: '1.6' }}>
                Welcome, Administrator. Use the system management panel below to set up initial Departments, create HODs, or manage master system entities.
              </p>
              
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <a 
                  href={`${api.baseUrl}/adminpanel/dashboard/`} 
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 20px', fontWeight: '700' }}
                >
                  <span>Launch Management Panel (Departments & HODs)</span>
                  <ExternalLink size={18} />
                </a>

                <a 
                  href={`${api.baseUrl}/admin/`} 
                  target="_blank" 
                  rel="noreferrer" 
                  className="btn btn-secondary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 20px', fontWeight: '700' }}
                >
                  <span>Launch Django Admin Console</span>
                  <ExternalLink size={18} />
                </a>
              </div>
            </div>
          </div>
        );
      default:
        return <div style={{ padding: '24px', fontWeight: '600' }}>Unauthorized role: {user.role}</div>;
    }
  };

  return (
    <div className="app-container">
      {user && (
        <button 
          className="mobile-sidebar-toggle"
          onClick={() => setMobileOpen(!mobileOpen)}
          style={{
            position: 'fixed',
            top: '14px',
            left: '14px',
            zIndex: 1000,
            display: 'none',
            padding: '10px',
            borderRadius: '8px',
            backgroundColor: 'var(--ngp-blue)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            color: '#FFFFFF',
            cursor: 'pointer',
            boxShadow: 'var(--shadow-md)',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Menu size={20} />
        </button>
      )}
      {user && mobileOpen && (
        <div 
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        mobileOpen={mobileOpen} 
        setMobileOpen={setMobileOpen} 
      />
      <main className="main-content">
        <div key={`${user.role}-${activeTab}`} className={transitionClass}>
          {renderDashboard()}
        </div>
      </main>
    </div>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainPortal />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
