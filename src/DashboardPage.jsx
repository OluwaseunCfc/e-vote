import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Vote, CircleCheck, CalendarClock, ChartColumn, Users, Copy } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const btn = `inline-flex items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-bold ${focus}`;

const TYPE_LABELS = {
  presidential: "Presidential",
  governorship: "Governorship",
  senatorial: "Senatorial",
  university: "University",
  other: "Other",
};

function timeLeft(iso, now) {
  const mins = Math.max(0, Math.floor((new Date(iso) - now) / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Receipts live only in this browser (saved when the voter cast the ballot), never in the database
function readReceipt(uid, electionId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`evote:receipt:${uid}:${electionId}`));
    return saved?.code || null;
  } catch {
    return null;
  }
}

function ElectionCard({ election, voted, now, phase, receipt }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(receipt);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <li className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4E1D9] bg-white p-5 shadow-sm">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#0B4F3C]">{TYPE_LABELS[election.election_type]}</p>
        <h3 className={`${heading} text-xl`}>{election.title}</h3>
        {election.description && <p className="text-sm text-[#404944]">{election.description}</p>}
        <p className="flex items-center gap-1 pt-1 text-sm text-[#404944]">
          <Users size={14} /> {election.candidates.length} candidates
        </p>
        <p className="text-sm text-[#404944]">
          {phase === "upcoming" && <>Opens {new Date(election.starts_at).toLocaleString()}</>}
          {phase === "open" && <>Closes {new Date(election.ends_at).toLocaleString()} ({timeLeft(election.ends_at, now)} left)</>}
          {phase === "closed" && <>Closed {new Date(election.ends_at).toLocaleString()}</>}
        </p>
      </div>

      {voted && (
        <div className="rounded-xl bg-[#F2F4F1] p-3 text-sm">
          {receipt ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[#404944]">Your receipt code</p>
                <p className="font-mono font-bold tracking-wider text-[#003728]">{receipt}</p>
              </div>
              <button onClick={copy} className={`${btn} border border-[#003728] px-4 text-[#003728] hover:bg-[#CCE5D9]`}>
                <Copy size={14} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
          ) : (
            <p className="text-[#404944]">No receipt is saved in this browser. Use the file you downloaded after voting.</p>
          )}
          {phase !== "closed" && <p className="mt-2 text-xs text-[#707974]">You can check it on the results page after the election closes.</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {voted && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#CCE5D9] px-3 py-1 text-xs font-bold text-[#1F352C]">
            <CircleCheck size={14} /> You voted
          </span>
        )}
        {phase === "open" && !voted && (
          <Link to={`/vote/${election.id}`} className={`${btn} bg-[#003728] text-white hover:bg-[#0B4F3C]`}>
            <Vote size={16} /> Vote now
          </Link>
        )}
        {phase === "upcoming" && (
          <span className="inline-flex items-center gap-1 text-sm font-bold text-[#404944]"><CalendarClock size={16} /> Not open yet</span>
        )}
        {phase === "closed" && (
          <Link to={`/results/${election.id}`} className={`${btn} border border-[#003728] text-[#003728] hover:bg-[#CCE5D9]`}>
            <ChartColumn size={16} /> View results
          </Link>
        )}
      </div>
    </li>
  );
}

function Group({ title, empty, children, count }) {
  return (
    <section className="space-y-3">
      <h2 className={`${heading} text-2xl`}>{title}</h2>
      {count === 0 ? <p className="rounded-2xl bg-white p-6 text-[#404944]">{empty}</p> : <ul className="grid gap-4 md:grid-cols-2">{children}</ul>}
    </section>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [uid, setUid] = useState(null);
  const [elections, setElections] = useState([]);
  const [votedIds, setVotedIds] = useState(new Set());
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");
    setUid(session.user.id);

    const { data: me, error: meError } = await supabase
      .from("profiles")
      .select("full_name, status, voter_id")
      .eq("id", session.user.id)
      .single();
    if (meError) return setError(meError.message);
    if (me.status !== "approved") return navigate("/status");
    setProfile(me);

    const [elec, part] = await Promise.all([
      supabase
        .from("elections")
        .select("id, title, description, election_type, starts_at, ends_at, candidates(id)")
        .eq("is_published", true),
      supabase.from("participation").select("election_id"),
    ]);
    if (elec.error) return setError(elec.error.message);
    setElections(elec.data);
    setVotedIds(new Set((part.data || []).map((p) => p.election_id)));
    setLoaded(true);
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

  // Keep open / upcoming / closed labels current without reloading the page
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const phaseOf = (e) => (now < new Date(e.starts_at) ? "upcoming" : now < new Date(e.ends_at) ? "open" : "closed");
  const inPhase = (p) => elections.filter((e) => phaseOf(e) === p);
  const open = inPhase("open").sort((a, b) => new Date(a.ends_at) - new Date(b.ends_at));
  const upcoming = inPhase("upcoming").sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  const closed = inPhase("closed").sort((a, b) => new Date(b.ends_at) - new Date(a.ends_at));

  return (
    <div>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {error && <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{error}</p>}
        {!profile && !error && <p className="text-[#404944]">Loading...</p>}

        {profile && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#003728] p-6 text-white">
              <div>
                <p className="text-sm text-[#96D3BA]">Welcome</p>
                <h1 className={`${heading} text-3xl`}>{profile.full_name}</h1>
              </div>
              <div className="rounded-xl bg-white/10 px-5 py-3 text-right">
                <p className="text-xs text-[#CCE5D9]">Your Voter ID</p>
                <p className="font-mono text-xl font-bold tracking-wider">{profile.voter_id}</p>
              </div>
            </div>

            {loaded && (
              <>
                <Group title="Open for voting" empty="No election is open right now." count={open.length}>
                  {open.map((e) => <ElectionCard key={e.id} election={e} voted={votedIds.has(e.id)} receipt={readReceipt(uid, e.id)} now={now} phase="open" />)}
                </Group>
                <Group title="Upcoming" empty="No upcoming elections." count={upcoming.length}>
                  {upcoming.map((e) => <ElectionCard key={e.id} election={e} voted={votedIds.has(e.id)} receipt={readReceipt(uid, e.id)} now={now} phase="upcoming" />)}
                </Group>
                <Group title="Closed" empty="No closed elections yet." count={closed.length}>
                  {closed.map((e) => <ElectionCard key={e.id} election={e} voted={votedIds.has(e.id)} receipt={readReceipt(uid, e.id)} now={now} phase="closed" />)}
                </Group>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}