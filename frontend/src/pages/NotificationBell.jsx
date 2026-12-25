import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import api from "../services/api";

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(() => {
    api.get("/notifications/").then(({ data }) => { setItems(data.results); setUnread(data.unread); }).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const markAll = async () => { await api.post("/notifications/read-all/"); load(); };

  return (
    <div className="relative">
      <button
        aria-label="Notifications"
        onClick={() => { setOpen(!open); if (!open) load(); }}
        className="topbar-icon-btn relative"
      >
        <Bell size={17} />
        {unread > 0 && (
          <span className="pill-count absolute -right-1 -top-1 !h-4 !min-w-4 !px-1 !text-[9px]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="popover absolute right-0 z-50 mt-2 w-80 max-w-[88vw] !p-0">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] px-3.5 py-2.5">
            <p className="eyebrow eyebrow--muted !text-[10px]">Notifications</p>
            <button onClick={markAll} className="link inline-flex items-center gap-1 !text-[11.5px] !font-medium no-underline hover:underline">
              <CheckCheck size={13} aria-hidden="true" />Mark all read
            </button>
          </div>
          <div className="max-h-80 divide-y divide-[var(--line-soft)] overflow-y-auto">
            {items.length === 0 && (
              <p className="px-3 py-7 text-center text-[12px] text-[var(--ink-muted)]">You're all caught up.</p>
            )}
            {items.map((item) => (
              <article key={item.id} className={`px-3.5 py-3 ${item.is_read ? "opacity-55" : ""}`}>
                <p className="text-[13px] font-medium text-[var(--ink)]">{item.title}</p>
                <p className="mt-0.5 text-[12px] leading-5 text-[var(--ink-soft)]">{item.message}</p>
                <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                  {new Date(item.created_at).toLocaleString()}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
