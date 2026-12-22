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

  return <div className="content-enter">
    <section className="resource-hero mb-6">
      <div className="resource-hero__copy">
        <span className="resource-kicker"><Film size={13} /> RECORDED LECTURES</span>
        <p className="mt-4 text-sm font-medium text-blue-700">{canManage ? "Faculty workspace" : "Student workspace"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[32px]">Recorded lectures</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          {canManage
            ? "Add YouTube-hosted lecture recordings for a class and section. Students watch them right here."
            : "Watch recorded lectures shared by your teachers for your class and section."}
        </p>
      </div>
      <div className="resource-art resource-art--papers" aria-hidden="true">
        <div className="resource-art__glow" />
        <div className="resource-orbit resource-orbit--one" />
        <div className="resource-orbit resource-orbit--two" />
        <div className="resource-sheet resource-sheet--front">
          <div className="resource-sheet__icon"><PlayCircle size={22} /></div>
          <span className="resource-sheet__line resource-sheet__line--strong" />
          <span className="resource-sheet__line" />
          <span className="resource-sheet__line resource-sheet__line--short" />
          <span className="resource-sheet__tag">VIDEO LESSONS</span>
        </div>
      </div>
    </section>

    {error && <div role="alert" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></div>}

    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-[220px] flex-1 sm:max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search recorded lectures"
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-300"
          placeholder="Search lectures by title or subject…"
        />
      </div>
      <select
        aria-label="Filter lectures by subject"
        value={subjectFilter}
        onChange={(event) => setSubjectFilter(event.target.value)}
        className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none focus:border-blue-300"
      >
        <option value="">All subjects</option>
        {filterSubjects.map((subject) => (
          <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>
        ))}
      </select>
      {canManage && (
        <button onClick={beginCreate} className="glass-button ml-auto inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
          <Plus size={16} /> Add lecture
        </button>
      )}
    </div>

    {canManage && formOpen && (
      <form onSubmit={saveLecture} className="panel mb-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">{editing ? "Edit recorded lecture" : "Add recorded lecture"}</h2>
            <p className="mt-1 text-xs text-slate-500">Paste an unlisted YouTube link. The player is embedded for students; the link is never shown.</p>
          </div>
          <button type="button" aria-label="Close form" onClick={closeForm} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={17} /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2" htmlFor="lecture-title">
            Title
            <input id="lecture-title" className="field mt-1.5" maxLength={200} required value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="e.g. Linked lists — part 1" />
          </label>
          <label className="block text-sm font-medium text-slate-700" htmlFor="lecture-class">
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
          <label className="block text-sm font-medium text-slate-700" htmlFor="lecture-subject">
            Subject
            <select id="lecture-subject" className="field mt-1.5" required disabled={!form.semester} value={form.subject} onChange={(event) => updateField("subject", event.target.value)}>
              <option value="">{form.semester ? "Select subject" : "Select a class first"}</option>
              {classSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700" htmlFor="lecture-section">
            Section
            <select id="lecture-section" className="field mt-1.5" required disabled={!form.semester} value={form.section} onChange={(event) => updateField("section", event.target.value)}>
              <option value="">{form.semester ? "Select section" : "Select a class first"}</option>
              {classSections.map((section) => (
                <option key={section.id} value={section.id}>{section.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2 xl:col-span-3" htmlFor="lecture-url">
            YouTube video URL {editing && <span className="font-normal text-slate-400">(leave blank to keep the current video)</span>}
            <input id="lecture-url" type="url" className="field mt-1.5" required={!editing} value={form.youtube_url} onChange={(event) => updateField("youtube_url", event.target.value)} placeholder="Paste the unlisted YouTube link" />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2 xl:col-span-3" htmlFor="lecture-description">
            Description <span className="font-normal text-slate-400">(optional)</span>
            <textarea id="lecture-description" className="field mt-1.5 min-h-24 resize-y py-3" maxLength={4000} value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="What does this lecture cover?" />
          </label>
        </div>
        {formError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={closeForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
          <button disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Add lecture"}</button>
        </div>
      </form>
    )}

    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">{canManage ? "All recorded lectures" : "Lectures for your class"}</h2>
          <p className="mt-1 text-sm text-slate-500">{lectures.length} {lectures.length === 1 ? "lecture" : "lectures"}</p>
        </div>
        <BookOpen className="text-blue-600" size={19} />
      </div>

      {loading ? (
        <div className="panel py-12 text-center text-sm text-slate-500">Loading recorded lectures…</div>
      ) : lectures.length ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {lectures.map((lecture) => (
            <article key={lecture.id} className="panel overflow-hidden">
              <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-900">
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
                  <span className="text-xs font-semibold text-blue-700">{lecture.subject_code} · {lecture.subject_name}</span>
                  <h3 className="mt-1 break-words text-base font-semibold text-slate-900">{lecture.title}</h3>
                  {lecture.description && <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{lecture.description}</p>}
                  <p className="mt-2 text-xs text-slate-400">
                    {lecture.semester_label} · Section {lecture.section_name}
                    {lecture.created_by_name ? ` · ${lecture.created_by_name}` : ""}
                    {lecture.created_at ? ` · ${new Date(lecture.created_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                {canEditLecture(lecture) && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button aria-label={`Edit ${lecture.title}`} title="Edit lecture" onClick={() => beginEdit(lecture)} className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"><Pencil size={16} /></button>
                    <button aria-label={`Delete ${lecture.title}`} title="Delete lecture" onClick={() => deleteLecture(lecture)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid min-h-48 place-items-center rounded-xl border border-dashed border-slate-200 text-center">
          <div>
            <PlayCircle className="mx-auto text-slate-300" size={28} />
            <p className="mt-3 text-sm font-medium text-slate-600">No recorded lectures yet</p>
            <p className="mt-1 text-xs text-slate-400">
              {canManage ? "Add a lecture recording and it will appear for students in that class and section." : "Your teachers’ recorded lectures for your class and section will appear here."}
            </p>
          </div>
        </div>
      )}
    </section>
  </div>;
}
