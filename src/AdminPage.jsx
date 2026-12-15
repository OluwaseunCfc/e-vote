import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Vote, LogOut, RefreshCw, Search, Check, X, Trash2 } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const btn = `inline-flex items-center justify-center gap-1 rounded-full px-5 py-2 text-sm font-bold disabled:opacity-60 ${focus}`;
const input = `w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-2 ${focus}`;

const TABS = [
  ["pending", "Pending review"],
  ["approved", "Approved"],
  ["declined", "Declined"],
  ["incomplete", "No selfie yet"],
];

function tabOf(row) {
  if (row.status === "pending") return row.selfie_path ? "pending" : "incomplete";
  return row.status;
}

export default function AdminPage() {
  const navigate = useNavigate();
  const [authorised, setAuthorised] = useState(null);
  const [rows, setRows] = useState([]);
  const [urls, setUrls] = useState({});
  const [tab, setTab] = useState("pending");
  const [query, setQuery] = useState("");
  const [declining, setDeclining] = useState(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");

    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      setLoading(false);
      return setAuthorised(false);
    }
    setAuthorised(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, status, voter_id, selfie_path, decline_reason, created_at")
      .neq("id", session.user.id)
      .order("created_at", { ascending: false });
    if (error) {
      setLoading(false);
      return setError(error.message);
    }
    setRows(data);

    // Selfies are private, so each one is shown through a link that expires after 10 minutes
    const paths = data.filter((r) => r.selfie_path).map((r) => r.selfie_path);
    if (paths.length) {
      const { data: signed } = await supabase.storage.from("selfies").createSignedUrls(paths, 600);
      setUrls(Object.fromEntries((signed || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])));
    } else {
      setUrls({});
    }
    setLoading(false);
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, declined: 0, incomplete: 0 };
    rows.forEach((r) => { c[tabOf(r)] += 1; });
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) => tabOf(r) === tab && (!q || `${r.full_name} ${r.email}`.toLowerCase().includes(q))
    );
  }, [rows, tab, query]);

  async function approve(id) {
    setBusyId(id);
    setError("");
    const { error } = await supabase.rpc("approve_voter", { p_user: id });
    setBusyId(null);
    if (error) return setError(error.message);
    await load();
  }

  async function decline(id) {
    if (!reason.trim()) return setError("Enter a reason so the voter knows what to fix.");
    setBusyId(id);
    setError("");
    const { error } = await supabase.rpc("decline_voter", { p_user: id, p_reason: reason.trim() });
    setBusyId(null);
    if (error) return setError(error.message);
    setDeclining(null);
    setReason("");
    await load();
  }

  async function deleteSelfie(row) {
    if (!window.confirm(`Permanently delete the selfie of ${row.full_name || row.email}?`)) return;
    setBusyId(row.id);
    setError("");
    const { data, error: removeError } = await supabase.storage.from("selfies").remove([row.selfie_path]);
    if (removeError || !data || data.length === 0) {
      setBusyId(null);
      return setError("The selfie file could not be deleted.");
    }
    const { error } = await supabase.rpc("clear_selfie", { p_user: row.id });
    setBusyId(null);
    if (error) return setError(error.message);
    await load();
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate("/");
  }

  return (
    <div className="min-h-screen bg-[#F2F4F1] font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');`}</style>

      <header className="bg-[#0B4F3C] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]"><Vote size={20} /></span>
            <span className={`${heading} text-xl`}>e-Vote Admin</span>
          </Link>
          <button onClick={signOut} className={`inline-flex items-center gap-1 rounded-md text-sm font-bold text-[#CCE5D9] hover:text-white ${focus}`}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </header>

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
              <h1 className={`${heading} text-3xl`}>Voter verification</h1>
              <button onClick={load} disabled={loading} className={`${btn} border border-[#003728] text-[#003728] hover:bg-[#CCE5D9]`}>
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div role="tablist" className="flex flex-wrap gap-2">
                {TABS.map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${focus} ${tab === id ? "bg-[#003728] text-white" : "bg-white text-[#404944] hover:bg-[#CCE5D9]"}`}
                  >
                    {label} ({counts[id]})
                  </button>
                ))}
              </div>
              <div className="relative ml-auto w-full sm:w-64">
                <Search size={16} className="absolute left-3 top-3 text-[#707974]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or email"
                  aria-label="Search voters"
                  className={`${input} pl-9`}
                />
              </div>
            </div>

            {error && <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{error}</p>}

            {visible.length === 0 && !loading && (
              <p className="rounded-2xl bg-white p-8 text-center text-[#404944]">No voters in this list.</p>
            )}

            <ul className="grid gap-4 md:grid-cols-2">
              {visible.map((row) => (
                <li key={row.id} className="flex flex-col gap-4 rounded-2xl border border-[#D4E1D9] bg-white p-5 shadow-sm sm:flex-row">
                  {row.selfie_path && (
                    <div className="shrink-0">
                      {urls[row.selfie_path] ? (
                        <a href={urls[row.selfie_path]} target="_blank" rel="noreferrer" title="Open full size">
                          <img src={urls[row.selfie_path]} alt={`Selfie of ${row.full_name}`} className="h-40 w-full rounded-xl object-cover sm:w-40" />
                        </a>
                      ) : (
                        <div className="grid h-40 w-full place-items-center rounded-xl bg-[#F2F4F1] text-sm text-[#707974] sm:w-40">Photo unavailable</div>
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className={`${heading} truncate text-lg`}>{row.full_name || "(no name)"}</p>
                      <p className="truncate text-sm text-[#404944]">{row.email}</p>
                      {row.phone && <p className="text-sm text-[#404944]">{row.phone}</p>}
                      <p className="text-xs text-[#707974]">Registered {new Date(row.created_at).toLocaleDateString()}</p>
                    </div>

                    {row.voter_id && <p className="font-mono text-sm font-bold text-[#003728]">{row.voter_id}</p>}
                    {row.status === "declined" && row.decline_reason && (
                      <p className="text-sm text-[#93000A]">Reason: {row.decline_reason}</p>
                    )}

                    {declining === row.id ? (
                      <div className="space-y-2">
                        <input
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Reason, e.g. face not clearly visible"
                          aria-label="Reason for declining"
                          className={input}
                        />
                        <div className="flex gap-2">
                          <button onClick={() => decline(row.id)} disabled={busyId === row.id} className={`${btn} bg-[#BA1A1A] text-white hover:bg-[#93000A]`}>
                            Confirm decline
                          </button>
                          <button onClick={() => { setDeclining(null); setReason(""); setError(""); }} className={`${btn} border border-[#BFC9C3]`}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {row.selfie_path && row.status !== "approved" && (
                          <button onClick={() => approve(row.id)} disabled={busyId === row.id} className={`${btn} bg-[#003728] text-white hover:bg-[#0B4F3C]`}>
                            <Check size={16} /> Approve
                          </button>
                        )}
                        {row.status === "pending" && row.selfie_path && (
                          <button onClick={() => { setDeclining(row.id); setReason(""); setError(""); }} className={`${btn} border border-[#BA1A1A] text-[#BA1A1A] hover:bg-[#FFDAD6]`}>
                            <X size={16} /> Decline
                          </button>
                        )}
                        {row.status !== "pending" && row.selfie_path && (
                          <button onClick={() => deleteSelfie(row)} disabled={busyId === row.id} className={`${btn} border border-[#BFC9C3] text-[#404944] hover:bg-[#F2F4F1]`}>
                            <Trash2 size={16} /> Delete selfie
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}