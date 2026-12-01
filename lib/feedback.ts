/** Feedback board: anonymous feature requests, upvotes, reports. */
import { all, get } from "./db";

export type FeedbackPost = {
  id: string;
  title: string;
  body: string;
  status: "open" | "added" | "hidden";
  created_at: string;
  added_at: string | null;
  votes: number;
  /** Did the signed-in student upvote it? */
  voted: boolean;
  /** Is it the signed-in student's own post? (Nobody else's author is ever exposed.) */
  mine: boolean;
};

const SELECT = `
  SELECT p.id, p.title, p.body, p.status, p.created_at, p.added_at,
         (SELECT COUNT(*) FROM feedback_votes v WHERE v.post_id = p.id) AS votes,
         EXISTS (SELECT 1 FROM feedback_votes v WHERE v.post_id = p.id AND v.user_id = ?) AS voted,
         (p.user_id IS NOT NULL AND p.user_id = ?) AS mine
  FROM feedback_posts p`;

type Row = Omit<FeedbackPost, "votes" | "voted" | "mine"> & { votes: number; voted: number; mine: number };
const shape = (r: Row): FeedbackPost => ({ ...r, votes: Number(r.votes), voted: !!r.voted, mine: !!r.mine });

export async function listFeedback(
  userId: string | null,
  sort: "top" | "new",
): Promise<{ open: FeedbackPost[]; added: FeedbackPost[] }> {
  const uid = userId ?? "";
  const [open, added] = await Promise.all([
    all<Row>(
      `${SELECT} WHERE p.status = 'open' ORDER BY ${
        sort === "new" ? "p.created_at DESC" : "votes DESC, p.created_at DESC"
      }`,
      [uid, uid],
    ),
    all<Row>(`${SELECT} WHERE p.status = 'added' ORDER BY p.added_at DESC`, [uid, uid]),
  ]);
  return { open: open.map(shape), added: added.map(shape) };
}

/** Every post, for the moderator list on /admin. */
export async function listFeedbackForAdmin() {
  return all<{
    id: string;
    title: string;
    body: string;
    status: string;
    created_at: string;
    votes: number;
    reports: number;
  }>(
    `SELECT p.id, p.title, p.body, p.status, p.created_at,
            (SELECT COUNT(*) FROM feedback_votes v WHERE v.post_id = p.id) AS votes,
            (SELECT COUNT(*) FROM feedback_reports r WHERE r.post_id = p.id) AS reports
     FROM feedback_posts p ORDER BY (p.status = 'hidden') DESC, reports DESC, p.created_at DESC LIMIT 200`,
  );
}

export async function postsToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const r = await get<{ n: number }>(
    "SELECT COUNT(*) n FROM feedback_posts WHERE user_id = ? AND created_at > ?",
    [userId, since],
  );
  return Number(r?.n ?? 0);
}

/** "3 days ago" — deterministic enough for a server render. */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  const mo = Math.floor(d / 30);
  return `${mo} month${mo === 1 ? "" : "s"} ago`;
}
