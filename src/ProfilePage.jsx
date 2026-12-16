import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const heading = "font-['Mulish'] font-bold";
const btn = `inline-flex items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-bold disabled:opacity-60 ${focus}`;
const solid = `${btn} bg-[#003728] text-white hover:bg-[#0B4F3C]`;
const outline = `${btn} border border-[#003728] text-[#003728] hover:bg-[#CCE5D9]`;
const danger = `${btn} bg-[#BA1A1A] text-white hover:bg-[#93000A]`;
const input = `mt-1 w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-3 font-normal ${focus}`;

function initialsOf(name, email) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (email || "?")[0].toUpperCase();
}

function Msg({ msg }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"} className={`rounded-lg px-4 py-3 text-sm ${msg.ok ? "bg-[#CCE5D9] text-[#1F352C]" : "bg-[#FFDAD6] text-[#93000A]"}`}>
      {msg.text}
    </p>
  );
}

function Card({ title, intro, tone, children }) {
  return (
    <section className={`space-y-4 rounded-2xl border bg-white p-6 shadow-sm ${tone === "danger" ? "border-[#F2B8B5]" : "border-[#D4E1D9]"}`}>
      <div>
        <h2 className={`${heading} text-xl ${tone === "danger" ? "text-[#93000A]" : ""}`}>{title}</h2>
        {intro && <p className="mt-1 text-sm text-[#404944]">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null); // { uid, email, status, voterId, selfiePath }
  const [isAdmin, setIsAdmin] = useState(false);
  const [details, setDetails] = useState({ fullName: "", phone: "" });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [delPassword, setDelPassword] = useState("");
  const [busy, setBusy] = useState("");
  const [msgs, setMsgs] = useState({});
  const [loadError, setLoadError] = useState("");

  const say = (key, ok, text) => setMsgs((m) => ({ ...m, [key]: { ok, text } }));

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return navigate("/auth?mode=login");
      const [admin, profile] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.from("profiles").select("full_name, phone, status, voter_id, selfie_path").eq("id", session.user.id).single(),
      ]);
      if (profile.error) return setLoadError(profile.error.message);
      setIsAdmin(!!admin.data);
      setAccount({
        uid: session.user.id,
        email: session.user.email,
        status: profile.data.status,
        voterId: profile.data.voter_id,
        selfiePath: profile.data.selfie_path,
      });
      setDetails({ fullName: profile.data.full_name || "", phone: profile.data.phone || "" });
    }
    load();
  }, [navigate]);

  async function saveDetails(e) {
    e.preventDefault();
    setBusy("details");
    setMsgs((m) => ({ ...m, details: null }));
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: details.fullName.trim(), phone: details.phone.trim() || null })
      .eq("id", account.uid);
    setBusy("");
    if (error) return say("details", false, error.message);
    say("details", true, "Your details were saved.");
    window.dispatchEvent(new Event("evote:profile-updated"));
  }

  async function changePassword(e) {
    e.preventDefault();
    if (pw.next.length < 8) return say("password", false, "Your new password must be at least 8 characters.");
    if (pw.next !== pw.confirm) return say("password", false, "The two new passwords do not match.");
    if (pw.next === pw.current) return say("password", false, "Choose a password different from your current one.");
    setBusy("password");
    setMsgs((m) => ({ ...m, password: null }));
    const check = await supabase.auth.signInWithPassword({ email: account.email, password: pw.current });
    if (check.error) {
      setBusy("");
      return say("password", false, "Your current password is incorrect.");
    }
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    setBusy("");
    if (error) return say("password", false, error.message);
    setPw({ current: "", next: "", confirm: "" });
    say("password", true, "Your password was changed.");
  }

  async function signOutEverywhere() {
    if (!window.confirm("Sign out of every device, including this one?")) return;
    setBusy("sessions");
    const { error } = await supabase.auth.signOut({ scope: "global" });
    setBusy("");
    if (error) return say("sessions", false, error.message);
    navigate("/auth?mode=login");
  }

  async function deleteAccount(e) {
    e.preventDefault();
    if (!window.confirm("Delete your account permanently? This cannot be undone.")) return;
    setBusy("delete");
    setMsgs((m) => ({ ...m, delete: null }));

    const check = await supabase.auth.signInWithPassword({ email: account.email, password: delPassword });
    if (check.error) {
      setBusy("");
      return say("delete", false, "Your password is incorrect.");
    }
    const { data: blocker, error: blockerError } = await supabase.rpc("account_deletion_blocker");
    if (blockerError || blocker) {
      setBusy("");
      return say("delete", false, blockerError ? blockerError.message : blocker);
    }

    // Remove the verification selfie, then the account itself
    if (account.selfiePath) await supabase.storage.from("selfies").remove([account.selfiePath]);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setBusy("");
      return say("delete", false, error.message);
    }
    await supabase.auth.signOut({ scope: "local" });
    navigate("/");
  }

  const roleText = isAdmin
    ? "Administrator"
    : account?.status === "approved"
      ? `Voter ID: ${account.voterId}`
      : account?.status === "declined"
        ? "Registration declined"
        : "Pending approval";

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-8">
      <h1 className={`${heading} text-3xl`}>Profile and settings</h1>

      {loadError && <Msg msg={{ ok: false, text: loadError }} />}
      {!account && !loadError && <p className="text-[#404944]">Loading...</p>}

      {account && (
        <>
          <Card title="Your profile">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#003728] text-xl font-bold text-white">
                {initialsOf(details.fullName, account.email)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm text-[#404944]">{account.email}</p>
                <p className="mt-1 inline-block rounded-full bg-[#CCE5D9] px-3 py-1 font-mono text-xs font-bold text-[#003728]">{roleText}</p>
              </div>
            </div>

            <form onSubmit={saveDetails} className="space-y-4">
              <label className="block text-sm font-bold">Full name
                <input required value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} autoComplete="name" className={input} />
              </label>
              <label className="block text-sm font-bold">Phone number (optional)
                <input type="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} autoComplete="tel" className={input} />
              </label>
              <label className="block text-sm font-bold">Email
                <input value={account.email} readOnly aria-describedby="email-note" className={`${input} bg-[#F2F4F1] text-[#404944]`} />
              </label>
              <p id="email-note" className="text-xs text-[#707974]">Your email address cannot be changed.</p>
              <Msg msg={msgs.details} />
              <button type="submit" disabled={busy === "details"} className={solid}>{busy === "details" ? "Saving..." : "Save changes"}</button>
            </form>
          </Card>

          <Card title="Change password" intro="You will need your current password.">
            <form onSubmit={changePassword} className="space-y-4">
              <label className="block text-sm font-bold">Current password
                <input type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={input} />
              </label>
              <label className="block text-sm font-bold">New password
                <input type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={input} />
              </label>
              <label className="block text-sm font-bold">Confirm new password
                <input type="password" required autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={input} />
              </label>
              <Msg msg={msgs.password} />
              <button type="submit" disabled={busy === "password"} className={solid}>{busy === "password" ? "Saving..." : "Change password"}</button>
            </form>
          </Card>

          <Card title="Devices" intro="If you think someone else has access to your account, sign out everywhere and then change your password.">
            <Msg msg={msgs.sessions} />
            <button onClick={signOutEverywhere} disabled={busy === "sessions"} className={outline}>Sign out of all devices</button>
          </Card>

          <Card title="Delete account" tone="danger">
            {isAdmin ? (
              <p className="text-sm text-[#404944]">The administrator account cannot be deleted from here.</p>
            ) : (
              <form onSubmit={deleteAccount} className="space-y-4">
                <p className="text-sm text-[#404944]">
                  This permanently deletes your account and your verification selfie. Votes you already cast stay in the results, because ballots are secret and cannot be linked back to you. You cannot delete your account while an election you voted in is still open.
                </p>
                <label className="block text-sm font-bold">Enter your password to confirm
                  <input type="password" required autoComplete="current-password" value={delPassword} onChange={(e) => setDelPassword(e.target.value)} className={input} />
                </label>
                <Msg msg={msgs.delete} />
                <button type="submit" disabled={busy === "delete"} className={danger}>{busy === "delete" ? "Deleting..." : "Delete my account"}</button>
              </form>
            )}
          </Card>
        </>
      )}
    </main>
  );
}