import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiHome,
  FiBarChart2,
  FiUsers,
  FiUploadCloud,
  FiClock,
  FiLogOut,
  FiActivity,
  FiSettings,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import DarkModeToggle from './DarkModeToggle';

const adminLinks = [
  { to: '/admin/dashboard', icon: FiBarChart2, label: 'Analytics' },
];

const clientLinks = (clientId) => [
  { to: `/client/${clientId}/dashboard`, icon: FiActivity, label: 'Training' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const links = isAdmin ? adminLinks : clientLinks(user?.clientId || 1);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <motion.aside
      initial={{ x: -260 }}
      animate={{ x: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className="fixed left-0 top-0 z-40 flex h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white"
    >
      {/* Logo */}
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-highlight-500 text-lg font-bold">
          FS
        </div>
        <div>
          <h1 className="text-base font-bold font-display tracking-tight">FedSentiment</h1>
          <p className="text-[11px] text-slate-400">
            {isAdmin ? 'Admin Console' : 'Client Portal'}
          </p>
        </div>
      </div>

      {/* User Info */}
      <div className="border-b border-white/5 px-6 py-4">
        <div className="flex items-center gap-3">
          <img
            src={user?.picture || 'https://api.dicebear.com/7.x/avataaars/svg?seed=default'}
            alt={user?.name}
            className="h-9 w-9 rounded-full ring-2 ring-accent-500/40"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Navigation
        </p>
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : 'text-slate-300 hover:text-white'}`
            }
          >
            <link.icon className="text-lg" />
            {link.label}
          </NavLink>
        ))}

        <NavLink
          to="/"
          className="sidebar-link text-slate-300 hover:text-white"
        >
          <FiHome className="text-lg" />
          Home
        </NavLink>
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 px-3 py-4 space-y-2">
        <div className="flex items-center justify-between px-4">
          <span className="text-xs text-slate-400">Theme</span>
          <DarkModeToggle />
        </div>
        <button
          onClick={handleLogout}
          className="sidebar-link w-full text-red-400 hover:bg-red-500/10 hover:text-red-300"
        >
          <FiLogOut className="text-lg" />
          Sign Out
        </button>
      </div>
    </motion.aside>
  );
}
