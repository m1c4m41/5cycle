/**
 * Keeps the feedback board clean. Runs on the server before a post is saved:
 *  - profanity / slurs (the `obscenity` word list, which also sees through
 *    l33t-speak, repeated letters and spacing tricks);
 *  - harassment phrases aimed at a person;
 *  - links, e-mail addresses and phone numbers (spam and personal details);
 *  - shouting and keyboard-mashing.
 * Nothing here is perfect, so posts can also be reported and are hidden after
 * a few reports (see actions/feedback.ts).
 */
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

const HARASSMENT = [/\bkill\s+your\s*self\b/i, /\bkys\b/i, /\bgo\s+die\b/i, /\bhope\s+you\s+die\b/i, /\bshould\s+(?:just\s+)?die\b/i];
const LINK = /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|app|ly|co|me|xyz|edu|gg)\b)/i;
const EMAIL = /[a-z0-9._%+-]+\s*@\s*[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE = /(?:\+?\d[\s().-]?){9,}/;

export type Verdict = { ok: true } | { ok: false; reason: string };

/** "f u c k" -> "fuck": runs of single letters separated by spaces are joined before matching. */
const squash = (t: string) => t.replace(/\b(?:[a-z0-9]\s+){2,}[a-z0-9]\b/gi, (m) => m.replace(/\s+/g, ""));

export function checkText(text: string, what: string): Verdict {
  const t = text.trim();
  if (matcher.hasMatch(t) || matcher.hasMatch(squash(t))) return { ok: false, reason: `Your ${what} has language that isn't allowed here. Please reword it.` };
  if (HARASSMENT.some((r) => r.test(t))) return { ok: false, reason: `Your ${what} reads as harassment. Keep it about features.` };
  if (EMAIL.test(t) || PHONE.test(t)) return { ok: false, reason: `Please don't include emails or phone numbers in your ${what}.` };
  if (LINK.test(t)) return { ok: false, reason: `Links aren't allowed in the ${what}.` };
  if (/(.)\1{7,}/.test(t)) return { ok: false, reason: `Your ${what} has long strings of repeated characters.` };
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 20 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.7)
    return { ok: false, reason: `Please don't write your ${what} in all capitals.` };
  return { ok: true };
}

export function checkPost(title: string, body: string): Verdict {
  const t = title.trim();
  const b = body.trim();
  if (t.length < 5) return { ok: false, reason: "Give your idea a short title (at least 5 characters)." };
  if (t.length > 80) return { ok: false, reason: "Keep the title to 80 characters." };
  if (b.length < 15) return { ok: false, reason: "Add a few words of detail (at least 15 characters)." };
  if (b.length > 700) return { ok: false, reason: "Keep the details to 700 characters." };
  if (t.split(/\s+/).length < 2) return { ok: false, reason: "Use a few words in the title." };
  const a = checkText(t, "title");
  if (!a.ok) return a;
  return checkText(b, "details");
}
