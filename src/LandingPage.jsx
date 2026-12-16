import { useState } from "react";
import { Vote, BadgeCheck, ShieldCheck, ChartColumn, ArrowRight, Menu, X, UsersRound, ClipboardCheck, ChevronDown } from "lucide-react";
import UserMenu from "./UserMenu";

const CONTACT = { address: "Civic Center Plaza, Suite 400", email: "support@civicvote.org", phone: "+1 (555) 234-8910" };

const NAV = [
  ["home", "Home"],
  ["about", "About"],
  ["team", "Our Team"],
  ["guidelines", "Voters Guidelines"],
  ["faqs", "FAQs"],
  ["contact", "Contact Us"],
];

const FEATURES = [
  [ShieldCheck, "Secured Platform", "Every voter is verified by an administrator before receiving a Voter ID."],
  [Vote, "Vote Online", "Take part in the presidential election or any election published by the administrator."],
  [ChartColumn, "Clear Results", "Candidate percentages and turnout appear on your dashboard after an election closes."],
];

const STRENGTHS = [
  ["Increased voter turnout", "Vote from your device without waiting in line."],
  ["Accurate results", "Ballots are tallied faster than manual paper counting."],
  ["Cost-effective", "Fewer physical resources and lower overhead for each election."],
  ["Secret ballot", "Your choices are not shown to anyone, including the administrator."],
];

const TEAM = [
  [UsersRound, "Election Operations Lead", "Coordinates election setup, schedules, and clear procedures for every participating organization."],
  [ClipboardCheck, "Voter Services Lead", "Supports voter registration and helps voters navigate the platform and voting process."],
  [ShieldCheck, "Technology & Security Lead", "Oversees platform reliability and the safeguards that protect ballot privacy."],
];

const GUIDELINES = [
  ["Register and verify", "Sign up and take a live selfie. An administrator reviews your registration."],
  ["Get your Voter ID", "Once approved, your unique Voter ID appears on your profile."],
  ["Check your ballot", "Review candidate platforms and select one candidate per office before submitting."],
  ["Keep your receipt", "Save your verification code and check results after the election closes."],
];

const FAQS = [
  ["Is my vote private?", "Yes. The ballot is secret. Your receipt confirms you voted without showing your choice."],
  ["When is my vote counted?", "It is recorded as soon as you submit. Results are published after the election closes."],
  ["What if my registration is declined?", "You can take a new selfie and submit it again."],
  ["How do I know about upcoming elections?", "Elections published by the administrator appear on your dashboard."],
];

const FIELDS = [
  ["first", "First name", "text", true],
  ["last", "Last name", "text", true],
  ["email", "Email", "email", true],
  ["phone", "Contact number", "tel", false],
];

const wrap = "mx-auto max-w-6xl px-6";
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3f9c7c] focus-visible:ring-offset-2";
const primary = `inline-flex items-center justify-center gap-2 rounded-full bg-[#003728] px-8 py-3 text-sm font-bold text-white hover:bg-[#0B4F3C] ${focus}`;
const input = `w-full rounded-lg border border-[#BFC9C3] bg-white px-4 py-3 ${focus}`;
const heading = "font-['Mulish'] font-bold";

function Section({ id, title, intro, tint, narrow, children }) {
  return (
    <section id={id} className={`py-12 ${tint ? "bg-[#F2F4F1]" : "bg-white"}`}>
      <div className={narrow ? "mx-auto max-w-4xl px-6" : wrap}>
        <h2 className={`${heading} text-center text-2xl`}>{title}</h2>
        {intro && <p className="mx-auto mt-2 max-w-prose text-center text-[#404944]">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function Brand() {
  return (
    <a href="#home" className={`inline-flex items-center gap-2 rounded-md ${focus}`}>
      <span className="grid h-9 w-9 place-items-center rounded-full bg-[#96D3BA] text-[#003728]">
        <Vote size={20} />
      </span>
      <span className={`${heading} text-xl`}>e-Vote</span>
    </a>
  );
}

export default function LandingPage({ onLogin = () => {}, onRegister = () => {} }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState(false);

  return (
    <div className="min-h-screen scroll-smooth bg-white font-['Lato'] text-[#191C1B]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Mulish:wght@700;800&display=swap');
        html { scroll-behavior: smooth; }
        @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }`}</style>

      <header className="bg-[#0B4F3C] text-white">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-4 md:grid md:grid-cols-[1fr_auto_1fr]`}>
          <Brand />
          <button
            className={`rounded-md p-2 md:hidden ${focus}`}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="primary-menu"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          >
            {open ? <X /> : <Menu />}
          </button>
          <div
            id="primary-menu"
            className={`${open ? "flex" : "hidden"} order-last w-full flex-col gap-5 border-t border-[#83C0A7]/40 pt-4 md:contents`}
          >
            <nav aria-label="Primary navigation" className="flex flex-col gap-3 md:col-start-2 md:flex-row md:justify-self-center md:gap-3 lg:gap-6">
              {NAV.map(([id, label]) => (
                <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="text-sm font-bold text-[#CCE5D9] hover:text-white">
                  {label}
                </a>
              ))}
            </nav>
            <div className="md:col-start-3 md:justify-self-end">
              <UserMenu
                fallback={
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button onClick={() => { setOpen(false); onLogin(); }} className={`rounded-full border border-[#83C0A7] px-6 py-2 text-sm font-bold ${focus}`}>Log In</button>
                    <button onClick={() => { setOpen(false); onRegister(); }} className={`rounded-full bg-white px-6 py-2 text-sm font-bold text-[#003728] ${focus}`}>Register</button>
                  </div>
                }
              />
            </div>
          </div>
        </div>
      </header>

      <main>
        <section id="home" className={`${wrap} grid items-center gap-8 py-12 lg:grid-cols-2`}>
          <div className="flex flex-col items-start gap-6">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#CCE5D9] px-3 py-1 text-xs font-bold">
              <BadgeCheck size={16} /> Presidential Practice Election
            </span>
            <h1 className="font-['Mulish'] text-3xl font-extrabold lg:text-5xl">e-Vote Online Voting System</h1>
            <p className="max-w-prose text-lg text-[#404944]">
              Clear, verifiable and accessible voting for presidential, governorship, senatorial, university and association elections.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button onClick={onRegister} className={primary}><Vote size={18} /> Register as a Voter</button>
              <a href="#steps" className="inline-flex items-center gap-1 text-sm font-bold text-[#003728]">How it works <ArrowRight size={18} /></a>
            </div>
          </div>
          <img src="/hero.png" alt="Citizens casting digital ballots" className="h-80 w-full rounded-lg border border-[#BFC9C3] object-cover lg:h-96" />
        </section>

        <section id="steps" className="bg-[#003728] text-white">
          <ol className={`${wrap} grid gap-8 py-10 md:grid-cols-3`}>
            {[
              ["Sign up", "Create your account and verify with a live selfie."],
              ["Vote", "Review candidates and cast your secret ballot."],
              ["View results", "See the outcome once the election closes."],
            ].map(([title, text], i) => (
              <li key={title} className="h-full rounded-2xl border border-[#96D3BA]/40 bg-white/10 p-6 shadow-sm">
                <span className="text-xs font-bold text-[#96D3BA]">Step {i + 1}</span>
                <h2 className={`${heading} mt-1 text-xl`}>{title}</h2>
                <p className="mt-1 text-[#CCE5D9]">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <Section title="Our Features" intro="Built for clarity, from the presidential election to admin-created elections.">
          <div className="grid gap-8 md:grid-cols-3">
            {FEATURES.map(([Icon, title, text]) => (
              <article key={title} className="rounded-2xl border border-[#D4E1D9] bg-[#F2F4F1] p-6 shadow-sm transition hover:-translate-y-1 hover:border-[#83C0A7] hover:shadow-md">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#CCE5D9] text-[#003728]">
                  <Icon size={26} aria-hidden="true" />
                </span>
                <h3 className={`${heading} mt-3 text-xl`}>{title}</h3>
                <p className="mt-2 text-[#404944]">{text}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section id="about" tint title="About Us" intro="e-Vote is an online voting system that makes elections clear, verifiable and fair for voters, campuses and member organizations.">
          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-2xl border border-[#83C0A7] bg-[#CCE5D9] p-6 shadow-sm">
              <h3 className={`${heading} text-xl text-[#003728]`}>Our Mission</h3>
              <p className="mt-2 text-[#1F352C]">To provide a secure and convenient way to cast ballots in public and institutional elections, while protecting privacy and counting accurately.</p>
            </article>
            <article className="rounded-2xl border border-[#83C0A7] bg-[#CCE5D9] p-6 shadow-sm">
              <h3 className={`${heading} text-xl text-[#003728]`}>Our Strengths</h3>
              <ul className="mt-2 space-y-2 text-[#1F352C]">
                {STRENGTHS.map(([title, text]) => (
                  <li key={title}><strong className="text-[#191C1B]">{title}:</strong> {text}</li>
                ))}
              </ul>
            </article>
          </div>
        </Section>

        <Section id="team" title="Our Management Team" intro="The people and responsibilities that help make every election clear, dependable, and voter-focused.">
          <div className="grid gap-6 md:grid-cols-3">
            {TEAM.map(([Icon, role, text]) => (
              <article key={role} className="rounded-2xl border border-[#D4E1D9] bg-[#EAF3EE] p-6 text-center shadow-sm">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#CCE5D9] text-[#003728]">
                  <Icon size={28} aria-hidden="true" />
                </span>
                <h3 className={`${heading} mt-4 text-lg`}>{role}</h3>
                <p className="mt-2 text-[#404944]">{text}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section id="guidelines" title="Voters Guidelines" intro="Follow these steps to vote correctly.">
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {GUIDELINES.map(([title, text], i) => (
              <li key={title} className="rounded-2xl border border-[#D4E1D9] bg-[#F2F4F1] p-6 transition-colors hover:border-[#83C0A7] hover:bg-[#EAF3EE]">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0B4F3C] text-sm font-bold text-white">{i + 1}</span>
                <h3 className={`${heading} mt-3`}>{title}</h3>
                <p className="mt-1 text-[#404944]">{text}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="faqs" tint narrow title="Frequently Asked Questions">
          <div className="space-y-3">
            {FAQS.map(([q, a]) => (
              <details key={q} className="group rounded-xl border border-[#BFC9C3] border-l-4 border-l-transparent bg-white p-5 shadow-sm transition-colors hover:border-[#83C0A7] open:border-l-[#0B4F3C]">
                <summary className={`${heading} flex list-none cursor-pointer items-center justify-between gap-4 text-[#003728] [&::-webkit-details-marker]:hidden`}>
                  <span>{q}</span>
                  <ChevronDown className="shrink-0 text-[#0B4F3C] transition-transform group-open:rotate-180" size={20} aria-hidden="true" />
                </summary>
                <p className="mt-4 border-t border-[#E1E3E0] pt-4 leading-relaxed text-[#404944]">{a}</p>
              </details>
            ))}
          </div>
        </Section>

        <Section id="contact" narrow title="Contact Us" intro="Have a question? We're here to help.">
          <form
            className="grid gap-4 rounded-2xl border border-[#D4E1D9] bg-[#EAF3EE] p-6 shadow-sm sm:grid-cols-2 sm:p-8"
            onSubmit={(e) => { e.preventDefault(); setNotice(true); }}
          >
            {FIELDS.map(([id, label, type, required]) => (
              <label key={id} className="text-sm font-bold">
                {label}
                <input name={id} type={type} required={required} className={`${input} mt-1 font-normal`} />
              </label>
            ))}
            <label className="text-sm font-bold sm:col-span-2">
              Questions and comments
              <textarea name="message" rows="4" required className={`${input} mt-1 font-normal`} />
            </label>
            <div className="text-center sm:col-span-2">
              <button type="submit" className={primary}>Send message</button>
              {notice && <p role="status" className="mt-3 text-[#6C352F]">Your message was not sent. Messaging isn't connected yet.</p>}
            </div>
          </form>
        </Section>
      </main>

      <footer className="bg-[#0B4F3C] text-white">
        <div className={`${wrap} grid gap-8 py-10 md:grid-cols-3`}>
          <div>
            <Brand />
            <p className="mt-3 text-[#CCE5D9]">Online voting for civic, university and association elections.</p>
            <p className="mt-3 text-sm text-[#CCE5D9]">© {new Date().getFullYear()} e-Vote. All rights reserved.</p>
          </div>
          <ul className="space-y-2 text-[#CCE5D9]">
            {NAV.map(([id, label]) => <li key={id}><a href={`#${id}`} className="hover:text-white">{label}</a></li>)}
          </ul>
          <address className="space-y-2 not-italic text-[#CCE5D9]">
            <p>{CONTACT.address}</p>
            <p>{CONTACT.email}</p>
            <p>{CONTACT.phone}</p>
          </address>
        </div>
      </footer>
    </div>
  );
}