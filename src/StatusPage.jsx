import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Vote, Camera, RotateCcw, Clock, CircleCheck, CircleAlert, LogOut } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const primary = `inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#003728] px-8 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] disabled:opacity-60 ${focus}`;
const secondary = `inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#003728] px-8 py-3 text-sm font-bold text-[#003728] hover:bg-[#CCE5D9] disabled:opacity-60 ${focus}`;
const heading = "font-['Mulish'] font-bold";

function ErrorText({ children }) {
  return children ? <p role="alert" className="rounded-lg bg-[#FFDAD6] px-4 py-3 text-sm text-[#93000A]">{children}</p> : null;
}

// Camera-only selfie capture (same behaviour as on the register screen)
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

export default function StatusPage() {
  const navigate = useNavigate();
  const [uid, setUid] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return navigate("/auth?mode=login");
    setUid(session.user.id);
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, status, voter_id, decline_reason, selfie_path")
      .eq("id", session.user.id)
      .single();
    if (error) setLoadError(error.message);
    else setProfile(data);
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  async function submitSelfie() {
    if (!photo) return;
    setBusy(true);
    setError("");
    const path = `${uid}/selfie.jpg`;
    const upload = await supabase.storage.from("selfies").upload(path, photo.blob, { contentType: "image/jpeg", upsert: true });
    if (upload.error) {
      setBusy(false);
      return setError("The selfie did not upload. Please try again.");
    }
    const { error: rpcError } = await supabase.rpc("submit_selfie", { p_path: path });
    setBusy(false);
    if (rpcError) return setError(rpcError.message);
    setPhoto(null);
    await load();
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate("/");
  }

  const needsSelfie = profile && profile.status !== "approved" && (!profile.selfie_path || profile.status === "declined");

  return (
    <div className="min-h-screen bg-[#F2F4F1] font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');`}</style>

      <header className="bg-[#0B4F3C] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]"><Vote size={20} /></span>
            <span className={`${heading} text-xl`}>e-Vote</span>
          </Link>
          <button onClick={signOut} className={`inline-flex items-center gap-1 rounded-md text-sm font-bold text-[#CCE5D9] hover:text-white ${focus}`}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-10">
        <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-sm sm:p-8">
          <ErrorText>{loadError}</ErrorText>
          {!profile && !loadError && <p className="text-[#404944]">Loading...</p>}

          {profile && (
            <div className="space-y-4">
              <h1 className={`${heading} text-2xl`}>Hello, {profile.full_name || "voter"}</h1>

              {profile.status === "approved" && (
                <div className="space-y-2 rounded-xl bg-[#CCE5D9] p-5 text-[#1F352C]">
                  <p className="flex items-center gap-2 font-bold"><CircleCheck size={20} /> Your registration is approved</p>
                  <p className="text-sm">Your Voter ID</p>
                  <p className="font-mono text-2xl font-bold tracking-wider">{profile.voter_id}</p>
                </div>
              )}

              {profile.status === "pending" && profile.selfie_path && (
                <div className="space-y-1 rounded-xl bg-[#F2F4F1] p-5">
                  <p className="flex items-center gap-2 font-bold"><Clock size={20} /> Waiting for review</p>
                  <p className="text-sm text-[#404944]">An administrator is checking your selfie. Your Voter ID will appear here once you are approved.</p>
                </div>
              )}

              {profile.status === "declined" && (
                <div className="space-y-1 rounded-xl bg-[#FFDAD6] p-5 text-[#93000A]">
                  <p className="flex items-center gap-2 font-bold"><CircleAlert size={20} /> Your registration was declined</p>
                  {profile.decline_reason && <p className="text-sm">Reason: {profile.decline_reason}</p>}
                </div>
              )}

              {needsSelfie && (
                <div className="space-y-4">
                  <div>
                    <h2 className={`${heading} text-xl`}>{profile.status === "declined" ? "Submit a new selfie" : "Finish verification"}</h2>
                    <p className="mt-1 text-sm text-[#404944]">
                      Face the camera in good light and remove sunglasses or a hat. An administrator will review your photo.
                    </p>
                  </div>
                  <SelfieCapture photo={photo} onChange={setPhoto} />
                  <ErrorText>{error}</ErrorText>
                  <button onClick={submitSelfie} disabled={busy || !photo} className={primary}>
                    {busy ? "Submitting..." : "Submit selfie"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}