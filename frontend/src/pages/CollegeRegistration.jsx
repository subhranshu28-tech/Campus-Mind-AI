import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, CheckCircle2 } from "lucide-react";
import api from "../services/api";

export default function CollegeRegistration() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ college_name: "", college_code: "", admin_name: "", username: "", email: "", mobile_number: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  function update(event) { setForm((old) => ({ ...old, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try { const { data } = await api.post("/auth/register-college/", form); setCreated(data); }
    catch (err) {
      const detail = err.response?.data;
      setError(typeof detail === "string" ? detail : Object.entries(detail || {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`).join(" · ") || "Unable to register this college.");
    } finally { setBusy(false); }
  }

  if (created) {
    return (
      <main className="app-shell grid min-h-screen place-items-center px-5 py-10">
        <section className="w-full max-w-lg">
          <div className="panel !p-8 text-center">
            <span className="icon-tile icon-tile--on mx-auto">
              <CheckCircle2 size={21} strokeWidth={1.75} />
            </span>
            <p className="eyebrow mt-4 justify-center">Registration complete</p>
            <h1 className="page-title mt-2.5">Workspace created</h1>
            <p className="lede mx-auto mt-3">
              {created.college.name} is registered. Your college administrator username is <strong>{created.user.username}</strong>
              {created.user.mobile_number ? `, and you can sign in with ${created.user.mobile_number}` : ""}.
            </p>
            <button onClick={() => navigate("/login")} className="btn btn-primary btn-lg btn-block mt-7">
              Continue to sign in
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell grid min-h-screen place-items-center px-5 py-10">
      <form onSubmit={submit} className="w-full max-w-xl">
        <Link to="/login" className="link mb-6 inline-flex items-center gap-1.5 no-underline">
          <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
        </Link>

        <div className="mb-6">
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">
            <Building2 size={13} aria-hidden="true" />
            New institution
          </p>
          <h1 className="page-title mt-2.5">Register your college</h1>
          <p className="lede">Create an isolated CampusMind workspace for your institution.</p>
        </div>

        <div className="panel !p-6 sm:!p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["college_name", "College name", "text"],
              ["college_code", "Unique college code", "text"],
              ["admin_name", "Administrator full name", "text"],
              ["username", "Administrator username", "text"],
              ["email", "Administrator email", "email"],
              ["mobile_number", "Mobile number (optional)", "tel"],
              ["password", "Password (10+ characters)", "password"],
            ].map(([name, label, type]) => (
              <label key={name} className="form-label">
                {label}
                <input
                  required
                  name={name}
                  type={type}
                  minLength={type === "password" ? 10 : undefined}
                  value={form[name]}
                  onChange={update}
                  className="field mt-1.5"
                  autoComplete={type === "password" ? "new-password" : "off"}
                />
              </label>
            ))}
          </div>

          {error && <p role="alert" className="alert alert-error mt-4">{error}</p>}

          <button disabled={busy} className="btn btn-primary btn-lg btn-block mt-6">
            {busy ? "Creating workspace…" : "Create college workspace"}
          </button>
          <p className="mt-4 text-center text-[12px] leading-5 text-[var(--ink-faint)]">
            Registration is rate-limited. College codes must be unique. Existing data is not shared with this new workspace.
          </p>
        </div>
      </form>
    </main>
  );
}
