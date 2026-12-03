/** Contact details of the student's advisors and mentors (shown under the What-if box). */
export function GuideCards({ guides }: { guides: { id: string; name: string; role: "advisor" | "mentor"; contact_email: string | null; booking_url: string | null }[] }) {
  const list = guides.filter((g) => g.contact_email || g.booking_url);
  if (!list.length) return null;
  return (
    <section aria-label="Your advisors and mentors" className="mt-3 rounded-lg border border-ink-200 bg-white/60 p-3 text-sm">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Need help? Contact</h3>
      <ul className="mt-1 space-y-1">
        {list.map((g) => (
          <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="font-semibold text-ink-900">{g.name}</span>
            <span className="chip border-ink-300 bg-ink-100 text-ink-600">{g.role === "advisor" ? "Advisor" : "Mentor"}</span>
            {g.contact_email && <a href={`mailto:${g.contact_email}`} className="link">{g.contact_email}</a>}
            {g.booking_url && /^https?:\/\//i.test(g.booking_url) && (
              <a href={g.booking_url} target="_blank" rel="noopener noreferrer" className="link">Book a time →</a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
