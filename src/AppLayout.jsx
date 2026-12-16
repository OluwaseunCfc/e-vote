import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Vote, LogOut, UserRound, House, LayoutDashboard, ChevronDown } from "lucide-react";
import { supabase } from "./lib/supabase";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#96D3BA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B4F3C]";
const itemFocus = "focus-visible:outline-none focus-visible:bg-[#CCE5D9]";
const heading = "font-['Mulish'] font-bold";

function initialsOf(name, email) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (email || "?")[0].toUpperCase();
}

const navClass = ({ isActive }) =>
  `rounded-md border-b-2 pb-1 text-sm font-bold ${isActive ? "border-[#96D3BA] text-white" : "border-transparent text-[#CCE5D9] hover:text-white"}`;

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const menuRef = useRef(null);
  const [user, setUser] = useState(null);
  const [openAtPath, setOpenAtPath] = useState(null);
  const open = openAtPath === location.pathname;

  const loadUser = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return setUser(null);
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
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) loadUser();
    });
    // Calls into Supabase are deferred so they never run inside the auth callback itself
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setUser(null);
      if (event === "SIGNED_IN") setTimeout(loadUser, 0);
    });
    window.addEventListener("evote:profile-updated", loadUser);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("evote:profile-updated", loadUser);
      cancelled = true;
    };
  }, [loadUser]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (!menuRef.current?.contains(e.target)) setOpenAtPath(null); };
    const onKey = (e) => { if (e.key === "Escape") setOpenAtPath(null); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setOpenAtPath(null);
    await supabase.auth.signOut();
    navigate("/");
  }

  const roleText = !user
    ? ""
    : user.isAdmin
      ? "Administrator"
      : user.status === "approved"
        ? `Voter ID: ${user.voterId}`
        : user.status === "declined"
          ? "Registration declined"
          : "Pending approval";

  const item = `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-bold text-[#191C1B] hover:bg-[#EAF3EE] ${itemFocus}`;

  return (
    <div className="min-h-screen bg-[#F2F4F1] font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');`}</style>

      <header className="relative z-40 bg-[#0B4F3C] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-8">
            <Link to="/" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]"><Vote size={20} /></span>
              <span className={`${heading} text-xl`}>e-Vote</span>
            </Link>
            <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
              <NavLink to="/" end className={navClass}>Home</NavLink>
              {user?.isAdmin ? (
                <>
                  <NavLink to="/admin" end className={navClass}>Voter verification</NavLink>
                  <NavLink to="/admin/elections" className={navClass}>Elections</NavLink>
                </>
              ) : (
                <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>
              )}
            </nav>
          </div>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setOpenAtPath(open ? null : location.pathname)}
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
                <div role="menu" className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#D4E1D9] bg-white shadow-lg">
                  <div className="border-b border-[#E1E3E0] p-4">
                    <p className={`${heading} truncate text-[#191C1B]`}>{user.name || "Your account"}</p>
                    <p className="truncate text-sm text-[#404944]">{user.email}</p>
                    <p className="mt-2 inline-block rounded-full bg-[#CCE5D9] px-3 py-1 font-mono text-xs font-bold text-[#003728]">{roleText}</p>
                  </div>
                  <div className="space-y-1 p-2">
                    <Link role="menuitem" to={user.isAdmin ? "/admin" : "/dashboard"} className={item}>
                      <LayoutDashboard size={18} /> {user.isAdmin ? "Admin dashboard" : "My dashboard"}
                    </Link>
                    <Link role="menuitem" to="/profile" className={item}><UserRound size={18} /> Profile and settings</Link>
                    <Link role="menuitem" to="/" className={item}><House size={18} /> Home page</Link>
                  </div>
                  <div className="border-t border-[#E1E3E0] p-2">
                    <button role="menuitem" onClick={signOut} className={`${item} text-[#93000A]`}><LogOut size={18} /> Sign out</button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link to="/auth?mode=login" className={`rounded-full border border-[#83C0A7] px-6 py-2 text-sm font-bold ${focus}`}>Log In</Link>
          )}
        </div>
      </header>

      <Outlet />
    </div>
  );
}