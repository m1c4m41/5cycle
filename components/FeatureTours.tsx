"use client";
/** Step-by-step tours of the neat features, shown on the home page. */
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/util";

type Tour = { id: string; icon: string; title: string; blurb: string; href: string; cta: string; steps: { title: string; body: string }[] };

const TOURS: Tour[] = [
  {
    id: "alerts",
    icon: "🔔",
    title: "Seat alerts",
    blurb: "Get told the moment a full class opens up.",
    href: "/planner",
    cta: "Open the planner",
    steps: [
      { title: "Add a full class", body: "Find a class with a red “Full” seat meter in the catalog and add it to your plan." },
      { title: "Tick “Notify me when a spot opens”", body: "It shows on that class’s card in the planner while it is Planned or Perm requested and full. Untick it any time." },
      { title: "Turn on email", body: "Account → Email card: verify your email with the 6-digit code, then tick “Email me when a seat opens” and Save." },
      { title: "Watch the bell", body: "Every opening lands in the 🔔 with its time. On the notifications page you can also switch on a chime and desktop pop-ups. The site checks every minute." },
      { title: "It stops when you do", body: "Mark the class Registered (or untick the box) and the alerts for it stop." },
    ],
  },
  {
    id: "whatif",
    icon: "🔮",
    title: "What if",
    blurb: "See your progress as if you took a class you haven’t picked yet.",
    href: "/planner",
    cta: "Try it in the planner",
    steps: [
      { title: "Plan a class with no section yet", body: "In the planner’s Course schedule, click “+ plan a class” in a current or future term. Enter a name and credits, tick what it counts for, and add it. It shows as a 📌 pin." },
      { title: "Read the bars", body: "The What if card (next to Enter Course Manually) draws each requirement set twice: solid is your checklist today, striped is what your pinned classes would add." },
      { title: "Open every requirement", body: "“Show every requirement” lists each box: ✓ done, ＋ completed by your pinned classes, ◐ partly filled, ○ still open — all counted in 5C credits." },
      { title: "Change your picks", body: "Click the 🎯 beside a class to change what it counts for, or its credits. Save closes the picker and updates the bars." },
      { title: "Swap in the real class", body: "When you add the actual section from the catalog, it replaces the pin and starts counting on your Checklist." },
    ],
  },
  {
    id: "hours",
    icon: "🩺",
    title: "Pre-health hours log",
    blurb: "Track volunteering, shadowing and clinical hours on your checklist.",
    href: "/requirements",
    cta: "Open the checklist",
    steps: [
      { title: "Pick a pre-health track", body: "Choose Pre-Med, Pre-Dental, Pre-PA or Pre-Nursing when you sign up, or later under Account. It adds a course checklist for that path." },
      { title: "Open the track card", body: "On the Checklist, expand the Pre-health track card. Its course requirements are at the top." },
      { title: "Add your hours", body: "Scroll to “Clinical & volunteer hours”. Enter the job, location, the doctor (if you were shadowing), the type and the hours, then Add hours." },
      { title: "Watch the bar", body: "Pre-Med splits one bar into 100 shadowing + 50 clinical hours with a 200-hour goal; Pre-PA tracks 1,000 paid patient-care hours; Pre-Dental, 100 shadowing hours." },
    ],
  },
  {
    id: "gaps",
    icon: "🧩",
    title: "Find classes for empty slots",
    blurb: "Every class that fits around the ones you already have.",
    href: "/catalog",
    cta: "Open the catalog",
    steps: [
      { title: "Save the classes you have", body: "Add the classes you’re sure about to your plan for the term. They block out their time on your grid." },
      { title: "Click “Find classes for my empty time slots”", body: "It’s under the catalog filters (you need to be signed in)." },
      { title: "Read the order", body: "Classes that fill a requirement on your checklist come first — major, then minor or pre-health, then GE — followed by everything else that fits. Senior thesis and research classes are at the very bottom." },
      { title: "Preview, then add", body: "Click a card to see it as a shaded box on your grid, then Add to plan. The list keeps scrolling; “Show all classes ✕” goes back." },
    ],
  },
  {
    id: "prereq",
    icon: "📘",
    title: "Prerequisite pop-outs",
    blurb: "Hover a prerequisite to read what it is.",
    href: "/catalog",
    cta: "Browse classes",
    steps: [
      { title: "Find a “Prerequisites:” line", body: "It’s on catalog cards, planner cards and each class’s detail page." },
      { title: "Hover or tap a course code", body: "A small box shows the class name and description, with a link to find it in the catalog. “Physics 51” and “Art 110” work too." },
    ],
  },
];

export function FeatureTours() {
  const [t, setT] = useState(0);
  const [i, setI] = useState(0);
  const tour = TOURS[t];
  const step = tour.steps[i];
  const last = i === tour.steps.length - 1;

  return (
    <section aria-label="Feature tours" className="card card-pad space-y-3">
      <div>
        <h2 className="text-lg font-bold tracking-tight">Quick tours</h2>
        <p className="text-xs text-ink-500">Pick a feature and click through it step by step.</p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Choose a tour">
        {TOURS.map((x, idx) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={idx === t}
            onClick={() => {
              setT(idx);
              setI(0);
            }}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
              idx === t
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-ink-300 bg-white text-ink-700 hover:bg-ink-100",
            )}
          >
            <span aria-hidden>{x.icon} </span>
            {x.title}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-ink-200 bg-ink-50 p-3">
        <p className="text-xs text-ink-500">{tour.blurb}</p>
        <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
          Step {i + 1} of {tour.steps.length}
        </p>
        <p className="text-sm font-bold text-ink-900">{step.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-700">{step.body}</p>

        <div className="mt-3 flex items-center gap-1" aria-hidden>
          {tour.steps.map((_, k) => (
            <span key={k} className={cn("h-1.5 flex-1 rounded-full", k <= i ? "bg-brand-600" : "bg-ink-200")} />
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary px-3 py-1 text-xs" disabled={i === 0} onClick={() => setI(i - 1)}>
            ← Back
          </button>
          {!last ? (
            <button type="button" className="btn-primary px-3 py-1 text-xs" onClick={() => setI(i + 1)}>
              Next →
            </button>
          ) : (
            <Link href={tour.href} className="btn-primary px-3 py-1 text-xs">
              {tour.cta} →
            </Link>
          )}
          <button type="button" className="text-xs text-ink-500 underline" onClick={() => setI(0)}>
            Restart
          </button>
        </div>
      </div>
    </section>
  );
}
