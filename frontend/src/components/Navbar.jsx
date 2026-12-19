import { Link } from 'react-router-dom';
import { BrainCircuit, Menu, UserCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar({ onOpenSidebar }) {
  const { user, isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-800/80 bg-gradient-to-r from-[#060d1f] via-[#0b1633] to-[#11224d] text-white shadow-md">
      <div className="flex h-full items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {isAuthenticated && (
            <button
              type="button"
              onClick={onOpenSidebar}
              className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link to="/" className="flex items-center gap-3 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/25">
              <BrainCircuit className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                Interview<span className="text-blue-400">IQ</span>
              </span>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                AI Mock Interview & Evaluation
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/15"
            >
              <UserCircle2 className="h-4 w-4 text-blue-300" />
              <span className="hidden sm:inline">{user?.fullName}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
