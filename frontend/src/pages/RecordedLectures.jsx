import { useEffect, useMemo, useState } from "react";
import { BookOpen, Film, Pencil, PlayCircle, Plus, Search, Trash2, X } from "lucide-react";
import api from "../services/api";

const emptyForm = {
  title: "",
  description: "",
  subject: "",
  semester: "",
  section: "",
  youtube_url: "",
};

function getErrorMessage(error, fallback) {
  const data = error.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail) return data.detail;
  if (data && typeof data === "object") {
    const messages = Object.entries(data).map(([field, value]) => {
      const text = Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : JSON.stringify(value);
      return field === "detail" || field === "non_field_errors" ? text : `${field}: ${text}`;
    });
    if (messages.length) return messages.join(" · ");
  }
  return fallback;
}

export default function RecordedLectures({ user, canManage = false }) {
  const [lectures, setLectures] = useState([]);
  const [filterSubjects, setFilterSubjects] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [sections, setSections] = useState([]);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadLectures(active = () => true) {
    setError("");
    try {
      const data = await api.getAll("/recorded-lectures/", {
        params: {
          search: search.trim() || undefined,
          subject: subjectFilter || undefined,
        },
      });
      if (active()) setLectures(data);
    } catch (requestError) {
      if (active()) setError(getErrorMessage(requestError, "Recorded lectures could not be loaded."));
    } finally {
      if (active()) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      loadLectures(() => active);
    }, search ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, subjectFilter]);

  useEffect(() => {
    let active = true;
    api.getAll("/recorded-lectures/subjects/")
      .then((data) => { if (active) setFilterSubjects(data); })
      .catch(() => {});
    if (canManage) {
      Promise.all([
        api.getAll("/subjects/"),
        api.getAll("/semesters/"),
        api.getAll("/sections/"),
      ]).then(([subjectRows, semesterRows, sectionRows]) => {
        if (!active) return;
        setSubjects(subjectRows);
        setSemesters(semesterRows);
        setSections(sectionRows);
      }).catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, "Lecture form options could not be loaded."));
      });
    }
    return () => { active = false; };
  }, [canManage]);

  const classSubjects = useMemo(
    () => subjects.filter((item) => String(item.semester) === String(form.semester)),
    [subjects, form.semester],
  );
  const classSections = useMemo(
    () => sections.filter((item) => String(item.semester) === String(form.semester)),
    [sections, form.semester],
  );

  function beginCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  }

  function beginEdit(lecture) {
    setEditing(lecture);
    setForm({
      title: lecture.title || "",
      description: lecture.description || "",
      subject: String(lecture.subject ?? ""),
      semester: String(lecture.semester ?? ""),
      section: String(lecture.section ?? ""),
      youtube_url: "",
    });
    setFormError("");
    setFormOpen(true);
  }

  function closeForm() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(false);
  }

  function updateField(name, value) {
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "semester") {
        next.subject = "";
        next.section = "";
      }
      return next;
    });
  }

  async function saveLecture(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const payload = {
      title: form.title,
      description: form.description,
      subject: form.subject ? Number(form.subject) : null,
      semester: form.semester ? Number(form.semester) : null,
      section: form.section ? Number(form.section) : null,
    };
    if (form.youtube_url.trim()) payload.youtube_url = form.youtube_url.trim();
    try {
      if (editing) await api.patch(`/recorded-lectures/${editing.id}/`, payload);
      else await api.post("/recorded-lectures/", payload);
      closeForm();
      await loadLectures();
      const data = await api.getAll("/recorded-lectures/subjects/");
      setFilterSubjects(data);
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "The lecture could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteLecture(lecture) {
    if (!window.confirm(`Delete "${lecture.title}"? This cannot be undone.`)) return;
    setError("");
    try {
      await api.delete(`/recorded-lectures/${lecture.id}/`);
      setLectures((current) => current.filter((row) => row.id !== lecture.id));
    } catch (requestError) {
      setError(getErrorMessage(requestError, "The lecture could not be deleted."));
    }
  }

  const canEditLecture = (lecture) =>
    canManage && (user?.role !== "faculty" || lecture.created_by_id === user?.id);

  return <div>
    <section className="resource-hero">
      <div className="resource-hero__copy">
        <span className="resource-kicker"><Film size={13} />Rec · Video lessons</span>
        <p className="eyebrow mt-4">{canManage ? "Faculty workspace" : "Student workspace"}</p>
        <h1 className="mt-1.5">Recorded lectures</h1>
        <p className="lede mt-2.5">
          {canManage
            ? "Add YouTube-hosted lecture recordings for a class and section. Students watch them right here."
            : "Watch recorded lectures shared by your teachers for your class and section."}
        </p>
      </div>
      <div className="resource-art" aria-hidden="true">
        <div className="resource-sheet resource-sheet--back" />
        <div className="resource-sheet resource-sheet--middle" />
        <div className="resource-sheet resource-sheet--front">
          <div className="resource-sheet__icon"><PlayCircle size={20} /></div>
          <span className="resource-sheet__line resource-sheet__line--strong" />
          <span className="resource-sheet__line" />
          <span className="resource-sheet__line resource-sheet__line--short" />
          <span className="resource-sheet__tag">VIDEO LESSONS</span>
        </div>
      </div>
    </section>

    {error && <div role="alert" className="alert alert-error mb-5 flex items-start justify-between gap-3"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")} className="text-[var(--danger)]"><X size={15} /></button></div>}

    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-[220px] flex-1 sm:max-w-md">
        <Search size={15} className="search-icon" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search recorded lectures"
          className="field search-input"
          placeholder="Search lectures by title or subject…"
        />
      </div>
      <select
        aria-label="Filter lectures by subject"
        value={subjectFilter}
        onChange={(event) => setSubjectFilter(event.target.value)}
        className="field field-auto field-sm"
      >
        <option value="">All subjects</option>
        {filterSubjects.map((subject) => (
          <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>
        ))}
      </select>
      {canManage && (
        <button onClick={beginCreate} className="btn btn-primary ml-auto">
          <Plus size={15} />Add lecture
        </button>
      )}
    </div>

    {canManage && formOpen && (
      <form onSubmit={saveLecture} className="panel mb-6">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[var(--line-soft)] pb-4">
          <div>
            <h2 className="section-title">{editing ? "Edit recorded lecture" : "Add recorded lecture"}</h2>
            <p className="section-sub">Paste an unlisted YouTube link. The player is embedded for students; the link is never shown.</p>
          </div>
          <button type="button" aria-label="Close form" onClick={closeForm} className="btn-icon"><X size={17} /></button>
        </div>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="form-label sm:col-span-2" htmlFor="lecture-title">
            Title
            <input id="lecture-title" className="field mt-1.5" maxLength={200} required value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="e.g. Linked lists — part 1" />
          </label>
          <label className="form-label" htmlFor="lecture-class">
            Class
            <select id="lecture-class" className="field mt-1.5" required value={form.semester} onChange={(event) => updateField("semester", event.target.value)}>
              <option value="">Select class</option>
              {semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.course_name} · Semester {semester.number}{semester.academic_year_name ? ` · ${semester.academic_year_name}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="form-label" htmlFor="lecture-subject">
            Subject
            <select id="lecture-subject" className="field mt-1.5" required disabled={!form.semester} value={form.subject} onChange={(event) => updateField("subject", event.target.value)}>
              <option value="">{form.semester ? "Select subject" : "Select a class first"}</option>
              {classSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>
              ))}
            </select>
          </label>
          <label className="form-label" htmlFor="lecture-section">
            Section
            <select id="lecture-section" className="field mt-1.5" required disabled={!form.semester} value={form.section} onChange={(event) => updateField("section", event.target.value)}>
              <option value="">{form.semester ? "Select section" : "Select a class first"}</option>
              {classSections.map((section) => (
                <option key={section.id} value={section.id}>{section.name}</option>
              ))}
            </select>
          </label>
          <label className="form-label sm:col-span-2 xl:col-span-3" htmlFor="lecture-url">
            YouTube video URL {editing && <span className="font-normal text-[var(--ink-faint)]">(leave blank to keep the current video)</span>}
            <input id="lecture-url" type="url" className="field mt-1.5" required={!editing} value={form.youtube_url} onChange={(event) => updateField("youtube_url", event.target.value)} placeholder="Paste the unlisted YouTube link" />
          </label>
          <label className="form-label sm:col-span-2 xl:col-span-3" htmlFor="lecture-description">
            Description <span className="font-normal text-[var(--ink-faint)]">(optional)</span>
            <textarea id="lecture-description" className="field mt-1.5 min-h-24" maxLength={4000} value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="What does this lecture cover?" />
          </label>
        </div>
        {formError && <p role="alert" className="alert alert-error mt-4">{formError}</p>}
        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--line-soft)] pt-4">
          <button type="button" onClick={closeForm} className="btn btn-secondary">Cancel</button>
          <button disabled={saving} className="btn btn-primary">{saving ? "Saving…" : editing ? "Save changes" : "Add lecture"}</button>
        </div>
      </form>
    )}

    <section>
      <div className="mb-4 flex items-end justify-between border-b border-[var(--line)] pb-3">
        <div>
          <h2 className="section-title">{canManage ? "All recorded lectures" : "Lectures for your class"}</h2>
          <p className="section-sub">{lectures.length} {lectures.length === 1 ? "lecture" : "lectures"}</p>
        </div>
        <BookOpen className="text-[var(--ink-faint)]" size={19} strokeWidth={1.5} />
      </div>

      {loading ? (
        <div className="panel py-12 text-center text-[13px] text-[var(--ink-muted)]">Loading recorded lectures…</div>
      ) : lectures.length ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {lectures.map((lecture) => (
            <article key={lecture.id} className="panel overflow-hidden">
              <div className="aspect-video w-full overflow-hidden rounded-[3px] border border-[var(--line)] bg-black">
                <iframe
                  src={lecture.embed_url}
                  title={lecture.title}
                  className="h-full w-full"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="eyebrow">{lecture.subject_code} · {lecture.subject_name}</span>
                  <h3 className="display mt-1.5 break-words text-lg font-semibold">{lecture.title}</h3>
                  {lecture.description && <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-6 text-[var(--ink-soft)]">{lecture.description}</p>}
                  <p className="mt-2.5 font-mono text-[10.5px] tracking-[0.02em] text-[var(--ink-faint)]">
                    {lecture.semester_label} · Section {lecture.section_name}
                    {lecture.created_by_name ? ` · ${lecture.created_by_name}` : ""}
                    {lecture.created_at ? ` · ${new Date(lecture.created_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                {canEditLecture(lecture) && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button aria-label={`Edit ${lecture.title}`} title="Edit lecture" onClick={() => beginEdit(lecture)} className="btn-icon"><Pencil size={15} /></button>
                    <button aria-label={`Delete ${lecture.title}`} title="Delete lecture" onClick={() => deleteLecture(lecture)} className="btn-icon btn-icon-danger"><Trash2 size={15} /></button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state rounded border border-dashed border-[var(--line)]">
          <div>
            <PlayCircle className="empty-icon" size={28} strokeWidth={1.5} />
            <p className="empty-title">No recorded lectures yet</p>
            <p className="empty-sub mx-auto">
              {canManage ? "Add a lecture recording and it will appear for students in that class and section." : "Your teachers’ recorded lectures for your class and section will appear here."}
            </p>
          </div>
        </div>
      )}
    </section>
  </div>;
}
