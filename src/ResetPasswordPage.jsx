import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Vote, CircleCheck } from "lucide-react";
import { supabase } from "./lib/supabase";
import PasswordField from "./PasswordField";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const primary = `inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#003728] px-8 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] disabled:opacity-60 ${focus}`;
const input = `mt-1 w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-3 font-normal ${focus}`;
const heading = "font-['Mulish'] font-bold";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("checking"); // checking | ready | invalid | done
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The link in the reset email signs the user in with a short-lived recovery session
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStatus("ready");
    });
    const timer = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setStatus((current) => (current === "checking" ? (session ? "ready" : "invalid") : current));
    }, 1500);
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password.length < 8) return setError("Your password must be at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(error.message);
    setStatus("done");
  }

  return (
    <div className="min-h-screen bg-[#F2F4F1] font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');`}</style>

      <header className="bg-[#0B4F3C] text-white">
        <div className="mx-auto flex max-w-6xl items-center px-6 py-4">
          <Link to="/" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]"><Vote size={20} /></span>
            <span className={`${heading} text-xl`}>e-Vote</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-10">
        <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-sm sm:p-8">
          {status === "checking" && <p className="text-[#404944]">Checking your reset link...</p>}

          {status === "invalid" && (
            <div className="space-y-4 text-center">
              <h1 className={`${heading} text-2xl`}>This link has expired</h1>
              <p className="text-[#404944]">Reset links work once and expire after a short time. Request a new one to continue.</p>
              <Link to="/auth?mode=forgot" className={primary}>Request a new link</Link>
            </div>
          )}

          {status === "ready" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h1 className={`${heading} text-2xl`}>Choose a new password</h1>
              <PasswordField label="New password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
              <PasswordField label="Confirm new password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
              {error && <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{error}</p>}
              <button type="submit" disabled={busy} className={primary}>{busy ? "Saving..." : "Save new password"}</button>
            </form>
          )}

          {status === "done" && (
            <div className="space-y-4 text-center">
              <CircleCheck className="mx-auto text-[#0B4F3C]" size={40} />
              <h1 className={`${heading} text-2xl`}>Password updated</h1>
              <p className="text-[#404944]">Your new password is saved and you are signed in.</p>
              <button onClick={() => navigate("/status")} className={primary}>Continue</button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}