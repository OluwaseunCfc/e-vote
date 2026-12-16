import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LogOut, UserRound, LayoutDashboard, ChevronDown } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#96D3BA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B4F3C]";
const heading = "font-['Mulish'] font-bold";

function initialsOf(name, email) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (email || "?")[0].toUpperCase();
}

// Shows the initials avatar and account dropdown when someone is signed in.
// When nobody is signed in it shows whatever is passed as `fallback` (for example Log In / Register buttons).
export default function UserMenu({ fallback = null }) {
  const menuRef = useRef(null);
  const [checked, setChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);

  const loadUser = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setUser(null);
      return setChecked(true);
    }
    const [admin, profile] = await Promise.all([
      supabase.rpc("is_admin"),
      supabase.from("profiles").select("full_name, status, voter_id").eq("id", session.user.id).maybeSingle(),
    ]);
    setUser({
      email: session.user.email,
      name: profile.data?.full_name || "",
      status: profile.data?.status || "pending",
      voterId: profile.data?.voter_id || null,
      isAdmin: !!admin.data,
    });
    setChecked(true);
  }, []);

  useEffect(() => {
    loadUser();
    // Calls into Supabase are deferred so they never run inside the auth callback itself
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setUser(null);
      if (event === "SIGNED_IN") setTimeout(loadUser, 0);
    });
    window.addEventListener("evote:profile-updated", loadUser);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("evote:profile-updated", loadUser);
    };
  }, [loadUser]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (!menuRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    await supabase.auth.signOut();
  }

  // Keep the space reserved until we know whether someone is signed in, so the buttons do not flash
  if (!checked) return <div className="h-10 w-24" aria-hidden="true" />;
  if (!user) return fallback;

  const roleText = user.isAdmin
    ? "Administrator"
    : user.status === "approved"
      ? `Voter ID: ${user.voterId}`
      : user.status === "declined"
        ? "Registration declined"
        : "Pending approval";

  const item = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-bold text-[#191C1B] hover:bg-[#EAF3EE] focus-visible:outline-none focus-visible:bg-[#CCE5D9]";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={`flex items-center gap-1 rounded-full p-1 hover:bg-white/10 ${focus}`}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#96D3BA] text-sm font-bold text-[#003728]">
          {initialsOf(user.name, user.email)}
        </span>
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#D4E1D9] bg-white text-left text-[#191C1B] shadow-lg">
          <div className="border-b border-[#E1E3E0] p-4">
            <p className={`${heading} truncate`}>{user.name || "Your account"}</p>
            <p className="truncate text-sm text-[#404944]">{user.email}</p>
            <p className="mt-2 inline-block rounded-full bg-[#CCE5D9] px-3 py-1 font-mono text-xs font-bold text-[#003728]">{roleText}</p>
          </div>
          <div className="space-y-1 p-2">
            <Link role="menuitem" to={user.isAdmin ? "/admin" : "/dashboard"} className={item}>
              <LayoutDashboard size={18} /> {user.isAdmin ? "Admin dashboard" : "My dashboard"}
            </Link>
            <Link role="menuitem" to="/profile" className={item}><UserRound size={18} /> Profile and settings</Link>
          </div>
          <div className="border-t border-[#E1E3E0] p-2">
            <button role="menuitem" onClick={signOut} className={`${item} text-[#93000A]`}><LogOut size={18} /> Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}