import Link from "next/link";
import { get } from "@/lib/db";
import { VerifyNotNow } from "@/components/VerifyNotNow";
import { mailConfigured } from "@/lib/notify";
import { currentUser, isGuestUser } from "@/lib/session";

/**
 * A site-wide reminder for signed-in accounts whose email isn't verified yet.
 * It links to the Email card on the account page and disappears once verified. "Not now" hides it
 * for the current tab only; opening the site again brings it back. Verified accounts never see it.
 */
export async function VerifyBanner() {
  const user = await currentUser();
  if (!user || isGuestUser(user) || !mailConfigured()) return null;
  const row = await get<{ v: string | null }>("SELECT email_verified_at v FROM users WHERE id = ?", [user.id]);
  if (row?.v) return null;
  return (
    <div role="status" className="verify-banner border-b border-amber-300 bg-amber-50 text-amber-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-sm sm:px-6">
        <p>
          <span aria-hidden>✉️ </span>
          <strong>Verify your email.</strong> Confirm {user.email} with a 6-digit code — it keeps your account safe and
          turns on seat-opening emails.
        </p>
        <div className="flex items-center gap-2">
          <Link href="/profile#change-email" className="btn-primary px-3 py-1 text-xs">
            Verify now
          </Link>
          <VerifyNotNow />
        </div>
      </div>
    </div>
  );
}
