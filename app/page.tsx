import Link from "next/link";
import { SCHOOLS } from "@/lib/constants";
import { adminSnapshot } from "@/lib/read";
import { FeatureTours } from "@/components/FeatureTours";
import { HeroTutorial } from "@/components/HeroTutorial";
import { Reveal } from "@/components/Reveal";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { SegmentDots } from "@/components/SegmentDots";
import { currentUser } from "@/lib/session";
import { inAdvisingMode } from "@/lib/advising-mode";

/**
 * Landing page. Server component on purpose: the numbers below are read from
 * the local catalog on every request, so nothing here is a hard-coded claim
 * about how big the catalog is. `force-dynamic` also keeps the build from
 * baking a snapshot of the counts into a static page.
 */
export const dynamic = "force-dynamic";

/** The five undergraduate colleges. CGU is a graduate campus, so it is excluded. */
const FIVE_C = SCHOOLS.filter((s) => s.code !== "CG");
/** Left-to-right order of the campus arches. */
const ARCH_ORDER = ["CM", "SC", "PZ", "PO", "HM"] as const;

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div className="rounded-lg border border-ink-200 bg-white px-3 py-2">
      <p className="text-lg font-bold leading-tight text-ink-900">{n}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{label}</p>
    </div>
  );
}

const FEATURES: { title: string; body: string; href: string; cta: string }[] = [
  {
    title: "The full 5C catalog, in one list",
    body: "One searchable list of every section across the five colleges — full course description, course-area designations, professor(s), teaching campus, credits on both the campus and 5C scales, meeting times, seats and open/closed status. The catalog is pulled straight from the consortium registrar's course feed, so it is the live upstream source, not a spreadsheet someone exported last year.",
    href: "/catalog",
    cta: "Browse the catalog →",
  },
  {
    title: "An account planner that ticks itself",
    body: "Pick your campus, major and minor on your profile. You get a live checklist — campus GE, major requirements, minor requirements — that fills itself in as you add classes to your schedule, so you can see which requirement a section would satisfy before you commit to it, and browse backwards from the gaps you still have.",
    href: "/planner",
    cta: "Open your checklist in the planner →",
  },
  {
    title: "A weekly timetable with conflict detection",
    body: "Every section you plan lands on a Mon–Sun grid at its real meeting time, half-term and irregular meetings included. Overlapping sections are flagged on the spot, so you find out about the clash now rather than during registration.",
    href: "/planner",
    cta: "Open the planner →",
  },
  {
    title: "One click to your registrar portal",
    body: "Taught off your home campus? Cross-registration sections are flagged 'perm needed' and one button opens your home campus registrar portal in a new tab — the section's code, term, credits and meeting times are right there on the page to enter into the form.",
    href: "/catalog",
    cta: "Browse the catalog →",
  },
  {
    title: "Professor ratings, ours and theirs",
    body: "Every professor page carries our own student reviews — stars, difficulty, workload, grade, take-again, tags and text — and, where we have actually retrieved one, a mirrored RateMyProfessors score next to it. Where we don't, we show a search link. We never display an invented number.",
    href: "/professors",
    cta: "Browse professors →",
  },
];

/** Newest first. Plain wording: what changed and what it means for a student. */
const UPDATES: { when: string; title: string; body: string }[] = [
  { when: "Dec 2026", title: "Verify your email", body: "Accounts get a short banner to confirm their email with a 6-digit code. Seat-opening emails only go to verified addresses." },
  { when: "Nov 2026", title: "Dark mode available", body: "Flip the ☀️ / 🌙 slider in the top bar." },
  { when: "Nov 2026", title: "What if", body: "Pin a class you haven’t chosen yet and see the striped progress it would add, with every requirement listed in 5C credits." },
  { when: "Nov 2026", title: "Find classes for empty slots", body: "Now one continuous list of everything that fits your schedule, requirement-fillers first and senior thesis classes last." },
  { when: "Nov 2026", title: "Pre-health tracks", body: "Pre-Med, Pre-Dental, Pre-PA and Pre-Nursing checklists, plus a log for clinical, volunteering and shadowing hours." },
  { when: "Nov 2026", title: "Seat alerts by email", body: "Tick “notify me” on a full class and get a bell alert and, if you opt in, an email the moment a seat opens." },
  { when: "Nov 2026", title: "Scroll stays put", body: "Refreshing, or pressing Verify and Save buttons, keeps you at the same spot on the page." },
];

const STEPS: { title: string; body: string }[] = [
  {
    title: "Make an account and say who you are",
    body: "Campus, graduation year, major, minor. That is all the planner needs; nothing is sent to a campus system.",
  },
  {
    title: "Browse the catalog and shortlist sections",
    body: "Filter by term, campus, department, course area, instructor, credits, open seats or perm seats. Each result shows which of your outstanding requirements it would satisfy.",
  },
  {
    title: "Add them to a term and watch the plan update",
    body: "The weekly timetable redraws and flags conflicts; the GE / major / minor checklist ticks itself as requirements are met.",
  },
  {
    title: "Finish registration at your own registrar",
    body: "For off-campus sections the planner opens your home campus registrar portal. The cross-registration form itself is behind campus SSO, so you submit it yourself.",
  },
];

export default async function HomePage() {
  const snap = await adminSnapshot();
  // Advisors and mentors in advising mode don't get the student tutorials.
  const noTutorial = await inAdvisingMode(await currentUser());
  const stats = snap.stats;

  const sectionsBySchool = new Map(stats.bySchool.map((r) => [r.school, Number(r.n)]));

  const SEGMENTS = [
    { id: "top", label: "Start" },
    { id: "colleges", label: "The colleges" },
    { id: "provide", label: "What we provide" },
    { id: "updates", label: "Updates & tutorials" },
    { id: "limits", label: "Limitations" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-20 px-4 py-8 sm:space-y-28 sm:px-6">
      <SegmentDots segments={SEGMENTS} />

      {/* ------------------------------- hero ------------------------------- */}
      <HeroBackdrop src="/campus/hero.jpg" />
      <header id="top" className="flex min-h-[calc(100vh-9rem)] scroll-mt-24 flex-col justify-center">
        <Reveal className="glass max-w-3xl space-y-4 rounded-3xl p-6 sm:p-10">
          <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-ink-900 sm:text-6xl">
            Plan a year at the Claremont Colleges in one tab
          </h1>
          <p className="text-base text-ink-700 sm:text-lg">
            5Cycle puts the whole 5C catalog, your GE / major / minor checklist, a weekly timetable
            with conflict detection, cross-registration perm links and professor reviews in one place.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/catalog" className="btn-primary">
              Browse the catalog
            </Link>
            <Link href="/signup" className="btn-glass">
              Create an account
            </Link>
            {!noTutorial && <HeroTutorial />}
          </div>
        </Reveal>
      </header>

      {/* --------------------------- campus arches --------------------------- */}
      <section id="colleges" className="scroll-mt-24 space-y-6">
        <Reveal className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-ink-900">Five colleges, one catalog</h2>
            <p className="mt-1 text-sm text-ink-600">Pick a campus to browse the classes it teaches.</p>
          </div>
          <span className="text-xs text-ink-500">Section counts are by teaching campus, current catalog.</span>
        </Reveal>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {ARCH_ORDER.map((code, i) => {
            const s = FIVE_C.find((x) => x.code === code)!;
            return (
              <Reveal as="li" key={s.code} delay={i * 110} className="group">
                <Link href={`/catalog?school=${s.code}`} className="block" aria-label={`Browse ${s.name} classes`}>
                  <div className="aspect-[3/4] overflow-hidden rounded-t-full transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl">
                    <img
                      src={`/campus/${s.code.toLowerCase()}.jpg`}
                      alt=""
                      loading="lazy"
                      className="h-full w-full rounded-t-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-3 text-center">
                    <span className="mx-auto mb-1.5 block h-1 w-8 rounded-full" style={{ background: s.accent }} aria-hidden />
                    <p className="text-lg font-bold tracking-tight text-ink-900 group-hover:underline">{s.short}</p>
                    <p className="text-xs text-ink-600">{s.name}</p>
                    <p className="mt-0.5 text-xs font-semibold text-ink-700">
                      {(sectionsBySchool.get(s.code) ?? 0).toLocaleString()} sections
                    </p>
                  </div>
                </Link>
                <p className="mt-1 text-center text-[11px] text-ink-500">
                  GE codes start with <span className="font-mono">{s.gePrefix}</span> ·{" "}
                  <a className="link" href={s.registrarUrl} target="_blank" rel="noreferrer">
                    registrar
                  </a>
                </p>
              </Reveal>
            );
          })}
        </ul>
      </section>

      {/* --------------------------- what we provide --------------------------- */}
      <section id="provide" className="scroll-mt-24 space-y-8">
        <Reveal>
          <h2 className="text-3xl font-bold tracking-tight text-ink-900">What we provide</h2>
        </Reveal>

        {/* Real numbers, read from the catalog on this request. */}
        <Reveal className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat n={stats.sections.toLocaleString()} label="sections" />
          <Stat n={stats.courses.toLocaleString()} label="distinct courses" />
          <Stat n={stats.instructors.toLocaleString()} label="professors" />
          <Stat n={stats.areas.toLocaleString()} label="course areas" />
          <Stat n={snap.requirementSets.toLocaleString()} label="requirement sets" />
          <Stat n={stats.reviews.toLocaleString()} label="student reviews" />
        </Reveal>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 90}>
              <article className="card card-pad flex h-full flex-col gap-2">
                <h3 className="text-sm font-bold text-ink-900">{f.title}</h3>
                <p className="text-sm leading-relaxed text-ink-600">{f.body}</p>
                <Link href={f.href} className="link mt-auto self-start pt-1 text-xs">
                  {f.cta}
                </Link>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="card card-pad space-y-3">
            <h3 className="text-lg font-bold tracking-tight">How it works</h3>
            <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3 rounded-lg border border-ink-200 bg-ink-50 p-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink-900">{step.title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">{step.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>

      {/* ------------------------- updates and tutorials ------------------------- */}
      <section id="updates" className="scroll-mt-24 space-y-6">
        <Reveal>
          <h2 className="text-3xl font-bold tracking-tight text-ink-900">{noTutorial ? "Updates" : "Updates & tutorials"}</h2>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Reveal>
            <section className="card card-pad space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold tracking-tight">What&apos;s new</h3>
                <span className="chip border-brand-300 bg-white text-brand-700">Updates</span>
              </div>
              <ul className="space-y-3">
                {UPDATES.map((u) => (
                  <li key={u.title} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-hidden />
                    <span>
                      <span className="block text-sm font-semibold text-ink-900">
                        {u.title} <span className="ml-1 text-[11px] font-normal text-ink-400">{u.when}</span>
                      </span>
                      <span className="block text-xs leading-relaxed text-ink-600">{u.body}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
          {!noTutorial && (
            <Reveal delay={120}>
              <FeatureTours />
            </Reveal>
          )}
        </div>
      </section>

      {/* --------------------------- limitations ---------------------------- */}
      <section id="limits" className="card scroll-mt-24 space-y-3 border-amber-300 bg-amber-50/60 card-pad">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold tracking-tight text-ink-900">
            What this is <em>not</em> — read before you trust it
          </h2>
          <span className="chip border-amber-300 bg-white text-amber-800">Honest limitations</span>
        </div>
        <ul className="space-y-2 text-sm leading-relaxed text-ink-700">
          <li>
            <strong>Independent student project.</strong> 5Cycle is not affiliated with, endorsed by,
            or operated by the Claremont Colleges or any of the five campuses.
          </li>
          <li>
            <strong>Course data comes from the consortium registrar&rsquo;s public feed.</strong> The
            catalog is pulled from the live course feed the registrar publishes and auto-updates as
            new terms appear, so it inherits that feed&rsquo;s refresh timing. Seat counts,
            open/closed status and perm counts move constantly during registration. Always confirm a
            section in your own campus registration system before you act on it.
          </li>
          <li>
            <strong>Requirement checklists are an advising aid.</strong>{" "}
            {snap.requirementSets > 0 ? (
              <>
                The definitions are working defaults derived from registrar course-area designations
                (numbered areas 1x Pomona, 2x Scripps, 3x CMC, 4x HMC, 5x Pitzer) plus common-core
                patterns. Coverage is partial, and the checklists cannot see overrides, waivers,
                AP/IB credit or catalog-year changes:{" "}
                {snap.unverifiedSets.toLocaleString()} of{" "}
                {snap.requirementSets.toLocaleString()} requirement sets are currently marked
                unverified.
              </>
            ) : (
              <>
                The graduation-checklist definitions are under review with the registrar, so the
                checklist tables may be empty on some campuses. Planning courses in the Planner and
                Catalog is not affected.
              </>
            )}{" "}
            Confirm everything with your registrar and your faculty advisor
            before you graduate on the strength of a green tick.
          </li>
          <li>
            <strong>Nothing here registers you for anything.</strong> 5Cycle never submits a form to
            a campus system, holds a seat, or joins a waitlist. It is a planner: it prepares
            information and links, and you do the registration yourself.
          </li>
        </ul>
      </section>
    </div>
  );
}
