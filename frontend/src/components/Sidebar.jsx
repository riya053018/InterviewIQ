import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  FileUp,
  BarChart3,
  Target,
  Mic,
  History,
  TrendingUp,
  Map,
  Settings,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const SIDEBAR_LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/profile', label: 'My Profile', icon: User },
  { to: '/resume', label: 'Upload Resume', icon: FileUp },
  { to: '/resume-analysis', label: 'Resume Analysis', icon: BarChart3 },
  { to: '/job-matcher', label: 'Job Matcher', icon: Target },
  { to: '/interview/setup', label: 'Mock Interview', icon: Mic },
  { to: '/history', label: 'Interview History', icon: History },
  { to: '/analytics', label: 'Performance', icon: TrendingUp },
  { to: '/roadmap', label: 'Learning Roadmap', icon: Map },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ mobileOpen, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate('/login');
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#08122b] px-3 py-5 text-slate-300">
      <nav className="space-y-1" aria-label="Sidebar navigation">
        {SIDEBAR_LINKS.map(({ to, label, icon: Icon, end, comingSoon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => onClose?.()}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600/25 text-blue-300 ring-1 ring-blue-500/40'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </span>
            {comingSoon && (
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Soon
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 lg:block">
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onClose}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#08122b] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 text-white">
              <span className="text-base font-bold">
                Interview<span className="text-blue-400">IQ</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
          </aside>
        </div>
      )}
    </>
  );
}
