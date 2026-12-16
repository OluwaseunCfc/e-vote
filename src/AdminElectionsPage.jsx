import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2, Users, Eye, EyeOff, ChartColumn } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const btn = `inline-flex items-center justify-center gap-1 rounded-full px-5 py-2 text-sm font-bold disabled:opacity-60 ${focus}`;
const solid = `${btn} bg-[#003728] text-white hover:bg-[#0B4F3C]`;
const outline = `${btn} border border-[#003728] text-[#003728] hover:bg-[#CCE5D9]`;
const danger = `${btn} border border-[#BA1A1A] text-[#BA1A1A] hover:bg-[#FFDAD6]`;
const input = `mt-1 w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-2 font-normal ${focus}`;

const TYPES = [
  ["presidential", "Presidential"],
  ["governorship", "Governorship"],
  ["senatorial", "Senatorial"],
  ["university", "University"],
  ["other", "Other"],
];

const EMPTY_FORM = { title: "", description: "", election_type: "presidential", starts_at: "", ends_at: "" };
const EMPTY_CANDIDATE = { name: "", party: "", manifesto: "", file: null };

const toInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function stateOf(e, now) {
  if (!e.is_published) return ["Draft", "bg-[#E1E3E0] text-[#404944]"];
  if (now < new Date(e.starts_at).getTime()) return ["Scheduled", "bg-[#CCE5D9] text-[#1F352C]"];
  if (now < new Date(e.ends_at).getTime()) return ["Open for voting", "bg-[#96D3BA] text-[#003728]"];
  return ["Closed", "bg-[#FFDAD6] text-[#93000A]"];
}

const photoUrl = (path) => (path ? supabase.storage.from("candidate-photos").getPublicUrl(path).data.publicUrl : null);

export default function AdminElectionsPage() {
  const navigate = useNavigate();
  const [authorised, setAuthorised] = useState(null);
  const [elections, setElections] = useState([]);
  const [editing, setEditing] = useState(null); // null | "new" | election id
  const [form, setForm] = useState(EMPTY_FORM);
  const [openId, setOpenId] = useState(null);
  const [cand, setCand] = useState(EMPTY_CANDIDATE);
  const [fileKey, setFileKey] = useState(0);
  const [editingCand, setEditingCand] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) return setAuthorised(false);
    setAuthorised(true);
    const { data, error } = await supabase
      .from("elections")
      .select("*, candidates(*)")
      .order("starts_at", { ascending: false });
    if (error) setError(error.message);
    else setElections(data);
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const canEdit = (e) => !e.is_published || now < new Date(e.starts_at).getTime();

  function startNew() {
    setForm(EMPTY_FORM);
    setEditing("new");
    setError("");
  }

  function startEdit(e) {
    setForm({
      title: e.title,
      description: e.description || "",
      election_type: e.election_type,
      starts_at: toInput(e.starts_at),
      ends_at: toInput(e.ends_at),
    });
    setEditing(e.id);
    setError("");
  }

  async function saveElection(ev) {
    ev.preventDefault();
    const starts = new Date(form.starts_at);
    const ends = new Date(form.ends_at);
    if (!(ends > starts)) return setError("The end time must be after the start time.");
    setBusy(true);
    setError("");
    const values = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      election_type: form.election_type,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
    };
    const { error } = editing === "new"
      ? await supabase.from("elections").insert(values)
      : await supabase.from("elections").update(values).eq("id", editing);
    setBusy(false);
    if (error) return setError(error.message);
    setEditing(null);
    await load();
  }

  async function togglePublish(e) {
    setError("");
    if (!e.is_published) {
      if (e.candidates.length < 2) return setError("Add at least 2 candidates before publishing.");
      if (new Date(e.ends_at) <= new Date()) return setError("This election's end time has already passed. Edit the dates first.");
    } else if (Date.now() >= new Date(e.starts_at)) {
      return setError("A running or closed election cannot be unpublished.");
    }
    const { error } = await supabase.from("elections").update({ is_published: !e.is_published }).eq("id", e.id);
    if (error) return setError(error.message);
    await load();
  }

  async function deleteElection(e) {
    const [label] = stateOf(e, now);
    if (label === "Open for voting") return setError("An election cannot be deleted while voting is open.");

    if (label === "Draft") {
      if (!window.confirm(`Delete "${e.title}" and all its candidates?`)) return;
    } else {
      const warning = label === "Closed"
        ? "This permanently erases the election, its candidates, every recorded ballot and the results. It cannot be undone."
        : "This permanently erases the election and its candidates. It cannot be undone.";
      const typed = window.prompt(`${warning}\n\nType the election title to confirm:\n${e.title}`);
      if (typed === null) return;
      if (typed.trim() !== e.title.trim()) return setError("The title you typed did not match, so nothing was deleted.");
    }

    setError("");
    const paths = e.candidates.map((c) => c.photo_path).filter(Boolean);
    const { error } = await supabase.from("elections").delete().eq("id", e.id);
    if (error) return setError(error.message);
    if (paths.length) await supabase.storage.from("candidate-photos").remove(paths);
    if (openId === e.id) setOpenId(null);
    await load();
  }

  function pickFile(ev) {
    const file = ev.target.files[0];
    if (file && file.size > 2 * 1024 * 1024) {
      ev.target.value = "";
      setCand({ ...cand, file: null });
      return setError("The photo must be 2 MB or smaller.");
    }
    setError("");
    setCand({ ...cand, file: file || null });
  }

  function resetCandidateForm() {
    setEditingCand(null);
    setRemovePhoto(false);
    setCand(EMPTY_CANDIDATE);
    setFileKey((k) => k + 1);
  }

  function startEditCandidate(c) {
    setEditingCand(c);
    setRemovePhoto(false);
    setCand({ name: c.name, party: c.party || "", manifesto: c.manifesto || "", file: null });
    setFileKey((k) => k + 1);
    setError("");
  }

  async function saveCandidate(ev, election) {
    ev.preventDefault();
    setBusy(true);
    setError("");

    let newPath = null;
    if (cand.file) {
      const ext = cand.file.type === "image/png" ? "png" : cand.file.type === "image/webp" ? "webp" : "jpg";
      newPath = `${election.id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("candidate-photos").upload(newPath, cand.file, { contentType: cand.file.type });
      if (up.error) {
        setBusy(false);
        return setError("The photo did not upload. Use a JPG, PNG or WebP under 2 MB.");
      }
    }

    const values = {
      name: cand.name.trim(),
      party: cand.party.trim() || null,
      manifesto: cand.manifesto.trim() || null,
    };

    let result;
    let oldPhoto = null;
    if (editingCand) {
      if (newPath) {
        values.photo_path = newPath;
        oldPhoto = editingCand.photo_path;
      } else if (removePhoto) {
        values.photo_path = null;
        oldPhoto = editingCand.photo_path;
      }
      result = await supabase.from("candidates").update(values).eq("id", editingCand.id);
    } else {
      result = await supabase.from("candidates").insert({ ...values, election_id: election.id, photo_path: newPath });
    }

    if (result.error) {
      // Do not leave an orphaned photo behind if the save failed
      if (newPath) await supabase.storage.from("candidate-photos").remove([newPath]);
      setBusy(false);
      return setError(result.error.message);
    }
    if (oldPhoto) await supabase.storage.from("candidate-photos").remove([oldPhoto]);
    setBusy(false);
    resetCandidateForm();
    await load();
  }

  async function removeCandidate(c) {
    if (!window.confirm(`Remove ${c.name}?`)) return;
    if (c.photo_path) await supabase.storage.from("candidate-photos").remove([c.photo_path]);
    const { error } = await supabase.from("candidates").delete().eq("id", c.id);
    if (error) return setError(error.message);
    if (editingCand?.id === c.id) resetCandidateForm();
    await load();
  }

  return (
    <div>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {authorised === null && <p className="text-[#404944]">Loading...</p>}

        {authorised === false && (
          <div className="mx-auto max-w-md rounded-2xl border border-[#D4E1D9] bg-white p-8 text-center">
            <h1 className={`${heading} text-2xl`}>Not authorised</h1>
            <p className="mt-2 text-[#404944]">This page is only for the e-Vote administrator.</p>
            <Link to="/status" className="mt-4 inline-block font-bold text-[#003728] underline">Go to my account</Link>
          </div>
        )}

        {authorised && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className={`${heading} text-3xl`}>Elections</h1>
              {editing === null && <button onClick={startNew} className={solid}><Plus size={16} /> New election</button>}
            </div>

            {error && <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{error}</p>}

            {editing !== null && (
              <form onSubmit={saveElection} className="grid gap-4 rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-sm sm:grid-cols-2">
                <h2 className={`${heading} text-xl sm:col-span-2`}>{editing === "new" ? "New election" : "Edit election"}</h2>
                <label className="text-sm font-bold sm:col-span-2">Title
                  <input required value={form.title} onChange={set("title")} placeholder="e.g. 2027 Presidential Practice Election" className={input} />
                </label>
                <label className="text-sm font-bold sm:col-span-2">Description (optional)
                  <textarea rows="2" value={form.description} onChange={set("description")} className={input} />
                </label>
                <label className="text-sm font-bold">Type
                  <select value={form.election_type} onChange={set("election_type")} className={input}>
                    {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <div className="hidden sm:block" />
                <label className="text-sm font-bold">Voting opens
                  <input required type="datetime-local" value={form.starts_at} onChange={set("starts_at")} className={input} />
                </label>
                <label className="text-sm font-bold">Voting closes
                  <input required type="datetime-local" value={form.ends_at} onChange={set("ends_at")} className={input} />
                </label>
                <p className="text-xs text-[#707974] sm:col-span-2">Times use your device's time zone.</p>
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" disabled={busy} className={solid}>{busy ? "Saving..." : "Save election"}</button>
                  <button type="button" onClick={() => { setEditing(null); setError(""); }} className={`${btn} border border-[#BFC9C3]`}>Cancel</button>
                </div>
              </form>
            )}

            {elections.length === 0 && editing === null && (
              <p className="rounded-2xl bg-white p-8 text-center text-[#404944]">No elections yet. Create your first one.</p>
            )}

            <ul className="space-y-4">
              {elections.map((e) => {
                const [label, tone] = stateOf(e, now);
                const editable = canEdit(e);
                const open = openId === e.id;
                return (
                  <li key={e.id} className="rounded-2xl border border-[#D4E1D9] bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className={`${heading} text-xl`}>{e.title}</h2>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone}`}>{label}</span>
                        </div>
                        <p className="text-sm text-[#404944]">
                          {TYPES.find(([v]) => v === e.election_type)?.[1]} · {new Date(e.starts_at).toLocaleString()} to {new Date(e.ends_at).toLocaleString()}
                        </p>
                        {e.description && <p className="mt-1 text-sm text-[#404944]">{e.description}</p>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => { setOpenId(open ? null : e.id); resetCandidateForm(); }} className={outline}>
                          <Users size={16} /> Candidates ({e.candidates.length})
                        </button>
                        {label === "Closed" && (
                          <Link to={`/results/${e.id}`} className={outline}><ChartColumn size={16} /> Results</Link>
                        )}
                        {editable && <button onClick={() => startEdit(e)} className={outline}><Pencil size={16} /> Edit</button>}
                        {(!e.is_published || now < new Date(e.starts_at).getTime()) && (
                          <button onClick={() => togglePublish(e)} className={solid}>
                            {e.is_published ? <><EyeOff size={16} /> Unpublish</> : <><Eye size={16} /> Publish</>}
                          </button>
                        )}
                        {label !== "Open for voting" && <button onClick={() => deleteElection(e)} className={danger}><Trash2 size={16} /> Delete</button>}
                      </div>
                    </div>

                    {open && (
                      <div className="mt-5 space-y-4 border-t border-[#E1E3E0] pt-5">
                        {e.candidates.length === 0 && <p className="text-sm text-[#404944]">No candidates yet.</p>}
                        <ul className="grid gap-3 md:grid-cols-2">
                          {e.candidates.map((c) => (
                            <li key={c.id} className="flex gap-3 rounded-xl bg-[#F2F4F1] p-3">
                              {photoUrl(c.photo_path) ? (
                                <img src={photoUrl(c.photo_path)} alt={c.name} className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                              ) : (
                                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-lg bg-[#CCE5D9] text-xl font-bold text-[#003728]">{c.name.charAt(0)}</div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className={`${heading} truncate`}>{c.name}</p>
                                {c.party && <p className="text-sm text-[#404944]">{c.party}</p>}
                                {c.manifesto && <p className="line-clamp-2 text-xs text-[#404944]">{c.manifesto}</p>}
                              </div>
                              {!e.is_published && (
                                <div className="flex gap-1 self-start">
                                  <button onClick={() => startEditCandidate(c)} aria-label={`Edit ${c.name}`} className={`rounded-md p-1 text-[#003728] ${focus}`}>
                                    <Pencil size={16} />
                                  </button>
                                  <button onClick={() => removeCandidate(c)} aria-label={`Remove ${c.name}`} className={`rounded-md p-1 text-[#BA1A1A] ${focus}`}>
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>

                        {!e.is_published ? (
                          <form onSubmit={(ev) => saveCandidate(ev, e)} className="grid gap-3 rounded-xl border border-[#D4E1D9] p-4 sm:grid-cols-2">
                            <h3 className={`${heading} sm:col-span-2`}>{editingCand ? `Edit ${editingCand.name}` : "Add a candidate"}</h3>
                            <label className="text-sm font-bold">Name
                              <input required value={cand.name} onChange={(ev) => setCand({ ...cand, name: ev.target.value })} className={input} />
                            </label>
                            <label className="text-sm font-bold">Party or ticket (optional)
                              <input value={cand.party} onChange={(ev) => setCand({ ...cand, party: ev.target.value })} className={input} />
                            </label>
                            <label className="text-sm font-bold sm:col-span-2">Manifesto (optional)
                              <textarea rows="3" maxLength={1500} value={cand.manifesto} onChange={(ev) => setCand({ ...cand, manifesto: ev.target.value })} className={input} />
                            </label>
                            <label className="text-sm font-bold sm:col-span-2">
                              {editingCand?.photo_path ? "Replace photo (optional, JPG, PNG or WebP, max 2 MB)" : "Photo (optional, JPG, PNG or WebP, max 2 MB)"}
                              <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickFile} className={input} />
                            </label>
                            {editingCand?.photo_path && !cand.file && (
                              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                                <input type="checkbox" checked={removePhoto} onChange={(ev) => setRemovePhoto(ev.target.checked)} className="h-4 w-4 accent-[#003728]" />
                                Remove the current photo
                              </label>
                            )}
                            <div className="flex gap-2 sm:col-span-2">
                              <button type="submit" disabled={busy} className={solid}>
                                {busy ? "Saving..." : editingCand ? "Save changes" : "Add candidate"}
                              </button>
                              {editingCand && (
                                <button type="button" onClick={() => { resetCandidateForm(); setError(""); }} className={`${btn} border border-[#BFC9C3]`}>Cancel</button>
                              )}
                            </div>
                          </form>
                        ) : (
                          <p className="text-sm text-[#707974]">Candidates are locked once an election is published. Unpublish it before it opens to change them.</p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}