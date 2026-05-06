import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';

import { selectUser } from '../../features/auth/authSlice.js';
import Icon from './Icon.jsx';

const APPRENANT_ITEMS = [
  { to: '/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
  { to: '/library', icon: 'library', label: 'Bibliothèque' },
  { to: '/insights', icon: 'insights', label: 'Mes insights' },
  { to: '/chat', icon: 'chat', label: 'Chat IA' },
];

const ADMIN_ITEMS = [
  { to: '/admin', icon: 'admin', label: 'Vue admin' },
  { to: '/admin/courses', icon: 'courses', label: 'Formations' },
  { to: '/admin/analytics', icon: 'analytics', label: 'Analytics' },
  { to: '/admin/llm', icon: 'llm', label: 'Test LLM' },
];

const FOOTER_ITEMS = [
  { to: '/health', icon: 'health', label: 'Santé services' },
];

export default function Sidebar({ open, onClose }) {
  const user = useSelector(selectUser);
  const isAdmin = user?.role === 'admin';

  return (
    <>
      {/* Backdrop mobile */}
      {open && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le menu"
          className="lg:hidden fixed inset-0 bg-ink-900/50 z-30"
        />
      )}

      <aside
        className={[
          'fixed lg:static z-40 inset-y-0 left-0 w-64',
          'flex flex-col transition-transform duration-200',
          'bg-sidebar text-sidebar-foreground shadow-sidebar',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        {/* Brand */}
        <div className="h-16 flex items-center gap-2 px-5 border-b border-sidebar-border">
          <div className="w-9 h-9 rounded-md bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-bold shadow-xs">
            F
          </div>
          <div className="leading-tight">
            <p className="text-[15px] font-semibold text-white">Formation</p>
            <p className="text-[11px] text-sidebar-foreground/60 -mt-0.5">
              Maintenance
            </p>
          </div>
        </div>

        {/* Sections */}
        <nav
          data-sidebar="content"
          className="flex-1 overflow-y-auto py-4 px-3 space-y-6"
        >
          <NavSection title="Apprenant" items={APPRENANT_ITEMS} onNavigate={onClose} />
          {isAdmin && (
            <NavSection
              title="Administration"
              items={ADMIN_ITEMS}
              onNavigate={onClose}
            />
          )}
          <NavSection title="Système" items={FOOTER_ITEMS} onNavigate={onClose} />
        </nav>

        {/* Footer user */}
        <div className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-3 py-2 rounded-md">
            <Avatar user={user} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-sidebar-foreground/60 truncate">
                {user?.jobTitle || user?.role}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function NavSection({ title, items, onNavigate }) {
  return (
    <div>
      <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">
        {title}
      </p>
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.to === '/admin'}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition',
                  isActive
                    ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-xs'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-white',
                ].join(' ')
              }
            >
              <Icon name={it.icon} size={18} />
              <span className="flex-1 truncate">{it.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Avatar({ user }) {
  const initials =
    `${user?.firstName?.[0] || ''}${user?.lastName?.[0] || ''}`.toUpperCase() || '?';
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-sm font-semibold shrink-0 shadow-xs">
      {initials}
    </div>
  );
}
