import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  selectNotifications,
  selectUnreadCount,
} from '../features/notifications/notificationsSlice.js';

const POLL_INTERVAL_MS = 30_000;

const TYPE_ICON = {
  review_due: '🔁',
  course_new: '🆕',
  quiz_done: '✅',
  badge: '🏆',
};

function formatRelative(iso) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  return `il y a ${d} j`;
}

export default function NotificationBell() {
  const dispatch = useDispatch();
  const items = useSelector(selectNotifications);
  const unread = useSelector(selectUnreadCount);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Poll unread count + initial list
  useEffect(() => {
    dispatch(fetchUnreadCount());
    dispatch(fetchNotifications({ limit: 20 }));
    const id = setInterval(() => {
      dispatch(fetchUnreadCount());
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [dispatch]);

  // Refetch on open (most recent)
  useEffect(() => {
    if (open) dispatch(fetchNotifications({ limit: 20 }));
  }, [open, dispatch]);

  // Click outside to close
  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', onClick);
      return () => document.removeEventListener('mousedown', onClick);
    }
    return undefined;
  }, [open]);

  function handleClick(notif) {
    if (!notif.readAt) dispatch(markNotificationRead(notif._id));
    if (notif.link) setOpen(false);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center"
        aria-label={`${unread} notifications non lues`}
      >
        <span className="text-lg" aria-hidden>
          🔔
        </span>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-card border border-ink-200 rounded-md shadow-card-hover z-20 max-h-[70vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between p-3 border-b border-ink-200">
            <p className="font-semibold text-sm text-ink-800">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => dispatch(markAllNotificationsRead())}
                className="text-xs text-brand-600 hover:underline"
              >
                Tout marquer lu
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1">
            {items.length === 0 && (
              <p className="p-4 text-sm text-ink-500 text-center">
                Aucune notification.
              </p>
            )}
            {items.map((n) => {
              const inner = (
                <div className="flex gap-2">
                  <span className="text-xl" aria-hidden>
                    {TYPE_ICON[n.type] || '•'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm leading-snug ${
                        n.readAt ? 'text-ink-600' : 'font-semibold text-ink-800'
                      }`}
                    >
                      {n.title}
                    </p>
                    {n.body && (
                      <p className="text-xs text-ink-500 leading-snug mt-0.5">
                        {n.body}
                      </p>
                    )}
                    <p className="text-[10px] text-ink-400 mt-1">
                      {formatRelative(n.createdAt)}
                    </p>
                  </div>
                  {!n.readAt && (
                    <span className="w-2 h-2 bg-brand-500 rounded-full self-center" />
                  )}
                </div>
              );
              const className = `block px-3 py-2.5 border-b border-ink-100 last:border-0 hover:bg-ink-50 transition cursor-pointer text-left w-full`;
              if (n.link) {
                return (
                  <Link
                    key={n._id}
                    to={n.link}
                    className={className}
                    onClick={() => handleClick(n)}
                  >
                    {inner}
                  </Link>
                );
              }
              return (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleClick(n)}
                  className={className}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
