import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Shield,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import ModuleManager from "./ModuleManager";
import TimetableManager from "./TimetableManager";
import StudentPortal from "./StudentPortal";
import SubjectNotes from "./SubjectNotes";
import RecordedLectures from "./RecordedLectures";
import OperationsCenter from "./OperationsCenter";
import NotificationBell from "./NotificationBell";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, module: "overview" },
  { label: "Students", icon: GraduationCap, module: "students", group: "Campus" },
  { label: "Faculty", icon: Users, module: "faculty", group: "Campus" },
  { label: "Departments", icon: Building2, module: "departments", group: "Campus" },
  { label: "Academic years", icon: CalendarDays, module: "academic-years", group: "Academics" },
  { label: "Courses", icon: BookOpen, module: "courses", group: "Academics" },
  { label: "Semesters", icon: BookOpen, module: "semesters", group: "Academics" },
  { label: "Sections", icon: Users, module: "sections", group: "Academics" },
  { label: "Subjects", icon: BookOpen, module: "subjects", group: "Academics" },
  { label: "Classrooms & labs", icon: Building2, module: "classrooms", group: "Academics" },
  { label: "Teaching assignments", icon: Users, module: "teaching-assignments", group: "Academics" },
  { label: "Faculty availability", icon: CalendarDays, module: "faculty-availability", group: "Academics" },
  { label: "Exam schedules", icon: ClipboardList, module: "exam-schedules", group: "Academics" },
  { label: "AI smart timetable", icon: Sparkles, module: "timetable", group: "Operations" },
  { label: "Operations center", icon: Activity, module: "operations", group: "Operations" },
  { label: "Subject notes", icon: FileText, module: "subject-notes", group: "Operations" },
  { label: "Recorded lectures", icon: PlayCircle, module: "recorded-lectures", group: "Operations" },
  { label: "Previous question papers", icon: ClipboardList, module: "question-papers", group: "Operations" },
  { label: "Notices", icon: Bell, module: "notices", group: "Communication" },
  { label: "Events", icon: CalendarDays, module: "events", group: "Communication" },
  { label: "Assignments", icon: ClipboardList, module: "assignments", group: "Communication" },
  { label: "Fee structures", icon: FileText, module: "fee-structures", group: "Finance" },
  { label: "Fees / invoices", icon: FileText, module: "invoices", group: "Finance" },
  { label: "Payments", icon: FileText, module: "payments", group: "Finance" },
  { label: "Library books", icon: BookOpen, module: "books", group: "Campus life" },
  { label: "Book issues", icon: BookOpen, module: "book-issues", group: "Campus life" },
  { label: "Hostels", icon: Building2, module: "hostels", group: "Campus life" },
  { label: "Hostel rooms", icon: Building2, module: "hostel-rooms", group: "Campus life" },
  { label: "Hostel allocations", icon: Building2, module: "hostel-allocations", group: "Campus life" },
  { label: "Transport routes", icon: Activity, module: "transport-routes", group: "Campus life" },
  { label: "Vehicles", icon: Activity, module: "vehicles", group: "Campus life" },
  { label: "Student transport", icon: Activity, module: "student-transport", group: "Campus life" },
  { label: "Companies", icon: Users, module: "companies", group: "Careers" },
  { label: "Job postings", icon: ClipboardList, module: "job-postings", group: "Careers" },
  { label: "Applications", icon: ClipboardList, module: "placement-applications", group: "Careers" },
  { label: "AI assistant", icon: Sparkles, module: "ai", group: "Tools" },
];
const studentNavigation = [
  { label: "My dashboard", icon: LayoutDashboard, module: "overview" },
  { label: "Subject notes", icon: FileText, module: "subject-notes", group: "My campus" },
  { label: "Recorded lectures", icon: PlayCircle, module: "recorded-lectures", group: "My campus" },
  { label: "Previous question papers", icon: ClipboardList, module: "question-papers", group: "My campus" },
  { label: "Notices", icon: Bell, module: "notices", group: "My campus" },
  { label: "Events", icon: CalendarDays, module: "events", group: "My campus" },
];

function groupNavigation(items) {
  const groups = [];
  for (const item of items) {
    const name = item.group || "Workspace";
    let group = groups.find((entry) => entry.name === name);
    if (!group) {
      group = { name, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

function StatCard({ icon: Icon, label, value, note }) {
  return (
    <article className="stat-card">
      <span className="stat-icon"><Icon size={17} strokeWidth={1.75} /></span>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      <p className="stat-note">{note}</p>
    </article>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeModule, setActiveModule] = useState("overview");
  const [search, setSearch] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("campus.theme") || "light");
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("campus.theme", theme);
  }, [theme]);

  useEffect(() => {
    if (activeModule !== "overview" || user?.role === "student") return undefined;
    let active = true;
    api.get("/dashboard/summary/")
      .then(({ data }) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError("Dashboard data could not be loaded. Please refresh or contact your administrator.");
      });
    return () => { active = false; };
  }, [activeModule, user?.role]);

  const displayName = user?.full_name || user?.username || "Campus user";
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const chartData = summary ? [
    { name: "Students", total: summary.students },
    { name: "Faculty", total: summary.faculty },
    { name: "Departments", total: summary.departments },
  ] : [];
  const roleLabel = user?.role?.replaceAll("_", " ");
  const canManage = user?.is_staff || ["super_admin", "college_admin", "hod"].includes(user?.role);
  const canViewCampusRecords = user?.is_staff || ["super_admin", "college_admin", "hod", "faculty"].includes(user?.role);
  const isStudent = user?.role === "student";
  const visibleNavigation = isStudent ? studentNavigation : canViewCampusRecords ? navigation : navigation.slice(0, 1);
  const groupedNavigation = useMemo(() => groupNavigation(visibleNavigation), [visibleNavigation]);
  const activeTitle = [...navigation, ...studentNavigation].find((item) => item.module === activeModule)?.label || "Overview";
  const searchResults = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return visibleNavigation.filter((item) => item.label.toLowerCase().includes(term)).slice(0, 8);
  }, [search, visibleNavigation]);

  function openModule(module) {
    if (module === "ai") navigate("/ai");
    else setActiveModule(module);
    setSearch("");
    setMobileOpen(false);
  }

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const sidebar = (
    <aside className={`sidebar fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col transition-transform duration-300 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="sidebar-brand">
        <div className="flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>
            <span className="brand-wordmark">CampusMind</span>
            <span className="brand-sub">Campus operations</span>
          </span>
        </div>
        <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="btn-icon lg:hidden">
          <X size={18} />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="nav-scroll">
        {groupedNavigation.map((group) => (
          <div key={group.name}>
            <p className="nav-section-title">{group.name}</p>
            {group.items.map(({ label, icon: Icon, module }) => (
              <button
                key={module}
                onClick={() => openModule(module)}
                aria-current={activeModule === module ? "page" : undefined}
                className={`sidebar-nav-item ${activeModule === module ? "sidebar-nav-item--active" : ""}`}
              >
                <Icon size={15} strokeWidth={1.75} />
                {label}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-account">
        <div className="sidebar-account-card">
          <span className="sidebar-avatar">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-[var(--sidebar-ink)]">{displayName}</p>
            <p className="truncate font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--sidebar-muted)]">{roleLabel}</p>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="app-shell min-h-screen">
      {mobileOpen && (
        <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-black/50 lg:hidden" />
      )}
      {sidebar}

      <div className="lg:pl-[258px]">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-2">
            <button aria-label="Open navigation" onClick={() => setMobileOpen(true)} className="topbar-icon-btn lg:hidden">
              <Menu size={19} />
            </button>
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]" size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && searchResults[0]) openModule(searchResults[0].module);
                  if (event.key === "Escape") setSearch("");
                }}
                aria-label="Search workspace sections"
                className="topbar-search"
                placeholder="Search sections…"
              />
              {search.trim() && (
                <div role="listbox" className="popover absolute left-0 right-0 top-11 z-50 max-h-72 overflow-auto">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-2 text-[13px] text-[var(--ink-muted)]">No matching section</p>
                  ) : searchResults.map(({ label, icon: Icon, module }) => (
                    <button key={module} role="option" onClick={() => openModule(module)} className="popover-item">
                      <Icon size={15} strokeWidth={1.75} className="text-[var(--ink-muted)]" />
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="topbar-crumb truncate sm:hidden">
              <strong>{activeTitle}</strong>
            </p>
            <p className="topbar-crumb hidden md:block lg:ml-3">
              Workspace <span className="mx-1.5 text-[var(--ink-faint)]">/</span> <strong>{activeTitle}</strong>
            </p>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
              className="topbar-icon-btn"
            >
              {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <NotificationBell />
            <div className="relative">
              <button
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 rounded border border-transparent p-1.5 transition hover:border-[var(--line)] hover:bg-[var(--surface)]"
              >
                <span className="sidebar-avatar !border-[var(--line-strong)] !text-[var(--ink-soft)]">{initials}</span>
                <span className="hidden max-w-32 truncate text-[13px] font-medium sm:block">{displayName}</span>
                <ChevronDown size={14} className="hidden text-[var(--ink-faint)] sm:block" />
              </button>
              {profileOpen && (
                <div role="menu" className="popover absolute right-0 z-50 mt-2 w-56">
                  <p className="truncate border-b border-[var(--line-soft)] px-3 pb-2.5 pt-1.5 text-xs text-[var(--ink-muted)]">{user?.email}</p>
                  <div className="pt-1.5">
                    <button role="menuitem" onClick={() => { setProfileOpen(false); navigate("/security"); }} className="popover-item">
                      <Shield size={15} strokeWidth={1.75} />
                      Security {user?.two_factor_enabled ? "· on" : ""}
                    </button>
                    <button role="menuitem" onClick={logout} className="popover-item">
                      <LogOut size={15} strokeWidth={1.75} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content-wrap">
          {activeModule === "subject-notes" || activeModule === "question-papers" ? (
            <SubjectNotes kind={activeModule === "question-papers" ? "papers" : "notes"} user={user} canUpload={!isStudent && (user?.role === "faculty" || canManage)} />
          ) : activeModule === "recorded-lectures" ? (
            <RecordedLectures user={user} canManage={!isStudent && (user?.role === "faculty" || canManage)} />
          ) : isStudent ? (
            <StudentPortal />
          ) : activeModule === "operations" ? (
            <OperationsCenter canManage={canManage} />
          ) : activeModule === "timetable" ? (
            <TimetableManager canManage={canManage} />
          ) : activeModule !== "overview" ? (
            <ModuleManager key={activeModule} moduleKey={activeModule} canManage={canManage} />
          ) : (
            <>
              <header className="page-head">
                <div>
                  <span className="page-head__rule" aria-hidden="true" />
                  <p className="eyebrow">Campus operations · {today}</p>
                  <h1 className="page-title mt-2">Good to see you, {displayName.split(" ")[0]}</h1>
                  <p className="lede">Here is your campus at a glance — people, departments, and attendance in one place.</p>
                </div>
                <span className="badge badge-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  Live overview
                </span>
              </header>

              {error && <div role="alert" className="alert alert-error mb-5">{error}</div>}

              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={GraduationCap} label="Total students" value={summary?.students ?? "—"} note="Registered student records" />
                <StatCard icon={Users} label="Faculty members" value={summary?.faculty ?? "—"} note="Active faculty records" />
                <StatCard icon={Building2} label="Departments" value={summary?.departments ?? "—"} note="Active departments" />
                <StatCard icon={Activity} label="Attendance rate" value={summary ? `${summary.attendance_rate}%` : "—"} note={summary ? `${summary.attendance_records} recorded sessions` : "Based on recorded attendance"} />
              </section>

              <section className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_0.85fr]">
                <article className="panel">
                  <div className="section-head">
                    <div>
                      <h2 className="section-title">Campus snapshot</h2>
                      <p className="section-sub">Current records across core campus areas</p>
                    </div>
                  </div>
                  {summary && (summary.students + summary.faculty + summary.departments > 0) ? (
                    <div className="h-[250px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke="var(--line-soft)" />
                          <XAxis dataKey="name" axisLine={{ stroke: "var(--line)" }} tickLine={false} tick={{ fontSize: 11, fill: "var(--ink-muted)", fontFamily: "IBM Plex Mono" }} dy={6} />
                          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10.5, fill: "var(--ink-faint)" }} />
                          <Tooltip
                            cursor={{ fill: "var(--paper-deep)" }}
                            contentStyle={{ background: "var(--surface-raised)", border: "1px solid var(--line)", borderRadius: 4, fontSize: 12, color: "var(--ink)", boxShadow: "var(--shadow-pop)" }}
                            labelStyle={{ color: "var(--ink)", fontWeight: 600 }}
                            itemStyle={{ color: "var(--accent)" }}
                          />
                          <Bar dataKey="total" name="Total" fill="var(--accent)" radius={[2, 2, 0, 0]} maxBarSize={46} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="empty-state rounded border border-dashed border-[var(--line)]">
                      <div>
                        <Building2 className="empty-icon" size={28} strokeWidth={1.5} />
                        <p className="empty-title">{summary ? "Your campus workspace is ready" : "Loading campus records…"}</p>
                        <p className="empty-sub">{summary ? "Add departments, students, and faculty to see your snapshot." : "Fetching current data from your campus."}</p>
                      </div>
                    </div>
                  )}
                </article>

                <article className="panel">
                  <div className="section-head">
                    <div>
                      <h2 className="section-title">Quick overview</h2>
                      <p className="section-sub">Operational status</p>
                    </div>
                    <span className="badge badge-success">Connected</span>
                  </div>
                  <dl className="divide-y divide-[var(--line-soft)]">
                    {[
                      { label: "Campus departments", value: summary?.departments },
                      { label: "Student records", value: summary?.students },
                      { label: "Faculty records", value: summary?.faculty },
                      { label: "Attendance entries", value: summary?.attendance_records },
                    ].map((item) => (
                      <div key={item.label} className="flex items-baseline justify-between gap-4 py-3.5">
                        <dt className="text-[13px] text-[var(--ink-soft)]">{item.label}</dt>
                        <dd className="display text-lg font-semibold tabular-nums">{item.value ?? "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="note-box mt-3">
                    Use the workspace navigation to manage campus people, academics, departments, and attendance.
                  </p>
                </article>
              </section>
            </>
          )}

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-faint)]">
            <span>CampusMind AI · Campus operations workspace</span>
            <span>Secure session · {user?.role?.replaceAll("_", " ")}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
