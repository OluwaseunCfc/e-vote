import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Vote, Camera, RotateCcw, CircleCheck, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { getRememberSession, setRememberSession, supabase } from "./lib/supabase";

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

function validatePassword(password) {
  if (password.length < 8) return "Your password must be at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Your password must include at least one uppercase letter.";
  if (!/[^\p{L}\p{N}\s]/u.test(password)) return "Your password must include at least one special character.";
  return "";
}

function PasswordHint() {
  return <p className="mt-1 text-xs font-normal text-[#5D655F]">Use at least 8 characters, including an uppercase letter and a special character.</p>;
}

function PasswordField({ label, autoComplete, value, onChange, required = true, minLength }) {
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label}>
      <span className="relative block">
        <input
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          className={`${input} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className={`absolute inset-y-0 right-3 my-auto grid h-9 w-9 place-items-center rounded-full text-[#404944] hover:bg-[#F2F4F1] ${focus}`}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </Field>
  );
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
    setError("");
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
        <button type="button" onClick={() => setAttempt(attempt + 1)} className={secondary}>Try again</button>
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
  const requestedMode = params.get("mode");
  const mode = ["register", "reset"].includes(requestedMode) ? requestedMode : "login";

  const [step, setStep] = useState("details"); // details | selfie | confirm
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [photo, setPhoto] = useState(null);
  const [userId, setUserId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [rememberMe, setRememberMe] = useState(getRememberSession);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function switchMode(next) {
    setParams({ mode: next });
    setError("");
    setStep("details");
    setResetSent(false);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setRememberSession(rememberMe);
    const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
    setBusy(false);
    if (error) setError(error.message);
    else navigate("/status");
  }

  async function handleForgotPassword() {
    if (!form.email.trim()) return setError("Enter your email address first.");
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.resetPasswordForEmail(form.email.trim(), {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setParams({ mode: "reset" });
      setResetSent(true);
    }
  }

  async function handlePasswordReset(e) {
    e.preventDefault();
    const validationError = validatePassword(form.password);
    if (validationError) return setError(validationError);
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password: form.password });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setForm({ ...form, password: "", confirm: "" });
      switchMode("login");
    }
  }

  function handleDetails(e) {
    e.preventDefault();
    const validationError = validatePassword(form.password);
    if (validationError) return setError(validationError);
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
          {mode !== "reset" && <div role="tablist" className="mb-6 grid grid-cols-2 rounded-full bg-[#F2F4F1] p-1">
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
          </div>}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <h1 className={`${heading} text-2xl`}>Welcome back</h1>
              <Field label="Email">
                <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={input} />
              </Field>
              <PasswordField label="Password" autoComplete="current-password" value={form.password} onChange={set("password")} />
              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="inline-flex items-center gap-2 font-normal text-[#404944]">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-4 w-4 accent-[#003728]" />
                  Remember me
                </label>
                <button type="button" onClick={handleForgotPassword} disabled={busy} className={`font-bold text-[#0B4F3C] underline underline-offset-2 hover:text-[#003728] disabled:opacity-60 ${focus}`}>
                  Forgot password?
                </button>
              </div>
              <ErrorText>{error}</ErrorText>
              <button type="submit" disabled={busy} className={primary}>{busy ? "Logging in..." : "Log In"}</button>
            </form>
          )}

          {mode === "reset" && (
            <div className="space-y-4">
              {resetSent ? (
                <>
                  <h1 className={`${heading} text-2xl`}>Check your email</h1>
                  <p className="text-sm text-[#404944]">If an account exists for {form.email}, a password reset link has been sent.</p>
                  <button type="button" onClick={() => switchMode("login")} className={primary}>Back to log in</button>
                </>
              ) : (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <h1 className={`${heading} text-2xl`}>Set a new password</h1>
                  <PasswordField label="New password" autoComplete="new-password" value={form.password} onChange={set("password")} minLength={8} />
                  <PasswordHint />
                  <ErrorText>{error}</ErrorText>
                  <button type="submit" disabled={busy} className={primary}>{busy ? "Updating..." : "Update password"}</button>
                  <button type="button" onClick={() => switchMode("login")} className={secondary}>Back to log in</button>
                </form>
              )}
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
              <PasswordField label="Password" autoComplete="new-password" value={form.password} onChange={set("password")} minLength={8} />
              <PasswordHint />
              <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
              <ErrorText>{error}</ErrorText>
              <button type="submit" className={primary}>Continue to selfie</button>
              <p className="text-center text-sm text-[#404944]">
                Already have an account?{" "}
                <button type="button" onClick={() => switchMode("login")} className={`font-bold text-[#0B4F3C] underline underline-offset-2 hover:text-[#003728] ${focus}`}>
                  Log in
                </button>
              </p>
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