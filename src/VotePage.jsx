import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CircleCheck, Copy, Download, TriangleAlert } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const primary = `inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#003728] px-8 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] disabled:opacity-60 ${focus}`;
const secondary = `inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#003728] px-8 py-3 text-sm font-bold text-[#003728] hover:bg-[#CCE5D9] disabled:opacity-60 ${focus}`;

const photoUrl = (path) => (path ? supabase.storage.from("candidate-photos").getPublicUrl(path).data.publicUrl : null);

function Avatar({ candidate, size = "h-24 w-24" }) {
  const url = photoUrl(candidate.photo_path);
  return url ? (
    <img src={url} alt={candidate.name} className={`${size} shrink-0 rounded-xl object-cover`} />
  ) : (
    <div className={`${size} grid shrink-0 place-items-center rounded-xl bg-[#CCE5D9] text-2xl font-bold text-[#003728]`}>
      {candidate.name.charAt(0)}
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <div className="space-y-3 rounded-2xl border border-[#D4E1D9] bg-white p-8 text-center">
      <h1 className={`${heading} text-2xl`}>{title}</h1>
      <div className="text-[#404944]">{children}</div>
      <Link to="/dashboard" className={`${secondary} mx-auto max-w-xs`}>Back to dashboard</Link>
    </div>
  );
}

export default function VotePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [election, setElection] = useState(null);
  const [uid, setUid] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [problem, setProblem] = useState(null); // { title, text }
  const [step, setStep] = useState("choose"); // choose | review | done
  const [choice, setChoice] = useState(null);
  const [receipt, setReceipt] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");
    setUid(session.user.id);

    const { data: me } = await supabase.from("profiles").select("status").eq("id", session.user.id).single();
    if (me?.status !== "approved") return navigate("/status");

    const { data: e, error: eError } = await supabase
      .from("elections")
      .select("id, title, description, starts_at, ends_at, is_published")
      .eq("id", id)
      .maybeSingle();
    setLoading(false);
    if (eError || !e || !e.is_published) {
      return setProblem({ title: "Election not found", text: "This election does not exist or is not available." });
    }
    setElection(e);

    const now = new Date();
    if (now < new Date(e.starts_at)) {
      return setProblem({ title: "Voting has not opened", text: `Voting opens ${new Date(e.starts_at).toLocaleString()}.` });
    }
    if (now >= new Date(e.ends_at)) {
      return setProblem({ title: "Voting has closed", text: "This election is over. You can view the results from your dashboard." });
    }

    const { data: voted } = await supabase
      .from("participation")
      .select("election_id")
      .eq("election_id", id)
      .maybeSingle();
    if (voted) {
      return setProblem({ title: "You have already voted", text: "Each voter can vote once in an election. Your vote has been recorded." });
    }

    const { data: list, error: cError } = await supabase
      .from("candidates")
      .select("id, name, party, manifesto, photo_path")
      .eq("election_id", id)
      .order("created_at");
    if (cError) return setProblem({ title: "Something went wrong", text: cError.message });
    setCandidates(list);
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

  async function submitVote() {
    setBusy(true);
    setError("");
    const { data, error } = await supabase.rpc("cast_vote", { p_election: id, p_candidate: choice.id });
    setBusy(false);
    if (error) return setError(error.message);
    setReceipt(data);
    // Kept only in this browser, never in the database, so the ballot stays secret
    try {
      localStorage.setItem(`evote:receipt:${uid}:${id}`, JSON.stringify({ code: data, savedAt: new Date().toISOString() }));
    } catch {
      /* storage unavailable: the voter can still copy or download the code */
    }
    setStep("done");
  }

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(receipt);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function downloadReceipt() {
    const text = [
      "e-Vote verification receipt",
      `Election: ${election.title}`,
      `Receipt code: ${receipt}`,
      `Saved: ${new Date().toLocaleString()}`,
      "",
      "This code shows your ballot was counted. It does not show who you voted for.",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `e-vote-receipt-${receipt}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {loading && <p className="text-[#404944]">Loading...</p>}

        {problem && <Notice title={problem.title}>{problem.text}</Notice>}

        {!problem && election && step === "choose" && (
          <div className="space-y-6">
            <div>
              <h1 className={`${heading} text-3xl`}>{election.title}</h1>
              <p className="mt-1 text-[#404944]">Choose one candidate. You will review your choice before it is submitted.</p>
            </div>

            <div role="radiogroup" aria-label="Candidates" className="grid gap-4 md:grid-cols-2">
              {candidates.map((c) => {
                const selected = choice?.id === c.id;
                return (
                  <div key={c.id} className={`rounded-2xl border-2 bg-white p-4 ${selected ? "border-[#003728] bg-[#EAF3EE]" : "border-[#D4E1D9]"}`}>
                    <label className="flex cursor-pointer gap-4">
                      <input
                        type="radio"
                        name="candidate"
                        checked={selected}
                        onChange={() => setChoice(c)}
                        className={`mt-1 h-5 w-5 shrink-0 accent-[#003728] ${focus}`}
                      />
                      <Avatar candidate={c} />
                      <span className="min-w-0">
                        <span className={`${heading} block text-lg`}>{c.name}</span>
                        {c.party && <span className="block text-sm text-[#404944]">{c.party}</span>}
                      </span>
                    </label>
                    {c.manifesto && (
                      <details className="mt-3 text-sm text-[#404944]">
                        <summary className="cursor-pointer font-bold text-[#003728]">Read manifesto</summary>
                        <p className="mt-2 whitespace-pre-line">{c.manifesto}</p>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mx-auto max-w-sm">
              <button onClick={() => setStep("review")} disabled={!choice} className={primary}>Review my choice</button>
            </div>
          </div>
        )}

        {!problem && election && step === "review" && choice && (
          <div className="mx-auto max-w-md space-y-5 rounded-2xl border border-[#D4E1D9] bg-white p-8">
            <h1 className={`${heading} text-2xl`}>Confirm your vote</h1>
            <p className="text-sm text-[#404944]">{election.title}</p>
            <div className="flex items-center gap-4 rounded-xl bg-[#EAF3EE] p-4">
              <Avatar candidate={choice} size="h-20 w-20" />
              <div>
                <p className={`${heading} text-xl`}>{choice.name}</p>
                {choice.party && <p className="text-sm text-[#404944]">{choice.party}</p>}
              </div>
            </div>
            <p className="flex items-start gap-2 rounded-lg bg-[#FFF4D6] px-4 py-3 text-sm text-[#4D3B00]">
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />
              Your vote cannot be changed after you submit it.
            </p>
            {error && <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{error}</p>}
            <button onClick={submitVote} disabled={busy} className={primary}>{busy ? "Submitting..." : "Submit my vote"}</button>
            <button onClick={() => { setStep("choose"); setError(""); }} disabled={busy} className={secondary}>Change my choice</button>
          </div>
        )}

        {step === "done" && (
          <div className="mx-auto max-w-md space-y-5 rounded-2xl border border-[#D4E1D9] bg-white p-8 text-center">
            <CircleCheck className="mx-auto text-[#0B4F3C]" size={44} />
            <h1 className={`${heading} text-2xl`}>Your vote has been recorded</h1>
            <div className="rounded-xl bg-[#EAF3EE] p-5">
              <p className="text-sm text-[#404944]">Your verification receipt</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-[#003728]">{receipt}</p>
            </div>
            <p className="text-sm text-[#404944]">
              A copy is kept in this browser and shown on your dashboard. It is not stored on our servers, so download it to keep it safe. It does not reveal who you voted for.
            </p>
            <button onClick={copyReceipt} className={secondary}><Copy size={16} /> {copied ? "Copied" : "Copy receipt code"}</button>
            <button onClick={downloadReceipt} className={secondary}><Download size={16} /> Download receipt</button>
            <button onClick={() => navigate("/dashboard")} className={primary}>Back to dashboard</button>
          </div>
        )}
      </main>
    </div>
  );
}