"use server";
/** Feedback board actions. Posts are anonymous: the author is stored only for limits and "delete my post". */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { get, newId, nowIso, run } from "@/lib/db";
import { postsToday } from "@/lib/feedback";
import { checkPost } from "@/lib/moderation";
import { adminOk } from "@/lib/admin";
import { assertActionsEnabled, formStr, isAdminToken, userOrRedirect } from "@/lib/server";

const MAX_PER_DAY = 5;
const HIDE_AT_REPORTS = 3;
const back = (q = "") => redirect(`/feedback${q}`);
const notice = (kind: "ok" | "err", msg: string) => `?${kind}=${encodeURIComponent(msg)}`;

export async function postFeedbackForm(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect("/login?next=%2Ffeedback");
  const title = formStr(fd, "title").replace(/\s+/g, " ");
  const body = formStr(fd, "body");
  const keep = `&keep_title=${encodeURIComponent(title)}&keep_body=${encodeURIComponent(body)}`;
  const verdict = checkPost(title, body);
  if (!verdict.ok) back(notice("err", verdict.reason) + keep);
  if ((await postsToday(user.id)) >= MAX_PER_DAY)
    back(notice("err", `You can post ${MAX_PER_DAY} ideas a day. Try again tomorrow, or upvote an existing one.`) + keep);
  const dupe = await get(
    "SELECT 1 FROM feedback_posts WHERE lower(title) = lower(?) AND status <> 'hidden'",
    [title],
  );
  if (dupe) back(notice("err", "Someone already posted that. Upvote it instead!") + keep);
  await run(
    "INSERT INTO feedback_posts(id, user_id, title, body, status, created_at) VALUES(?,?,?,?, 'open', ?)",
    [newId("fb-"), user.id, title, body, nowIso()],
  );
  revalidatePath("/feedback");
  back(notice("ok", "Thanks! Your idea is posted anonymously."));
}

export async function voteFeedbackForm(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect("/login?next=%2Ffeedback");
  const id = formStr(fd, "id");
  const post = await get<{ status: string }>("SELECT status FROM feedback_posts WHERE id = ?", [id]);
  if (!post || post.status !== "open") back(notice("err", "That idea can't be voted on."));
  const had = await get("SELECT 1 FROM feedback_votes WHERE post_id = ? AND user_id = ?", [id, user.id]);
  if (had) await run("DELETE FROM feedback_votes WHERE post_id = ? AND user_id = ?", [id, user.id]);
  else await run("INSERT INTO feedback_votes(post_id, user_id, created_at) VALUES(?,?,?)", [id, user.id, nowIso()]);
  revalidatePath("/feedback");
  back(formStr(fd, "sort") === "new" ? "?sort=new" : "");
}

export async function reportFeedbackForm(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect("/login?next=%2Ffeedback");
  const id = formStr(fd, "id");
  await run("INSERT OR IGNORE INTO feedback_reports(post_id, user_id, created_at) VALUES(?,?,?)", [id, user.id, nowIso()]);
  const n = await get<{ n: number }>("SELECT COUNT(*) n FROM feedback_reports WHERE post_id = ?", [id]);
  if (Number(n?.n ?? 0) >= HIDE_AT_REPORTS)
    await run("UPDATE feedback_posts SET status = 'hidden' WHERE id = ? AND status = 'open'", [id]);
  revalidatePath("/feedback");
  back(notice("ok", "Thanks — reported. Posts that get several reports are hidden for review."));
}

export async function deleteOwnFeedbackForm(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect("/login?next=%2Ffeedback");
  await run("DELETE FROM feedback_posts WHERE id = ? AND user_id = ?", [formStr(fd, "id"), user.id]);
  revalidatePath("/feedback");
  back(notice("ok", "Your post was deleted."));
}

/** Moderator actions from /admin (signed in + the admin token). */
export async function moderateFeedbackForm(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect("/login?next=%2Fadmin");
  const out = (kind: "ok" | "err", msg: string) => redirect(`/admin?${kind}=${encodeURIComponent(msg)}#feedback`);
  if (!(await adminOk(me)) || !isAdminToken(formStr(fd, "token"))) out("err", "Admin token required.");
  const [op, id] = formStr(fd, "op").split("|");
  if (!id) out("err", "Pick a post.");
  if (op === "added") await run("UPDATE feedback_posts SET status = 'added', added_at = ? WHERE id = ?", [nowIso(), id]);
  else if (op === "open") await run("UPDATE feedback_posts SET status = 'open', added_at = NULL WHERE id = ?", [id]);
  else if (op === "hidden") await run("UPDATE feedback_posts SET status = 'hidden' WHERE id = ?", [id]);
  else if (op === "clear") await run("DELETE FROM feedback_reports WHERE post_id = ?", [id]);
  else if (op === "delete") await run("DELETE FROM feedback_posts WHERE id = ?", [id]);
  else out("err", "Unknown action.");
  revalidatePath("/feedback");
  revalidatePath("/admin");
  out("ok", `Done (${op}).`);
}
