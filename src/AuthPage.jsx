import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Vote, Camera, RotateCcw, CircleCheck, ArrowLeft } from "lucide-react";
import { supabase } from "./lib/supabase";
import PasswordField from "./PasswordField";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const primary = `inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#003728] px-8 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] disabled:opacity-60 ${focus}`;
const secondary = `inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#003728] px-8 py-3 text-sm font-bold text-[#003728] hover:bg-[#CCE5D9] disabled:opacity-60 ${focus}`;
const input = `mt-1 w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-3 font-normal ${focus}`;
const heading = "font-['Mulish'] font-bold";

function Field({ label, children }) {
  return <label className="block text-sm font-bold">{label}{children}</label>;
}

function ErrorText({ children }) {
  return children ? <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{children}</p> : null;
}

// Opens the front camera. The voter can only take a new photo, never pick one from the gallery.
function SelfieCapture({ photo, onChange }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (photo) return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        setReady(true);
      } catch {
        if (!cancelled) setError("The camera is blocked or not available. Allow camera access in your browser, then try again.");
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setReady(false);
    };
  }, [photo, attempt]);

  function capture() {
    const video = videoRef.current;
    if (!ready || !video.videoWidth) return;
    const width = 640;
    const height = Math.round((width * video.videoHeight) / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(video, 0, 0, width, height);
    canvas.toBlob((blob) => onChange({ blob, url: URL.createObjectURL(blob) }), "image/jpeg", 0.85);
  }

  function retake() {
    URL.revokeObjectURL(photo.url);
    onChange(null);
  }

  if (error) {
    return (
      <div className="space-y-3">
        <ErrorText>{error}</ErrorText>
        <button type="button" onClick={() => { setError(""); setAttempt(attempt + 1); }} className={secondary}>Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-black">
        {photo ? (
          <img src={photo.url} alt="Your selfie" className="h-full w-full object-cover" />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        )}
      </div>
      {photo ? (
        <button type="button" onClick={retake} className={secondary}><RotateCcw size={18} /> Retake photo</button>
      ) : (
        <button type="button" onClick={capture} disabled={!ready} className={primary}><Camera size={18} /> Take photo</button>
      )}
    </div>
  );
}

export default function AuthPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const rawMode = params.get("mode");
  const mode = rawMode === "register" || rawMode === "forgot" ? rawMode : "login";

  const [step, setStep] = useState("details"); // details | selfie | confirm
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [photo, setPhoto] = useState(null);
  const [userId, setUserId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function switchMode(next) {
    setParams({ mode: next });
    setError("");
    setStep("details");
    setResetSent(false);
  }

  async function handleForgot(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.resetPasswordForEmail(form.email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) setError(error.message);
    else setResetSent(true);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
    setBusy(false);
    if (error) setError(error.message);
    else navigate("/status");
  }

  function handleDetails(e) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Your password must be at least 8 characters.");
    if (form.password !== form.confirm) return setError("The two passwords do not match.");
    setError("");
    setStep("selfie");
  }

  async function handleRegister() {
    if (!photo) return setError("Take a selfie before you submit.");
    setBusy(true);
    setError("");

    let uid = userId;
    if (!uid) {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { full_name: form.fullName.trim(), phone: form.phone.trim() || null } },
      });
      if (error) {
        setBusy(false);
        return setError(error.message);
      }
      if (!data.session) {
        // Email confirmation is switched on in Supabase, so there is no session to upload with yet
        setBusy(false);
        return setStep("confirm");
      }
      uid = data.user.id;
      setUserId(uid);
    }

    const path = `${uid}/selfie.jpg`;
    const upload = await supabase.storage.from("selfies").upload(path, photo.blob, { contentType: "image/jpeg", upsert: true });
    if (upload.error) {
      setBusy(false);
      return setError("Your account was created but the selfie did not upload. Press Submit registration to try again.");
    }
    const { error: rpcError } = await supabase.rpc("submit_selfie", { p_path: path });
    setBusy(false);
    if (rpcError) return setError(rpcError.message);
    navigate("/status");
  }

  return (
    <div className="min-h-screen bg-[#F2F4F1] font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');`}</style>

      <header className="bg-[#0B4F3C] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]"><Vote size={20} /></span>
            <span className={`${heading} text-xl`}>e-Vote</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-bold text-[#CCE5D9] hover:text-white">
            <ArrowLeft size={16} /> Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-10">
        <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-sm sm:p-8">
          <div role="tablist" className={`mb-6 grid grid-cols-2 rounded-full bg-[#F2F4F1] p-1 ${mode === "forgot" ? "hidden" : ""}`}>
            {[["login", "Log In"], ["register", "Register"]].map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                onClick={() => switchMode(id)}
                className={`rounded-full py-2 text-sm font-bold ${focus} ${mode === id ? "bg-[#003728] text-white" : "text-[#404944]"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <h1 className={`${heading} text-2xl`}>Welcome back</h1>
              <Field label="Email">
                <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={input} />
              </Field>
              <PasswordField label="Password" required autoComplete="current-password" value={form.password} onChange={set("password")} className={input} />
              <ErrorText>{error}</ErrorText>
              <button type="submit" disabled={busy} className={primary}>{busy ? "Logging in..." : "Log In"}</button>
              <button type="button" onClick={() => switchMode("forgot")} className={`block w-full rounded-md text-center text-sm font-bold text-[#003728] underline ${focus}`}>
                Forgot password?
              </button>
            </form>
          )}

          {mode === "forgot" && !resetSent && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <h1 className={`${heading} text-2xl`}>Reset your password</h1>
                <p className="mt-1 text-sm text-[#404944]">Enter your email and we will send you a link to choose a new password.</p>
              </div>
              <Field label="Email">
                <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={input} />
              </Field>
              <ErrorText>{error}</ErrorText>
              <button type="submit" disabled={busy} className={primary}>{busy ? "Sending..." : "Send reset link"}</button>
              <button type="button" onClick={() => switchMode("login")} className={secondary}>Back to log in</button>
            </form>
          )}

          {mode === "forgot" && resetSent && (
            <div className="space-y-4 text-center">
              <CircleCheck className="mx-auto text-[#0B4F3C]" size={40} />
              <h1 className={`${heading} text-2xl`}>Check your email</h1>
              <p className="text-[#404944]">
                If an account exists for {form.email}, a reset link is on its way. It can take a few minutes to arrive.
              </p>
              <button type="button" onClick={() => switchMode("login")} className={primary}>Back to log in</button>
            </div>
          )}

          {mode === "register" && step === "details" && (
            <form onSubmit={handleDetails} className="space-y-4">
              <div>
                <p className="text-xs font-bold text-[#0B4F3C]">Step 1 of 2</p>
                <h1 className={`${heading} text-2xl`}>Create your account</h1>
              </div>
              <Field label="Full name">
                <input required autoComplete="name" value={form.fullName} onChange={set("fullName")} className={input} />
              </Field>
              <Field label="Email">
                <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={input} />
              </Field>
              <Field label="Phone number (optional)">
                <input type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} className={input} />
              </Field>
              <PasswordField label="Password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set("password")} className={input} />
              <PasswordField label="Confirm password" required autoComplete="new-password" value={form.confirm} onChange={set("confirm")} className={input} />
              <ErrorText>{error}</ErrorText>
              <button type="submit" className={primary}>Continue to selfie</button>
            </form>
          )}

          {mode === "register" && step === "selfie" && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold text-[#0B4F3C]">Step 2 of 2</p>
                <h1 className={`${heading} text-2xl`}>Take a live selfie</h1>
                <p className="mt-1 text-sm text-[#404944]">
                  Face the camera in good light and remove sunglasses or a hat. An administrator will review your photo before you can vote.
                </p>
              </div>
              <SelfieCapture photo={photo} onChange={setPhoto} />
              <ErrorText>{error}</ErrorText>
              <button type="button" onClick={handleRegister} disabled={busy || !photo} className={primary}>
                {busy ? "Submitting..." : "Submit registration"}
              </button>
              <button type="button" onClick={() => setStep("details")} disabled={busy || !!userId} className={secondary}>Back</button>
            </div>
          )}

          {mode === "register" && step === "confirm" && (
            <div className="space-y-4 text-center">
              <CircleCheck className="mx-auto text-[#0B4F3C]" size={40} />
              <h1 className={`${heading} text-2xl`}>Check your email</h1>
              <p className="text-[#404944]">
                We sent a confirmation link to {form.email}. Confirm your email, then log in to finish verification.
              </p>
              <button type="button" onClick={() => switchMode("login")} className={primary}>Go to log in</button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}