import { useEffect, useState } from "react";
import { BookOpen, Download, FileText, Trash2, Upload } from "lucide-react";
import api from "../services/api";

export default function SubjectNotes({ canUpload = false, user, kind = "notes" }) {
  const isPaperLibrary = kind === "papers";
  const endpoint = isPaperLibrary ? "/question-papers/" : "/subject-notes/";
  const heading = isPaperLibrary ? "Previous year question papers" : "Subject notes";
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [examYear, setExamYear] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadNotes() {
    setError("");
    try {
      const data = await api.getAll(endpoint);
      setNotes(data);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Subject notes could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadNotes();
    if (canUpload) {
      api.getAll(`${endpoint}subjects/`)
        .then((data) => { if (active) setSubjects(data); })
        .catch((requestError) => {
          if (active) setError(requestError.response?.data?.detail || "Your teaching subjects could not be loaded.");
        });
    }
    return () => { active = false; };
  }, [canUpload, endpoint]);

  async function uploadNote(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF file to upload.");
      return;
    }
    const formData = new FormData();
    formData.append("subject", subject);
    formData.append("title", title);
    formData.append("description", description);
    if (isPaperLibrary) formData.append("exam_year", examYear);
    formData.append("file", file);
    setSaving(true);
    setError("");
    try {
      await api.post(endpoint, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setTitle("");
      setDescription("");
      setExamYear("");
      setFile(null);
      event.target.reset();
      await loadNotes();
    } catch (requestError) {
      const details = requestError.response?.data;
      setError(details?.subject?.[0] || details?.file?.[0] || details?.title?.[0] || details?.exam_year?.[0] || details?.detail || "The PDF could not be uploaded.");
    } finally {
      setSaving(false);
    }
  }

  async function downloadNote(note) {
    setError("");
    try {
      const { data } = await api.get(`${endpoint}${note.id}/download/`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = note.file_name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "The PDF could not be downloaded.");
    }
  }

  async function deleteNote(noteId) {
    setError("");
    try {
      await api.delete(`${endpoint}${noteId}/`);
      setNotes((current) => current.filter((note) => note.id !== noteId));
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "The PDF could not be deleted.");
    }
  }

  return (
    <div>
      <header className="page-head">
        <div>
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">
            {isPaperLibrary ? "Examination archive" : "Learning resources"} · {canUpload ? "Faculty workspace" : "Student workspace"}
          </p>
          <h1 className="page-title mt-2">{heading}</h1>
          <p className="lede">
            {canUpload
              ? (isPaperLibrary
                ? "Share previous exam papers with the students taking your subjects."
                : "Upload course PDFs for students in your assigned sections.")
              : (isPaperLibrary
                ? "Browse and download previous exam papers for your subjects."
                : "Download PDFs shared by your teachers for your subjects.")}
          </p>
        </div>
        <span className="badge">
          <FileText size={12} />
          {isPaperLibrary ? "Past papers" : "Course PDFs"}
        </span>
      </header>

      {error && (
        <div role="alert" className="alert alert-error mb-5">
          {error}
        </div>
      )}

      <div className={canUpload ? "grid gap-5 xl:grid-cols-[0.8fr_1.2fr]" : ""}>
        {canUpload && (
          <form className="panel h-fit" onSubmit={uploadNote}>
            <div className="mb-5 border-b border-[var(--line-soft)] pb-4">
              <p className="eyebrow">
                <Upload size={12} />
                {isPaperLibrary ? "Add to archive" : "Add to library"}
              </p>
              <h2 className="section-title mt-1.5">
                {isPaperLibrary ? "Upload question paper" : "Upload subject PDF"}
              </h2>
            </div>

            <label className="form-label mb-1.5" htmlFor="note-subject">Subject</label>
            <select id="note-subject" className="field mb-4" required value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value="">Select an assigned subject</option>
              {subjects.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
            </select>

            <label className="form-label mb-1.5" htmlFor="note-title">Title</label>
            <input id="note-title" className="field mb-4" maxLength={160} required value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isPaperLibrary ? "e.g. 2024 end-semester paper" : "e.g. Unit 1 lecture notes"} />

            {isPaperLibrary && (
              <>
                <label className="form-label mb-1.5" htmlFor="exam-year">Exam year</label>
                <input id="exam-year" className="field mb-4" type="number" min="1950" max={new Date().getFullYear()} required value={examYear} onChange={(event) => setExamYear(event.target.value)} placeholder={String(new Date().getFullYear() - 1)} />
              </>
            )}

            <label className="form-label mb-1.5" htmlFor="note-description">
              Description <span className="font-normal text-[var(--ink-faint)]">(optional)</span>
            </label>
            <textarea id="note-description" className="field mb-4 min-h-24 resize-y" maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What should students know about this resource?" />

            <label className="form-label mb-1.5" htmlFor="note-file">
              PDF file <span className="font-normal text-[var(--ink-faint)]">(max 20 MB)</span>
            </label>
            <input id="note-file" className="field mb-5" type="file" accept="application/pdf,.pdf" required onChange={(event) => setFile(event.target.files?.[0] || null)} />

            <button disabled={saving || !subjects.length} className="btn btn-primary btn-block !py-2.5">
              <Upload size={15} />
              {saving ? "Uploading…" : isPaperLibrary ? "Upload question paper" : "Upload PDF"}
            </button>
          </form>
        )}

        <section className="panel panel-flush">
          <div className="section-head border-b border-[var(--line)] !mb-0 !p-5">
            <div>
              <p className="eyebrow eyebrow--muted">Archive index</p>
              <h2 className="section-title mt-1">
                {isPaperLibrary ? "Available past papers" : canUpload ? "Shared subject PDFs" : "Notes from your teachers"}
              </h2>
              <p className="section-sub">
                {notes.length} {notes.length === 1 ? "PDF" : "PDFs"}
              </p>
            </div>
            <span className="badge badge-accent">{isPaperLibrary ? "Papers" : "Notes"}</span>
          </div>

          {loading ? (
            <p className="px-5 py-12 text-center text-[13px] text-[var(--ink-muted)]">Loading subject PDFs…</p>
          ) : notes.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {notes.map((note) => (
                <article key={note.id} className="flex items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--row-hover)]">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px] border border-[var(--line)] bg-[var(--paper)] text-[var(--accent)]">
                      <FileText size={18} strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="eyebrow !text-[10px]">
                        {note.subject_code} · {note.subject_name}{isPaperLibrary ? ` · ${note.exam_year}` : ""}
                      </p>
                      <h3 className="display mt-1 break-words text-base font-semibold">{note.title}</h3>
                      {note.description && (
                        <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-5 text-[var(--ink-soft)]">{note.description}</p>
                      )}
                      <p className="mt-2 font-mono text-[10px] tracking-[0.03em] text-[var(--ink-faint)]">
                        {note.file_name} · Uploaded by {note.uploaded_by_name || "faculty"} · {new Date(note.uploaded_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button aria-label={`Download ${note.title}`} title="Download PDF" onClick={() => downloadNote(note)} className="btn-icon hover:!text-[var(--accent)]">
                      <Download size={16} />
                    </button>
                    {canUpload && (user?.role !== "faculty" || note.uploaded_by_id === user.id) && (
                      <button aria-label={`Delete ${note.title}`} title="Delete PDF" onClick={() => deleteNote(note.id)} className="btn-icon btn-icon-danger">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div>
                <BookOpen className="empty-icon" size={28} strokeWidth={1.5} />
                <p className="empty-title">{isPaperLibrary ? "No previous papers yet" : "No subject PDFs yet"}</p>
                <p className="empty-sub mx-auto">
                  {canUpload
                    ? (isPaperLibrary
                      ? "Upload a past paper and it will be available to students assigned to that subject."
                      : "Upload a PDF and it will be available to students assigned to that subject.")
                    : (isPaperLibrary
                      ? "Your teachers’ uploaded question papers will appear here."
                      : "Your teacher’s uploaded notes will appear here.")}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
