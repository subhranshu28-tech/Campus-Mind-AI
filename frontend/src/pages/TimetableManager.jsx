import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Lightbulb, RefreshCw, Sparkles } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function messageFrom(error) {
  const detail = error.response?.data?.detail;
  return Array.isArray(detail) ? detail.join(", ") : detail || "The request failed. Review the timetable setup and try again.";
}

export default function TimetableManager({ canManage = false }) {
  const [semesters, setSemesters] = useState([]);
  const [sections, setSections] = useState([]);
  const [entries, setEntries] = useState([]);
  const [semesterId, setSemesterId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const { user } = useAuth();
  const weekdays = WEEKDAY_NAMES.slice(0, user?.schedule_weekdays || 5);
  const periodCount = user?.schedule_periods || 8;
  const [notice, setNotice] = useState("");
  const [suggestions, setSuggestions] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getAll("/semesters/"), api.getAll("/sections/")])
      .then(([semesterRows, sectionRows]) => {
        if (!active) return;
        setSemesters(semesterRows);
        setSections(sectionRows);
        setSemesterId((current) => current || String(semesterRows[0]?.id || ""));
      })
      .catch((requestError) => {
        if (active) setError(messageFrom(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!semesterId) {
      setEntries([]);
      return () => { active = false; };
    }
    api.getAll("/timetable/entries/", { params: { "section__semester": semesterId } })
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch((requestError) => {
        if (active) setError(messageFrom(requestError));
      });
    return () => { active = false; };
  }, [semesterId]);

  const semesterSections = useMemo(
    () => sections.filter((section) => String(section.semester) === String(semesterId)),
    [sections, semesterId],
  );
  const shownEntries = useMemo(
    () => sectionId ? entries.filter((entry) => String(entry.section) === String(sectionId)) : entries,
    [entries, sectionId],
  );
  const activeSemester = semesters.find((semester) => String(semester.id) === String(semesterId));

  async function generate() {
    if (!canManage) {
      setError("Only campus managers can generate timetables.");
      return;
    }
    if (!semesterId) {
      setError("Create an academic year, course, and semester before generating a timetable.");
      return;
    }
    if (!window.confirm("Generate a conflict-free timetable for this semester? This replaces its current timetable.")) return;
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post("/timetable/generate/", { semester: Number(semesterId) });
      setEntries(data.entries);
      setNotice(`Generated ${data.entry_count} class sessions for ${data.semester_label}. Existing timetables for other semesters were preserved.`);
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setGenerating(false);
    }
  }

  async function showSubstitutions(entry) {
    setSuggestions({ loading: true, entry });
    setLoadingSuggestions(true);
    try {
      const { data } = await api.get(`/timetable/entries/${entry.id}/substitutions/`);
      setSuggestions({ ...data, entry });
    } catch (requestError) {
      setSuggestions({ entry, error: messageFrom(requestError) });
    } finally {
      setLoadingSuggestions(false);
    }
  }

  const cells = useMemo(() => {
    const bySlot = new Map();
    for (const entry of shownEntries) {
      const key = `${entry.weekday}:${entry.period}`;
      if (!bySlot.has(key)) bySlot.set(key, []);
      bySlot.get(key).push(entry);
    }
    return bySlot;
  }, [shownEntries]);

  return (
    <section>
      <header className="page-head">
        <div>
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">Academic operations</p>
          <h1 className="page-title mt-2">AI smart timetable</h1>
          <p className="lede">Build a conflict-free weekly schedule around teaching loads, faculty availability, room capacity, and lab requirements.</p>
        </div>
        {canManage && (
          <button onClick={generate} disabled={generating || loading || !semesterId} className="btn btn-primary">
            <Sparkles size={15} />{generating ? "Optimizing…" : "Generate timetable"}
          </button>
        )}
      </header>

      {error && <div role="alert" className="alert alert-error mb-4">{error}</div>}
      {notice && <div role="status" className="alert alert-success mb-4 flex items-start gap-2"><Sparkles size={15} className="mt-0.5 shrink-0" />{notice}</div>}

      <div className="panel mb-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(220px,1fr)_minmax(200px,1fr)_auto] sm:items-end">
          <label className="form-label">
            Semester
            <select value={semesterId} onChange={(event) => { setSemesterId(event.target.value); setSectionId(""); setError(""); setNotice(""); }} className="field mt-1.5" disabled={loading || semesters.length === 0}>
              <option value="">{loading ? "Loading…" : "Select a semester"}</option>
              {semesters.map((semester) => <option key={semester.id} value={semester.id}>{semester.course_name} · Semester {semester.number} · {semester.academic_year_name}</option>)}
            </select>
          </label>
          <label className="form-label">
            Section view
            <select value={sectionId} onChange={(event) => setSectionId(event.target.value)} className="field mt-1.5" disabled={!semesterId}>
              <option value="">All sections</option>
              {semesterSections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
            </select>
          </label>
          <div className="meta flex items-center gap-2 pb-2.5 sm:justify-end">
            <CalendarDays size={14} />{shownEntries.length} scheduled sessions
          </div>
        </div>
      </div>

      {!loading && semesters.length === 0 && (
        <div className="alert alert-info mb-5">
          First create an academic year, course, semester, section, subject, faculty member, and teaching assignment. Then add active rooms and faculty availability constraints.
        </div>
      )}

      <div className="panel panel-flush">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-4">
          <div>
            <h2 className="section-title">{activeSemester ? `${activeSemester.course_name} · Semester ${activeSemester.number}` : "Weekly schedule"}</h2>
            <p className="section-sub">Periods 1–{periodCount} · {weekdays[0]}–{weekdays[weekdays.length - 1]}</p>
          </div>
          <span className="badge badge-accent"><Lightbulb size={12} />OR-Tools CP-SAT</span>
        </div>
        <div className="table-wrap">
          <table className="timetable">
            <thead>
              <tr>
                <th>Period</th>
                {weekdays.map((day) => <th key={day}>{day}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: periodCount }, (_, index) => index + 1).map((period) => (
                <tr key={period}>
                  <th>Period {period}</th>
                  {weekdays.map((day, weekday) => (
                    <td key={day}>
                      {(cells.get(`${weekday}:${period}`) || []).map((entry) => (
                        <article key={entry.id} className="timetable-entry">
                          <strong>{entry.subject_code} · {entry.section_name}</strong>
                          <p className="truncate">{entry.faculty_name}</p>
                          <p>Room {entry.room_code}</p>
                          <button onClick={() => showSubstitutions(entry)} className="substitute-link">
                            <RefreshCw size={10} />Substitutes
                          </button>
                        </article>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {entries.length === 0 && (
          <div className="empty-state border-t border-[var(--line-soft)]">
            <div>
              <p className="empty-title mt-0">{semesterId ? "No timetable generated for this semester yet." : "Select a semester to view its timetable."}</p>
              <p className="empty-sub">Create teaching assignments and room resources, then run the optimizer.</p>
            </div>
          </div>
        )}
      </div>

      {suggestions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="substitution-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setSuggestions(null); }}
        >
          <div className="panel w-full max-w-lg !p-6" style={{ boxShadow: "var(--shadow-pop)" }}>
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line-soft)] pb-4">
              <div>
                <p className="eyebrow">Cover options</p>
                <h2 id="substitution-title" className="section-title mt-1.5">Faculty substitution suggestions</h2>
                <p className="section-sub">{suggestions.entry.subject_code} · {weekdays[suggestions.entry.weekday]} · Period {suggestions.entry.period}</p>
              </div>
              <button onClick={() => setSuggestions(null)} aria-label="Close suggestions" className="btn-icon">×</button>
            </div>
            {loadingSuggestions ? (
              <p className="py-8 text-center text-[13px] text-[var(--ink-muted)]">Checking subject expertise, availability, timetable conflicts, and teaching load…</p>
            ) : suggestions.error ? (
              <p role="alert" className="alert alert-error mt-4">{suggestions.error}</p>
            ) : suggestions.suggestions?.length ? (
              <ul className="mt-2 divide-y divide-[var(--line-soft)]">
                {suggestions.suggestions.map((candidate) => (
                  <li key={candidate.faculty} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-[13.5px] font-medium">{candidate.name}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-muted)]">{candidate.employee_id} · {candidate.weekly_assigned_periods} assigned periods / week</p>
                    </div>
                    <span className="badge badge-success">Available</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="alert alert-warning mt-4">No eligible substitute is available for this subject and time. Assign another faculty member to this subject and update availability to expand suggestions.</p>
            )}
            <div className="mt-5 flex justify-end">
              <button onClick={() => setSuggestions(null)} className="btn btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
