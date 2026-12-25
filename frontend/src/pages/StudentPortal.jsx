import { useEffect, useState } from "react";
import { BookOpen, Briefcase, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap, Upload, XCircle } from "lucide-react";
import api from "../services/api";
import SubjectNotes from "./SubjectNotes";

const toneClass = {
  blue: "tone-accent",
  green: "tone-success",
  amber: "tone-warning",
  violet: "tone-accent",
};

function PortalCard({ icon: Icon, label, value, detail, tone = "blue" }) {
  return (
    <article className="stat-card">
      <span className={`stat-icon ${toneClass[tone] || "tone-accent"}`}>
        <Icon size={17} strokeWidth={1.75} />
      </span>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      <p className="stat-note">{detail}</p>
    </article>
  );
}

function PanelHeading({ title, sub, icon: Icon }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--line-soft)] pb-3.5">
      <div>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{sub}</p>
      </div>
      <Icon className="mt-1 shrink-0 text-[var(--ink-faint)]" size={18} strokeWidth={1.5} />
    </div>
  );
}

function EmptyRow({ icon: Icon, title, sub }) {
  return (
    <div className="empty-state !min-h-40 !py-7">
      <div>
        <Icon className="empty-icon" size={26} strokeWidth={1.5} />
        <p className="empty-title">{title}</p>
        {sub && <p className="empty-sub mx-auto">{sub}</p>}
      </div>
    </div>
  );
}

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function StudentPortal() {
  const [portal, setPortal] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyAssignment, setBusyAssignment] = useState(null);
  const [busyJob, setBusyJob] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState({});

  const loadPortal = () => {
    api.get("/student/portal/")
      .then(({ data }) => { setPortal(data); setError(""); })
      .catch((requestError) => { setError(requestError.response?.data?.detail || "Your student information could not be loaded."); });
  };

  useEffect(() => {
    let active = true;
    api.get("/student/portal/")
      .then(({ data }) => { if (active) setPortal(data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.detail || "Your student information could not be loaded."); });
    return () => { active = false; };
  }, []);

  const submitAssignment = async (assignmentId) => {
    setBusyAssignment(assignmentId);
    setMessage("");
    try {
      const file = selectedFiles[assignmentId];
      if (file) {
        const formData = new FormData();
        formData.append("assignment", assignmentId);
        formData.append("file", file);
        await api.post("/submissions/", formData, { headers: { "Content-Type": "multipart/form-data" } });
      } else {
        await api.post("/submissions/", { assignment: assignmentId });
      }
      setMessage("Assignment submitted successfully.");
      setSelectedFiles((current) => ({ ...current, [assignmentId]: null }));
      loadPortal();
    } catch (requestError) {
      setMessage(requestError.response?.data?.detail || "Could not submit the assignment.");
    } finally {
      setBusyAssignment(null);
    }
  };

  const applyToJob = async (jobId) => {
    setBusyJob(jobId);
    setMessage("");
    try {
      await api.post("/placement-applications/", { job: jobId });
      setMessage("Application submitted successfully.");
      loadPortal();
    } catch (requestError) {
      setMessage(requestError.response?.data?.detail || "Could not submit the application.");
    } finally {
      setBusyJob(null);
    }
  };

  if (error) return <div role="alert" className="alert alert-error">{error}</div>;
  if (!portal) return <div className="panel py-12 text-center text-[13px] text-[var(--ink-muted)]">Loading your student workspace…</div>;

  const { student, attendance, subjects, timetable, exams, assignments = [], jobs = [] } = portal;
  const rate = attendance.percentage === null ? "—" : `${attendance.percentage}%`;
  const schedule = [...timetable].sort((a, b) => a.weekday - b.weekday || a.period - b.period);
  const isErrorMessage = /could not|already|passed|failed|error/i.test(message);

  return (
    <div>
      <header className="page-head">
        <div>
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">Student workspace</p>
          <h1 className="page-title mt-2">Welcome, {student.name.split(" ")[0]}</h1>
          <p className="lede">
            {student.course || student.department} · Semester {student.semester}
            {student.section ? ` · Section ${student.section}` : ""}
            {student.academic_year ? ` · ${student.academic_year}` : ""}
          </p>
        </div>
        <span className="badge">
          <GraduationCap size={12} />
          {student.student_id}
        </span>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PortalCard icon={CalendarDays} label="Attendance" value={rate} detail={`${attendance.present_sessions} of ${attendance.total_sessions} recorded sessions`} tone="blue" />
        <PortalCard icon={CheckCircle2} label="Present" value={attendance.present_sessions} detail="Sessions marked present" tone="green" />
        <PortalCard icon={XCircle} label="Absent" value={attendance.absent_sessions} detail="Sessions marked absent" tone="amber" />
        <PortalCard icon={BookOpen} label="My subjects" value={subjects.length} detail="Subjects assigned to your section" tone="violet" />
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <article className="panel">
          <PanelHeading title="Attendance history" sub="Your latest recorded sessions" icon={CalendarDays} />
          {attendance.records.length ? (
            <div className="max-h-80 overflow-y-auto">
              {attendance.records.map((record) => (
                <div key={record.id} className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] py-3 last:border-0">
                  <div>
                    <p className="text-[13px] font-medium">{new Date(`${record.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</p>
                    <p className="mt-1 font-mono text-[10px] tracking-[0.04em] text-[var(--ink-faint)]">Recorded by {record.recorded_by_name || "campus staff"}</p>
                  </div>
                  <span className={`badge ${record.is_present ? "badge-success" : "badge-warning"}`}>
                    {record.is_present ? "Present" : "Absent"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={CalendarDays} title="No attendance recorded yet" sub="Attendance will appear here when it is recorded." />
          )}
        </article>

        <article className="panel">
          <PanelHeading title="My subjects" sub="Courses and assigned faculty" icon={BookOpen} />
          {subjects.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {subjects.map((subject) => (
                <div key={subject.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <span className="eyebrow !text-[10px]">{subject.code}</span>
                    <h3 className="mt-1 text-[13.5px] font-medium text-[var(--ink)]">{subject.name}</h3>
                    <p className="mt-1 text-[12px] text-[var(--ink-muted)]">{subject.faculty || "Faculty not assigned"} · {subject.credits} credits</p>
                  </div>
                  <span className="badge whitespace-nowrap">{subject.periods_per_week} periods/wk</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={BookOpen} title="Subjects are not assigned yet" sub="Check back after your section timetable is set up." />
          )}
        </article>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <article className="panel">
          <PanelHeading title="Weekly timetable" sub="Classes scheduled for your section" icon={Clock3} />
          {schedule.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {schedule.map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="w-20 shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">{weekdays[entry.weekday]}</span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[3px] border border-[var(--line)] bg-[var(--paper)] font-mono text-[10.5px] font-medium text-[var(--accent)]">P{entry.period}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium">{entry.subject_name}</p>
                    <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">{entry.faculty_name} · Room {entry.room_code}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={Clock3} title="No timetable published" sub="Your class schedule will show here when available." />
          )}
        </article>

        <article className="panel">
          <PanelHeading title="Upcoming exams" sub="Scheduled examinations for your section" icon={FileText} />
          {exams.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {exams.map((exam) => (
                <div key={exam.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-[13.5px] font-medium">{exam.subject_name}</p>
                    <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                      {new Date(`${exam.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · Period {exam.start_period}
                    </p>
                  </div>
                  <span className="badge">{exam.room_code}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={CalendarDays} title="No upcoming exams" sub="Scheduled exams will appear here." />
          )}
        </article>
      </section>

      {message ? (
        <div role="status" className={`alert mt-5 ${isErrorMessage ? "alert-error" : "alert-success"}`}>{message}</div>
      ) : null}

      <section className="mt-5 grid gap-5 xl:grid-cols-1">
        <article className="panel">
          <PanelHeading title="Assignments & submissions" sub="Submit your work before the due date" icon={FileText} />
          {assignments.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {assignments.map((assignment) => (
                <div key={assignment.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-[var(--ink)]">{assignment.title}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">{assignment.subject_code} · {assignment.subject} · {assignment.faculty}</p>
                      <p className="mt-1.5 text-[12px] text-[var(--ink-muted)]">Due {new Date(assignment.due_at).toLocaleString()} · Max {assignment.max_marks} marks</p>
                      {assignment.description ? <p className="mt-2 text-[12.5px] leading-5 text-[var(--ink-soft)]">{assignment.description}</p> : null}
                    </div>
                    {assignment.submission ? (
                      <span className="badge badge-success">
                        Submitted{assignment.submission.marks !== null ? ` · ${assignment.submission.marks}/${assignment.max_marks}` : ""}
                      </span>
                    ) : (
                      <span className="badge badge-warning">Pending</span>
                    )}
                  </div>
                  {!assignment.submission ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="file"
                        aria-label={`Attach file for ${assignment.title}`}
                        className="field field-auto field-sm max-w-full text-[12px]"
                        onChange={(event) => setSelectedFiles((current) => ({ ...current, [assignment.id]: event.target.files?.[0] || null }))}
                      />
                      <button type="button" disabled={busyAssignment === assignment.id} onClick={() => submitAssignment(assignment.id)} className="btn btn-primary btn-sm">
                        <Upload size={13} />
                        {busyAssignment === assignment.id ? "Submitting…" : "Submit"}
                      </button>
                    </div>
                  ) : (
                    assignment.submission.feedback ? <p className="mt-3 text-[12.5px] text-[var(--ink-soft)]">Feedback: {assignment.submission.feedback}</p> : null
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={FileText} title="No assignments published" />
          )}
        </article>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-1">
        <article className="panel">
          <PanelHeading title="Placement opportunities" sub="Apply before the deadline" icon={Briefcase} />
          {jobs.length ? (
            <div className="divide-y divide-[var(--line-soft)]">
              {jobs.map((job) => (
                <div key={job.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-[var(--ink)]">{job.title}</p>
                      <p className="mt-1 text-[12px] text-[var(--ink-muted)]">{job.company}{job.package ? ` · ${job.package}` : ""}</p>
                      {job.deadline ? <p className="mt-1 text-[12px] text-[var(--ink-muted)]">Deadline {new Date(`${job.deadline}T00:00:00`).toLocaleDateString()}</p> : null}
                      {job.description ? <p className="mt-2 text-[12.5px] leading-5 text-[var(--ink-soft)]">{job.description}</p> : null}
                      {job.eligibility ? <p className="mt-2 text-[12px] text-[var(--ink-muted)]">Eligibility: {job.eligibility}</p> : null}
                    </div>
                    {job.application ? (
                      <span className="badge badge-success">{job.application.status}</span>
                    ) : (
                      <button type="button" disabled={busyJob === job.id} onClick={() => applyToJob(job.id)} className="btn btn-primary btn-sm">
                        {busyJob === job.id ? "Applying…" : "Apply"}
                      </button>
                    )}
                  </div>
                  {job.application?.remarks ? <p className="mt-3 text-[12.5px] text-[var(--ink-soft)]">Remarks: {job.application.remarks}</p> : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={Briefcase} title="No open positions" />
          )}
        </article>
      </section>
    </div>
  );
}
