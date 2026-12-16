import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Trophy, Search } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const primary = `inline-flex items-center justify-center gap-2 rounded-full bg-[#003728] px-6 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] disabled:opacity-60 ${focus}`;

const photoUrl = (path) => (path ? supabase.storage.from("candidate-photos").getPublicUrl(path).data.publicUrl : null);

function Avatar({ candidate }) {
  const url = photoUrl(candidate.photo_path);
  return url ? (
    <img src={url} alt={candidate.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
  ) : (
    <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#CCE5D9] text-xl font-bold text-[#003728]">
      {candidate.name.charAt(0)}
    </div>
  );
}

const pct = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0);

export default function ResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [election, setElection] = useState(null);
  const [rows, setRows] = useState([]);
  const [turnout, setTurnout] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [receipt, setReceipt] = useState("");
  const [receiptResult, setReceiptResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");

    const { data: e } = await supabase
      .from("elections")
      .select("id, title, ends_at, is_published")
      .eq("id", id)
      .maybeSingle();
    setLoading(false);
    if (!e || !e.is_published) return setMessage("This election does not exist or is not available.");
    setElection(e);
    if (new Date() < new Date(e.ends_at)) {
      return setMessage(`Results will be available after voting closes on ${new Date(e.ends_at).toLocaleString()}.`);
    }

    const [res, turn, cands] = await Promise.all([
      supabase.rpc("get_results", { p_election: id }),
      supabase.rpc("get_turnout", { p_election: id }),
      supabase.from("candidates").select("id, name, party, photo_path").eq("election_id", id),
    ]);
    if (res.error) return setMessage(res.error.message);
    if (cands.error) return setMessage(cands.error.message);

    const votes = new Map(res.data.map((r) => [r.candidate_id, Number(r.votes)]));
    setRows(cands.data.map((c) => ({ ...c, votes: votes.get(c.id) || 0 })).sort((a, b) => b.votes - a.votes));
    if (!turn.error && turn.data?.[0]) setTurnout({ voted: Number(turn.data[0].voted), eligible: Number(turn.data[0].eligible) });
  }, [id, navigate]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  async function checkReceipt(ev) {
    ev.preventDefault();
    setChecking(true);
    setReceiptResult(null);
    const { data, error } = await supabase.rpc("verify_receipt", { p_receipt: receipt });
    setChecking(false);
    setReceiptResult(error ? "error" : data ? "found" : "missing");
  }

  const total = rows.reduce((sum, r) => sum + r.votes, 0);
  const top = rows.length ? rows[0].votes : 0;
  const leaders = total > 0 ? rows.filter((r) => r.votes === top) : [];

  return (
    <div>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
        {loading && <p className="text-[#404944]">Loading...</p>}

        {message && (
          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-8 text-center">
            {election && <h1 className={`${heading} mb-2 text-2xl`}>{election.title}</h1>}
            <p className="text-[#404944]">{message}</p>
          </div>
        )}

        {election && !message && (
          <>
            <div>
              <h1 className={`${heading} text-3xl`}>{election.title}</h1>
              <p className="text-[#404944]">Final results. Voting closed {new Date(election.ends_at).toLocaleString()}.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#003728] p-5 text-white">
                <p className="text-sm text-[#96D3BA]">Votes cast</p>
                <p className={`${heading} text-3xl`}>{total}</p>
              </div>
              {turnout && (
                <div className="rounded-2xl bg-white p-5 shadow-sm">
                  <p className="text-sm text-[#404944]">Turnout</p>
                  <p className={`${heading} text-3xl`}>{pct(turnout.voted, turnout.eligible)}%</p>
                  <p className="text-xs text-[#707974]">{turnout.voted} of {turnout.eligible} approved voters</p>
                </div>
              )}
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-sm text-[#404944]">{leaders.length > 1 ? "Result" : "Winner"}</p>
                <p className={`${heading} text-xl`}>
                  {total === 0 ? "No votes were cast" : leaders.length > 1 ? `Tie: ${leaders.map((l) => l.name).join(", ")}` : leaders[0].name}
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {rows.map((r) => {
                const isLeader = leaders.some((l) => l.id === r.id);
                return (
                  <li key={r.id} className={`flex items-center gap-4 rounded-2xl border bg-white p-4 shadow-sm ${isLeader ? "border-[#003728]" : "border-[#D4E1D9]"}`}>
                    <Avatar candidate={r} />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className={`${heading} flex items-center gap-2 text-lg`}>
                          {r.name}
                          {isLeader && <Trophy size={16} className="text-[#0B4F3C]" aria-label="Leading candidate" />}
                        </p>
                        <p className="text-sm font-bold">{r.votes} votes ({pct(r.votes, total)}%)</p>
                      </div>
                      {r.party && <p className="text-sm text-[#404944]">{r.party}</p>}
                      <div className="h-3 overflow-hidden rounded-full bg-[#E1E3E0]" role="presentation">
                        <div className="h-full rounded-full bg-[#0B4F3C]" style={{ width: `${pct(r.votes, total)}%` }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <form onSubmit={checkReceipt} className="space-y-3 rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-sm">
              <h2 className={`${heading} text-xl`}>Check your receipt</h2>
              <p className="text-sm text-[#404944]">Enter the code you saved after voting to confirm your ballot was counted. It does not show who you voted for.</p>
              <div className="flex flex-wrap gap-3">
                <input
                  value={receipt}
                  onChange={(e) => setReceipt(e.target.value)}
                  required
                  placeholder="Receipt code"
                  aria-label="Receipt code"
                  className={`min-w-0 flex-1 rounded-lg border border-[#BFC9C3] px-4 py-3 font-mono uppercase ${focus}`}
                />
                <button type="submit" disabled={checking} className={primary}><Search size={16} /> {checking ? "Checking..." : "Check"}</button>
              </div>
              {receiptResult === "found" && <p role="status" className="font-bold text-[#0B4F3C]">Your ballot was counted.</p>}
              {receiptResult === "missing" && <p role="status" className="font-bold text-[#93000A]">No ballot matches this code. Check the code and try again.</p>}
              {receiptResult === "error" && <p role="alert" className="font-bold text-[#93000A]">The check could not be completed. Try again.</p>}
            </form>
          </>
        )}
      </main>
    </div>
  );
}