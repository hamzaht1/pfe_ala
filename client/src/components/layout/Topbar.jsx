import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';

import { logoutUser, selectUser } from '../../features/auth/authSlice.js';
import { useTheme } from '../../lib/useTheme.js';
import NotificationBell from '../NotificationBell.jsx';
import Icon from './Icon.jsx';

const ROLE_LABEL = {
  admin: 'Administrateur',
  manager: 'Manager',
  apprenant: 'Apprenant',
};

export default function Topbar({ onMenuClick }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const [theme, setTheme] = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', onClick);
      return () => document.removeEventListener('mousedown', onClick);
    }
    return undefined;
  }, [menuOpen]);

  function handleSearch(e) {
    e.preventDefault();
    const value = new FormData(e.target).get('q')?.toString().trim();
    if (value) {
      navigate(`/library?q=${encodeURIComponent(value)}`);
      e.target.reset();
    }
  }

  return (
    <header className="sticky top-0 z-20 bg-card/80 backdrop-blur-md border-b border-ink-200 shadow-topbar">
      <div className="h-16 px-4 sm:px-6 flex items-center gap-3">
        {/* Mobile: hamburger */}
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden w-9 h-9 rounded-md hover:bg-ink-100 flex items-center justify-center text-ink-700"
          aria-label="Ouvrir le menu"
        >
          <Icon name="menu" />
        </button>

        {/* Search */}
        <form onSubmit={handleSearch} className="flex-1 max-w-lg">
          <label className="relative block">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
              <Icon name="search" size={18} />
            </span>
            <input
              name="q"
              type="search"
              placeholder="Rechercher une formation…"
              className="w-full pl-10 pr-3 py-2 text-sm bg-ink-50 hover:bg-card border border-transparent hover:border-ink-200 focus:bg-card focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 rounded-md outline-none transition text-ink-800"
            />
          </label>
        </form>

        <div className="ml-auto flex items-center gap-1">
          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-9 h-9 rounded-full hover:bg-ink-100 flex items-center justify-center text-ink-600 hover:text-brand-500 transition"
            aria-label={theme === 'dark' ? 'Passer en clair' : 'Passer en sombre'}
            title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>

          <NotificationBell />

          {/* User menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full hover:bg-ink-100 transition"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <UserAvatar user={user} />
              <div className="hidden md:block text-left">
                <p className="text-sm font-medium text-ink-800 leading-tight">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-[11px] text-ink-400 leading-tight">
                  {ROLE_LABEL[user?.role] || user?.role}
                </p>
              </div>
              <Icon name="chevronDown" size={16} className="text-ink-400" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 card overflow-hidden"
              >
                <div className="p-4 border-b border-ink-200 bg-ink-50">
                  <p className="text-sm font-semibold text-ink-800">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-xs text-ink-500 truncate">{user?.email}</p>
                </div>
                <ul className="py-1.5 text-sm">
                  <li>
                    <Link
                      to="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-ink-50 text-ink-700"
                    >
                      <Icon name="dashboard" size={16} />
                      Mon tableau de bord
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/insights"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-ink-50 text-ink-700"
                    >
                      <Icon name="insights" size={16} />
                      Mes insights
                    </Link>
                  </li>
                </ul>
                <div className="border-t border-ink-200">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      dispatch(logoutUser());
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-100"
                  >
                    <Icon name="logout" size={16} />
                    Se déconnecter
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function UserAvatar({ user }) {
  const initials =
    `${user?.firstName?.[0] || ''}${user?.lastName?.[0] || ''}`.toUpperCase() || '?';
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-sm font-semibold">
      {initials}
    </div>
  );
}
