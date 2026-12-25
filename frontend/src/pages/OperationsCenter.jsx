import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, Download, Info, Loader2, Play, UserCheck } from "lucide-react";
import api from "../services/api";

const tabs = [
  { id: "analytics", label: "Analytics" },
  { id: "cover", label: "Leave & substitutes" },
  { id: "exams", label: "Exam planner" },
  { id: "audit", label: "Audit trail" },
];
const errorText = (error) => {
  const data = error?.response?.data;
  if (!data) return "Request failed. Please try again.";
  if (typeof data === "string") return data;
  return data.detail || Object.values(data).flat().join(" ") || "Request failed.";
};
const severityClass = {
  critical: "alert alert-error",
  warning: "alert alert-warning",
  info: "alert alert-info",
  success: "alert alert-success",
};

const chartTooltip = {
  cursor: { fill: "var(--paper-deep)" },
  contentStyle: {
    background: "var(--surface-raised)",
    border: "1px solid var(--line)",
    borderRadius: 4,
    fontSize: 12,
    color: "var(--ink)",
    boxShadow: "var(--shadow-pop)",
  },
  labelStyle: { color: "var(--ink)", fontWeight: 600 },
  itemStyle: { color: "var(--accent)" },
};

function Stat({ label, value, tone = "" }) {
  return (
    <article className="stat-card stat-card--sm">
      <p className="stat-label">{label}</p>
      <p className={`stat-value ${tone}`}>{value ?? "—"}</p>
    </article>
  );
}

function Analytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [lists, setLists] = useState({ sections: [], faculty: [], rooms: [] });
  const [scope, setScope] = useState("section");
  const [target, setTarget] = useState("");

  useEffect(() => {
    api.get("/analytics/overview/").then(({ data: body }) => setData(body)).catch((e) => setError(errorText(e)));
    Promise.all([api.getAll("/sections/"), api.getAll("/faculty/"), api.getAll("/classrooms/")])
      .then(([sections, faculty, rooms]) => setLists({ sections, faculty, rooms })).catch(() => {});
  }, []);

  const options = scope === "section" ? lists.sections.map((x) => [x.id, `${x.semester_label} · ${x.name}`])
    : scope === "faculty" ? lists.faculty.map((x) => [x.id, x.user_name || x.employee_id]) : lists.rooms.map((x) => [x.id, `${x.code} · ${x.name}`]);

  const download = async () => {
    try {
      const { data: blob } = await api.get("/exports/timetable/", { params: { scope, id: target }, responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const link = Object.assign(document.createElement("a"), { href: url, download: `timetable-${scope}-${target}.xlsx` });
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError("Export failed. Generate a timetable first."); }
  };

  if (error && !data) return <p role="alert" className="alert alert-error">{error}</p>;
  if (!data) return <p className="panel flex items-center gap-2 text-[13px] text-[var(--ink-muted)]"><Loader2 className="animate-spin" size={15} />Analysing campus resources…</p>;
  const { summary, rooms, heatmap, days, faculty, insights } = data;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Room utilisation" value={`${summary.overall_utilization}%`} tone="tone-accent" />
        <Stat label="Idle room-slots / week" value={summary.idle_room_slots} />
        <Stat label="Scheduling conflicts" value={summary.conflicts} tone={summary.conflicts ? "tone-danger" : "tone-success"} />
        <Stat label="Overloaded faculty" value={summary.overloaded_faculty} tone={summary.overloaded_faculty ? "tone-warning" : ""} />
        <Stat label="Pending leave requests" value={summary.pending_leaves} />
        <Stat label="Upcoming cover classes" value={summary.upcoming_cover} />
        <Stat label="Classes without cover" value={summary.unresolved_cover} tone={summary.unresolved_cover ? "tone-danger" : ""} />
        <Stat label="Exams scheduled" value={summary.exams_scheduled} />
      </div>

      <section className="panel">
        <h2 className="section-title">Insights</h2>
        <div className="mt-3 space-y-2">
          {insights.map((item, index) => (
            <p key={index} className={`${severityClass[item.severity] || "alert"} flex gap-2 !py-2.5 !text-[12.5px]`}>
              {item.severity === "success" ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : item.severity === "info" ? <Info size={15} className="mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
              {item.text}
            </p>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 className="section-title">Room &amp; lab utilisation</h2>
            <p className="section-sub">Share of the 40 weekly periods each room is in use</p>
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rooms}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line-soft)" />
              <XAxis dataKey="code" fontSize={11} tick={{ fill: "var(--ink-muted)", fontFamily: "IBM Plex Mono" }} axisLine={{ stroke: "var(--line)" }} tickLine={false} />
              <YAxis unit="%" domain={[0, 100]} fontSize={11} tick={{ fill: "var(--ink-faint)" }} axisLine={false} tickLine={false} />
              <Tooltip {...chartTooltip} />
              <Bar dataKey="utilization" name="Utilisation %" fill="var(--accent)" radius={[2, 2, 0, 0]} maxBarSize={44} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Demand heatmap</h2>
        <p className="section-sub mb-4">Percentage of rooms occupied in each period — spot peak hours and free capacity</p>
        <div className="table-wrap">
          <table className="heatmap-table">
            <thead>
              <tr>
                <th />
                {Array.from({ length: 8 }, (_, i) => <th key={i}>P{i + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {heatmap.map((row, d) => (
                <tr key={d}>
                  <th className="text-left">{days[d].slice(0, 3)}</th>
                  {row.map((value, p) => (
                    <td key={p}>
                      <div
                        className="heatmap-cell"
                        style={{
                          background: `color-mix(in srgb, var(--accent) ${Math.min(value, 100) * 0.82 + 5}%, var(--surface))`,
                          color: value > 45 ? "var(--accent-ink)" : "var(--ink)",
                        }}
                      >
                        {value}%
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Faculty workload</h2>
        <div className="mt-3 divide-y divide-[var(--line-soft)]">
          {faculty.slice(0, 8).map((person) => (
            <div key={person.faculty} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
              <span>{person.name}</span>
              <span className={person.overloaded ? "font-semibold text-[var(--gold)]" : "text-[var(--ink-muted)]"}>
                {person.weekly_periods} periods/week
                {person.peak_day ? ` · peak ${person.peak_day.slice(0, 3)} (${person.peak_day_periods})` : ""}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Export timetable (Excel)</h2>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="form-label">
            View
            <select className="field mt-1.5 field-auto" value={scope} onChange={(e) => { setScope(e.target.value); setTarget(""); }}>
              <option value="section">Section</option>
              <option value="faculty">Faculty</option>
              <option value="room">Room / lab</option>
            </select>
          </label>
          <label className="form-label min-w-48 flex-1">
            Select
            <select className="field mt-1.5" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose…</option>
              {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </label>
          <button disabled={!target} onClick={download} className="btn btn-primary">
            <Download size={15} />Download
          </button>
        </div>
        {error && <p role="alert" className="alert alert-error mt-3">{error}</p>}
      </section>
    </div>
  );
}

function Cover({ canManage }) {
  const [leaves, setLeaves] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [covers, setCovers] = useState([]);
  const [form, setForm] = useState({ faculty: "", start_date: "", end_date: "", reason: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncovered, setUncovered] = useState({});

  const load = () => {
    api.getAll("/leaves/").then(setLeaves).catch((e) => setError(errorText(e)));
    api.getAll("/substitutions/", { params: { upcoming: 1 } }).then(setCovers).catch(() => {});
  };
  useEffect(() => { load(); if (canManage) api.getAll("/faculty/").then(setFaculty).catch(() => {}); }, [canManage]);

  const run = async (task, success) => {
    setBusy(true); setError(""); setMessage("");
    try { const result = await task(); setMessage(success(result)); load(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const submit = (event) => {
    event.preventDefault();
    const payload = { start_date: form.start_date, end_date: form.end_date, reason: form.reason };
    if (canManage) payload.faculty = form.faculty;
    run(() => api.post("/leaves/", payload), () => "Leave request submitted.");
    setForm({ ...form, reason: "" });
  };
  const approve = (leave) => run(() => api.post(`/leaves/${leave.id}/approve/`), ({ data }) => `Approved. ${data.assigned.length} class(es) covered automatically${data.unresolved.length ? `, ${data.unresolved.length} need manual cover` : ""}.`);
  const reject = (leave) => run(() => api.post(`/leaves/${leave.id}/reject/`), () => "Leave rejected.");
  const showUncovered = async (leave) => { const { data } = await api.get(`/leaves/${leave.id}/uncovered/`); setUncovered((current) => ({ ...current, [leave.id]: data })); };
  const assign = (leave, row, facultyId) => run(() => api.post(`/leaves/${leave.id}/assign-cover/`, { timetable_entry: row.timetable_entry, date: row.date, faculty: facultyId }), () => "Cover assigned and everyone notified.").then(() => showUncovered(leave));

  return (
    <div className="space-y-5">
      {(message || error) && <p role="alert" className={`alert ${error ? "alert-error" : "alert-success"}`}>{error || message}</p>}
      <form onSubmit={submit} className="panel grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        {canManage && (
          <label className="form-label">
            Faculty
            <select required className="field mt-1.5" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })}>
              <option value="">Select…</option>
              {faculty.map((f) => <option key={f.id} value={f.id}>{f.user_name || f.employee_id}</option>)}
            </select>
          </label>
        )}
        <label className="form-label">From<input required type="date" className="field mt-1.5" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></label>
        <label className="form-label">To<input required type="date" className="field mt-1.5" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></label>
        <label className="form-label">Reason<input className="field mt-1.5" value={form.reason} maxLength={240} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
        <button disabled={busy} className="btn btn-primary">Request leave</button>
      </form>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2 className="section-title">Leave requests</h2>
            <p className="section-sub">Approve to assign cover automatically, or review open classes.</p>
          </div>
        </div>
        <div className="divide-y divide-[var(--line-soft)]">
          {leaves.length === 0 && <p className="py-4 text-[13px] text-[var(--ink-muted)]">No leave requests yet.</p>}
          {leaves.map((leave) => (
            <div key={leave.id} className="py-3.5 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{leave.faculty_name}</p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-muted)]">{leave.start_date} → {leave.end_date}{leave.reason ? ` · ${leave.reason}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge ${leave.status === "approved" ? "badge-success" : leave.status === "rejected" ? "badge-danger" : "badge-warning"}`}>
                    {leave.status}{leave.status === "approved" ? ` · ${leave.covered} covered` : ""}
                  </span>
                  {canManage && leave.status === "pending" && (
                    <>
                      <button disabled={busy} onClick={() => approve(leave)} className="btn btn-primary btn-sm">Approve &amp; auto-assign</button>
                      <button disabled={busy} onClick={() => reject(leave)} className="btn btn-secondary btn-sm">Reject</button>
                    </>
                  )}
                  {canManage && leave.status === "approved" && (
                    <button onClick={() => showUncovered(leave)} className="btn btn-secondary btn-sm">Check uncovered</button>
                  )}
                </div>
              </div>
              {uncovered[leave.id] && (uncovered[leave.id].length === 0 ? (
                <p className="mt-2 text-xs text-[var(--moss)]">Every affected class has cover.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {uncovered[leave.id].map((row) => (
                    <div key={`${row.timetable_entry}-${row.date}`} className="panel-soft p-3 text-xs">
                      <p className="font-medium text-[var(--ink)]">{row.subject} · {row.section} · {row.date} P{row.period}</p>
                      {row.candidates.length === 0 ? (
                        <p className="mt-1 text-[var(--gold)]">No qualified, free substitute — reschedule or cancel this class.</p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {row.candidates.map((c) => (
                            <button key={c.faculty} onClick={() => assign(leave, row, c.faculty)} title={c.reason} className="btn btn-secondary btn-sm">
                              <UserCheck size={12} />{c.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Upcoming cover classes</h2>
        <div className="mt-3 divide-y divide-[var(--line-soft)]">
          {covers.length === 0 && <p className="py-4 text-[13px] text-[var(--ink-muted)]">No substitutions scheduled.</p>}
          {covers.map((c) => (
            <p key={c.id} className="py-2.5 text-[13px]">
              <span className="font-medium">{c.date} P{c.period}</span> · {c.subject_code} · {c.section_name} · room {c.room_code} — <span className="text-[var(--ink-muted)]">{c.original_name} → </span><span className="font-medium text-[var(--accent)]">{c.substitute_name}</span>
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

function Exams() {
  const [semesters, setSemesters] = useState([]);
  const [form, setForm] = useState({ semester: "", start_date: "", end_date: "", avoid_class_clashes: false, replace_existing: true });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.getAll("/semesters/").then(setSemesters).catch(() => {}); }, []);

  // Any form change invalidates the preview so Publish can never send values
  // that were never previewed.
  const updateForm = (patch) => { setForm((current) => ({ ...current, ...patch })); setResult(null); };
  const run = async (preview) => {
    setBusy(true); setError("");
    try { const { data } = await api.post("/exams/auto-schedule/", { ...form, preview }); setResult(data); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const byDate = useMemo(() => (result?.scheduled || []).slice().sort((a, b) => `${a.date}${a.start_period}`.localeCompare(`${b.date}${b.start_period}`)), [result]);
  return (
    <div className="space-y-5">
      <section className="panel grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="form-label lg:col-span-2">
          Semester
          <select className="field mt-1.5" value={form.semester} onChange={(e) => updateForm({ semester: e.target.value })}>
            <option value="">Select…</option>
            {semesters.map((s) => <option key={s.id} value={s.id}>{s.course_name} · Semester {s.number} · {s.academic_year_name}</option>)}
          </select>
        </label>
        <label className="form-label">Window starts<input type="date" className="field mt-1.5" value={form.start_date} onChange={(e) => updateForm({ start_date: e.target.value })} /></label>
        <label className="form-label">Window ends<input type="date" className="field mt-1.5" min={form.start_date} value={form.end_date} onChange={(e) => updateForm({ end_date: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--ink-soft)] lg:col-span-2">
          <input type="checkbox" className="checkbox" checked={form.avoid_class_clashes} onChange={(e) => updateForm({ avoid_class_clashes: e.target.checked })} />
          Avoid clashes with regular classes (turn off for a dedicated exam week)
        </label>
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--ink-soft)]">
          <input type="checkbox" className="checkbox" checked={form.replace_existing} onChange={(e) => updateForm({ replace_existing: e.target.checked })} />
          Replace existing exams
        </label>
        <div className="flex gap-2 lg:justify-end">
          <button disabled={busy || !form.semester || !form.start_date || !form.end_date} onClick={() => run(true)} className="btn btn-secondary">
            {busy ? <Loader2 className="animate-spin" size={15} /> : <Play size={15} />}Preview
          </button>
          <button disabled={busy || !result?.preview || !result.scheduled.length} onClick={() => run(false)} className="btn btn-primary">Publish</button>
        </div>
      </section>

      {error && <p role="alert" className="alert alert-error">{error}</p>}

      {result && (
        <section className="panel panel-flush">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] p-4">
            <div>
              <h2 className="section-title">{result.preview ? "Preview" : "Published"} · {result.stats.exams} exams over {result.stats.days_used} days</h2>
              <p className="section-sub">Planned sessions sorted by date and period.</p>
            </div>
            {result.stats.unscheduled > 0 && <span className="badge badge-danger">{result.stats.unscheduled} could not be placed</span>}
          </div>
          <div className="table-wrap">
            <table className="data-table min-w-[640px]">
              <thead>
                <tr><th>Date</th><th>Session</th><th>Subject</th><th>Section</th><th>Room</th><th>Invigilator</th></tr>
              </thead>
              <tbody>
                {byDate.map((row, i) => (
                  <tr key={i}>
                    <td className="font-mono text-xs">{row.date}</td>
                    <td>{row.session} (P{row.start_period}-{row.start_period + row.duration_periods - 1})</td>
                    <td className="font-medium !text-[var(--ink)]">{row.subject}</td>
                    <td>{row.section}</td>
                    <td>{row.room}</td>
                    <td>{row.invigilator || <span className="text-[var(--gold)]">unassigned</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.unscheduled.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--line-soft)] p-4">
              {result.unscheduled.map((row, i) => <p key={i} className="text-xs text-[var(--danger)]">{row.subject} · {row.section}: {row.reason}</p>)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Audit() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.getAll("/audit-logs/").then(setRows).catch(() => {}); }, []);
  return (
    <section className="panel">
      <h2 className="section-title">Recent changes</h2>
      <div className="mt-3 divide-y divide-[var(--line-soft)]">
        {rows.length === 0 && <p className="py-4 text-[13px] text-[var(--ink-muted)]">No activity recorded yet.</p>}
        {rows.map((row) => (
          <p key={row.id} className="py-2.5 text-[13px]">
            <span className="font-medium">{row.actor_name}</span> · {row.action} <span className="text-[var(--ink-muted)]">{row.entity} {row.entity_id}</span>
            <span className="float-right font-mono text-[10.5px] text-[var(--ink-faint)]">{new Date(row.created_at).toLocaleString()}</span>
          </p>
        ))}
      </div>
    </section>
  );
}

export default function OperationsCenter({ canManage }) {
  const [tab, setTab] = useState("analytics");
  const visible = canManage ? tabs : tabs.filter((t) => t.id === "analytics" || t.id === "cover");
  return (
    <div>
      <header className="page-head">
        <div>
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">Academic operations</p>
          <h1 className="page-title mt-2">Operations center</h1>
          <p className="lede">Resource analytics, faculty substitutions, automatic exam planning and a full audit trail.</p>
        </div>
      </header>

      <div role="tablist" aria-label="Operations center views" className="tab-list">
        {visible.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`tab ${tab === item.id ? "tab--active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "analytics" && <Analytics />}
      {tab === "cover" && <Cover canManage={canManage} />}
      {tab === "exams" && canManage && <Exams />}
      {tab === "audit" && canManage && <Audit />}
    </div>
  );
}
