import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { motion, AnimatePresence } from 'framer-motion';
import { FiArrowLeft, FiShield, FiUsers } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { fetchConfig } from '../services/api';
import ParticleBackground from '../components/ParticleBackground';
import DarkModeToggle from '../components/DarkModeToggle';

export default function Login() {
  const { role } = useParams(); // 'admin' or 'client'
  const isAdmin = role === 'admin';
  const navigate = useNavigate();
  const { loginWithGoogle, loginDemo, isGoogleConfigured } = useAuth();
  const [step, setStep] = useState('auth');
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [error, setError] = useState('');
  const [orgs, setOrgs] = useState([]);

  useEffect(() => {
    fetchConfig().then((cfg) => {
      if (cfg?.client_orgs?.length) setOrgs(cfg.client_orgs);
    }).catch(() => {});
  }, []);

  const handleGoogleSuccess = (credentialResponse) => {
    if (isAdmin) {
      const user = loginWithGoogle(credentialResponse, 'admin');
      if (user) navigate('/admin/dashboard');
      else setError('Login failed. Try again.');
    } else {
      // Client needs to select organization
      window.__googleCred = credentialResponse;
      setStep('select-org');
    }
  };

  const handleOrgSelect = (orgId) => {
    setSelectedOrg(orgId);
    if (window.__googleCred) {
      const user = loginWithGoogle(window.__googleCred, 'client', orgId);
      delete window.__googleCred;
      if (user) navigate(`/client/${orgId}/dashboard`);
    } else {
      // Demo mode
      loginDemo('client', orgId);
      navigate(`/client/${orgId}/dashboard`);
    }
  };

  const handleDemoLogin = () => {
    if (isAdmin) {
      loginDemo('admin');
      navigate('/admin/dashboard');
    } else {
      setStep('select-org');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <ParticleBackground particleCount={40} />
      </div>
      <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-accent-500/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-20 -right-40 h-[500px] w-[500px] rounded-full bg-highlight-500/15 blur-[120px]" />

      {/* Top bar */}
      <div className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-6 py-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-accent-500 dark:text-slate-400"
        >
          <FiArrowLeft /> Back to Home
        </Link>
        <DarkModeToggle />
      </div>

      {/* Card */}
      <AnimatePresence mode="wait">
        {step === 'auth' ? (
          <motion.div
            key="auth"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.97 }}
            transition={{ duration: 0.4 }}
            className="relative z-10 w-full max-w-md px-4"
          >
            <div className="glass-card p-8 sm:p-10">
              {/* Header */}
              <div className="mb-8 text-center">
                <div
                  className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-2xl text-white shadow-lg ${
                    isAdmin
                      ? 'bg-gradient-to-br from-highlight-500 to-accent-500 shadow-highlight-500/20'
                      : 'bg-gradient-to-br from-accent-500 to-blue-500 shadow-accent-500/20'
                  }`}
                >
                  {isAdmin ? <FiShield /> : <FiUsers />}
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {isAdmin ? 'Admin Login' : 'Client Login'}
                </h1>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {isAdmin
                    ? 'Access the analytics dashboard and manage the federation'
                    : 'Join the federation and train your local model'}
                </p>
              </div>

              {/* Google OAuth */}
              {isGoogleConfigured && (
                <div className="mb-4">
                  <div className="flex justify-center">
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={() => setError('Google login failed')}
                      theme="filled_blue"
                      size="large"
                      width="320"
                      text="continue_with"
                      shape="pill"
                    />
                  </div>
                </div>
              )}

              {/* Divider */}
              {isGoogleConfigured && (
                <div className="my-6 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  <span className="text-xs text-slate-400">or</span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                </div>
              )}

              {/* Demo Login */}
              <button
                onClick={handleDemoLogin}
                className="btn-primary w-full text-center"
              >
                {isGoogleConfigured ? 'Continue with Demo Account' : 'Continue with Demo Account'}
              </button>

              {!isGoogleConfigured && (
                <p className="mt-4 rounded-lg bg-amber-500/10 p-3 text-center text-xs text-amber-600 dark:text-amber-400">
                  Google OAuth not configured. Set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in{' '}
                  <code className="font-mono">.env</code> to enable Google Sign-In.
                </p>
              )}

              {error && (
                <p className="mt-4 text-center text-sm text-red-500">{error}</p>
              )}

              {/* Switch role */}
              <p className="mt-6 text-center text-sm text-slate-400">
                {isAdmin ? 'Not an admin?' : 'Are you an admin?'}{' '}
                <Link
                  to={isAdmin ? '/login/client' : '/login/admin'}
                  className="font-medium text-accent-500 transition hover:text-accent-400"
                >
                  {isAdmin ? 'Client Login' : 'Admin Login'}
                </Link>
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="select-org"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.97 }}
            transition={{ duration: 0.4 }}
            className="relative z-10 w-full max-w-lg px-4"
          >
            <div className="glass-card p-8 sm:p-10">
              <div className="mb-6 text-center">
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Select Your Organization
                </h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Choose the organization you belong to
                </p>
              </div>

              <div className="space-y-3">
                {orgs.length > 0 ? orgs.map((org) => (
                  <motion.button
                    key={org.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleOrgSelect(org.id)}
                    className="flex w-full items-center gap-4 rounded-xl border border-slate-200 p-4 text-left transition-all hover:border-accent-500/40 hover:bg-accent-500/5 dark:border-slate-700 dark:hover:border-accent-500/40 dark:hover:bg-accent-500/10"
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: org.color + '20', color: org.color }}
                    >
                      {org.icon}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white">
                        {org.name}
                      </p>
                      <p className="text-xs text-slate-400">{org.city}</p>
                    </div>
                    <FiArrowLeft className="rotate-180 text-slate-400" />
                  </motion.button>
                )) : (
                  <p className="py-4 text-center text-sm text-slate-400">Loading organizations...</p>
                )}
              </div>

              <button
                onClick={() => setStep('auth')}
                className="mt-6 flex w-full items-center justify-center gap-2 text-sm text-slate-400 transition hover:text-accent-500"
              >
                <FiArrowLeft /> Back to login
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
