-- 5Cycle schema. SQLite (node:sqlite). Idempotent: safe to run on every boot.

-- terms of the academic calendar, e.g. FA2026 / SP2027
CREATE TABLE IF NOT EXISTS terms (
  id          TEXT PRIMARY KEY,            -- 'SP2027'
  year        INTEGER NOT NULL,
  term        TEXT NOT NULL,               -- 'FA' | 'SP' | 'SU'
  label       TEXT NOT NULL,               -- 'Spring 2027'
  is_current  INTEGER NOT NULL DEFAULT 0,
  synced_at   TEXT
);

-- One row per *section* (a specific offering of a course in a term).
CREATE TABLE IF NOT EXISTS sections (
  id             TEXT PRIMARY KEY,         -- 'CSCI-005-HM-01-SP2027'
  term_id        TEXT NOT NULL REFERENCES terms(id),
  department     TEXT NOT NULL,
  course_number  INTEGER NOT NULL,
  suffix         TEXT NOT NULL DEFAULT '',
  affiliation    TEXT NOT NULL,            -- CM/PO/HM/SC/PZ + consortium codes (KS, JP, ...)
  section_number INTEGER NOT NULL,
  half           TEXT,                     -- 'F1','P2', ... or NULL for full term
  code_string    TEXT NOT NULL,            -- 'CSCI 005 HM-01 · SP2027'
  course_code    TEXT NOT NULL,            -- 'CSCI 005 HM' (term-independent identity)
  title          TEXT NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  school         TEXT NOT NULL,            -- primaryAssociation: teaching campus
  credits        REAL NOT NULL DEFAULT 0,
  perm_count     INTEGER NOT NULL DEFAULT 0,
  seats_total    INTEGER NOT NULL DEFAULT 0,
  seats_filled   INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'U',-- O/C/R/U
  start_date     TEXT,
  end_date       TEXT,
  potential_error INTEGER NOT NULL DEFAULT 0,
  search         TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS ix_sections_term    ON sections(term_id);
CREATE INDEX IF NOT EXISTS ix_sections_school  ON sections(school);
CREATE INDEX IF NOT EXISTS ix_sections_dept    ON sections(department);
CREATE INDEX IF NOT EXISTS ix_sections_code    ON sections(course_code);
CREATE INDEX IF NOT EXISTS ix_sections_term_school ON sections(term_id, school);
CREATE INDEX IF NOT EXISTS ix_sections_status  ON sections(status);

CREATE TABLE IF NOT EXISTS section_schedules (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  days       TEXT NOT NULL,                -- 'MWF'
  start_time INTEGER NOT NULL,             -- seconds since midnight
  end_time   INTEGER NOT NULL,
  locations  TEXT NOT NULL DEFAULT ''      -- '；'-joined
);
CREATE INDEX IF NOT EXISTS ix_sched_section ON section_schedules(section_id);

-- Instructors are keyed on a normalized name; HyperSchedule gives no stable ID.
CREATE TABLE IF NOT EXISTS instructors (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  normalized    TEXT NOT NULL UNIQUE,
  home_school   TEXT,
  section_count INTEGER NOT NULL DEFAULT 0,
  -- RateMyProfessors mirror (best-effort; see lib/rmp.ts)
  rmp_quality   REAL,
  rmp_difficulty REAL,
  rmp_num_ratings INTEGER,
  rmp_url       TEXT,
  rmp_tags      TEXT,
  rmp_synced_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_instructors_norm ON instructors(normalized);

CREATE TABLE IF NOT EXISTS section_instructors (
  section_id    TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  instructor_id TEXT NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  PRIMARY KEY (section_id, instructor_id)
);
CREATE INDEX IF NOT EXISTS ix_secinstr_instructor ON section_instructors(instructor_id);

-- Registrar course-area designations. Numbered prefixes (1x POM, 2x SCR,
-- 3x CMC, 4x HM, 5x PZ) are general-education categories; alpha codes are
-- department/interdisciplinary programs.
CREATE TABLE IF NOT EXISTS course_areas (
  code        TEXT PRIMARY KEY,
  description TEXT NOT NULL DEFAULT '',
  school      TEXT,                        -- owning campus for GE codes, else NULL
  kind        TEXT NOT NULL DEFAULT 'dept' -- 'ge' | 'dept'
);

CREATE TABLE IF NOT EXISTS section_areas (
  section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  area_code  TEXT NOT NULL REFERENCES course_areas(code),
  PRIMARY KEY (section_id, area_code)
);
CREATE INDEX IF NOT EXISTS ix_areas_area ON section_areas(area_code);

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  school        TEXT NOT NULL,             -- home campus code
  grad_year     INTEGER,
  major_id      TEXT,
  major2_id     TEXT,                      -- double major (tracked like major_id)
  minor_id      TEXT,
  track_id      TEXT,                      -- pre-health track (requirement set kind 'track')
  advisor       TEXT,
  email_verified_at TEXT,                  -- set once they enter the emailed code
  notify_email  INTEGER NOT NULL DEFAULT 0, -- 1 = email me when a seat opens
  role          TEXT NOT NULL DEFAULT 'student', -- 'student' | 'advisor'
  contact_email TEXT,                      -- shown to the students they advise / mentor
  booking_url   TEXT,                      -- Calendly (or similar) link, same audience
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- A course a student has placed in a term. Drives both the timetable and the
-- requirement checklist.
CREATE TABLE IF NOT EXISTS enrollments (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  section_id    TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  term_id       TEXT NOT NULL,
  planned_year  INTEGER,                   -- for multi-year 'which year do I take it' view
  status        TEXT NOT NULL DEFAULT 'planned', -- planned | waitlist | perm_requested | registered
  note          TEXT,
  added_at      TEXT NOT NULL,
  UNIQUE (user_id, section_id)
);
CREATE INDEX IF NOT EXISTS ix_enroll_user ON enrollments(user_id, term_id);

-- Native professor reviews (our own stars), optionally tied to a section.
CREATE TABLE IF NOT EXISTS reviews (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instructor_id TEXT NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  section_id    TEXT REFERENCES sections(id) ON DELETE SET NULL,
  stars         INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  difficulty    REAL,
  workload      TEXT,
  grade         TEXT,
  take_again    INTEGER,
  text          TEXT NOT NULL DEFAULT '',
  tags          TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_reviews_instructor ON reviews(instructor_id);

-- Major / minor / GE requirement catalogs. Seeded from data/requirements/*.json
-- (edit those files, then POST /api/requirements/reload).
CREATE TABLE IF NOT EXISTS requirement_sets (
  id            TEXT PRIMARY KEY,          -- 'ge-CMC' | 'major-CMC-CS' | 'minor-PTZ-ORST'
  school        TEXT NOT NULL,
  kind          TEXT NOT NULL,             -- 'ge' | 'major' | 'minor'
  name          TEXT NOT NULL,
  degree_years  INTEGER,
  total_credits REAL,
  notes         TEXT,
  source        TEXT,
  verified      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sets_school ON requirement_sets(school, kind);

CREATE TABLE IF NOT EXISTS requirement_groups (
  id          TEXT PRIMARY KEY,
  set_id      TEXT NOT NULL REFERENCES requirement_sets(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  position    INTEGER NOT NULL DEFAULT 0,
  min_courses INTEGER,
  min_credits REAL,
  required    INTEGER NOT NULL DEFAULT 1,
  level       TEXT NOT NULL DEFAULT 'any', -- intro | upper | any
  notes       TEXT
);
CREATE INDEX IF NOT EXISTS ix_groups_set ON requirement_groups(set_id);

-- Each group is satisfied by any combination of its rules' matching courses.
CREATE TABLE IF NOT EXISTS requirement_rules (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id TEXT NOT NULL REFERENCES requirement_groups(id) ON DELETE CASCADE,
  match    TEXT NOT NULL                   -- JSON matcher, see lib/requirements.ts
);
CREATE INDEX IF NOT EXISTS ix_rules_group ON requirement_rules(group_id);

-- Manual requirement assignment: a student (or their advisor's designation)
-- locks one course to one or more requirement groups. This overrides the
-- matcher for open-ended groups like "Data-science designated courses" and
-- is the double-dip control: a course counts once per requirement SET
-- (GE / major / minor), while Educational-Objective and Breadth groups may
-- take the same course more than once.
-- Manually entered courses: study-abroad classes, transfer credit,
-- "create your own" / designated courses that have no catalog section.
CREATE TABLE IF NOT EXISTS manual_courses (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  term_id     TEXT,                        -- NULL for pseudo-terms (e.g. summer abroad)
  term_label  TEXT NOT NULL,               -- free text: "Summer 2027 (abroad)"
  title       TEXT NOT NULL,
  credits     REAL NOT NULL,               -- 5C-normalized credits, as entered
  kind        TEXT NOT NULL DEFAULT 'custom',  -- abroad | transfer | custom
  note        TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_manual_user ON manual_courses(user_id);

-- One row per (course, group) so a course can be checked off against
-- several boxes at once (multi-select assignment). A course may be pinned
-- into boxes in several sets at once (major + minor + GE), and
-- educational-objective / breadth boxes may double-dip a course that already
-- counts elsewhere in the same set.
CREATE TABLE IF NOT EXISTS requirement_assignments (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- exactly one of section_id / manual_id is set
  section_id  TEXT REFERENCES sections(id) ON DELETE CASCADE,
  manual_id   TEXT REFERENCES manual_courses(id) ON DELETE CASCADE,
  set_id      TEXT NOT NULL REFERENCES requirement_sets(id) ON DELETE CASCADE,
  group_id    TEXT NOT NULL REFERENCES requirement_groups(id) ON DELETE CASCADE,
  note        TEXT,
  created_at  TEXT NOT NULL,
  UNIQUE (user_id, section_id, group_id),
  UNIQUE (user_id, manual_id, group_id)
);
CREATE INDEX IF NOT EXISTS ix_assign_user ON requirement_assignments(user_id);

-- Per-term planner flags (study abroad, etc.).
CREATE TABLE IF NOT EXISTS user_term_flags (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  term_id     TEXT NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  is_abroad   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, term_id)
);

-- The inbox: seat alerts, mail from the team, invites and website updates.
CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  section_id  TEXT,
  kind        TEXT NOT NULL,               -- seat_open | mail | invite | update
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  read_at     TEXT,
  emailed_at  TEXT,
  sender      TEXT,                        -- shown on mail / invites ("5Cycle team")
  link_url    TEXT,                        -- optional button on an invite / update
  link_label  TEXT
);
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id, read_at);

-- "Notify me when a spot opens" ticks on full, planned classes.
CREATE TABLE IF NOT EXISTS seat_alerts (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  section_id  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, section_id)
);

-- Terms a student studies abroad. No FK to terms: students mark summers and
-- future terms the catalog hasn't published yet.
CREATE TABLE IF NOT EXISTS study_abroad_terms (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  term_id     TEXT NOT NULL,               -- FA2026 / SP2027 / SU2027
  PRIMARY KEY (user_id, term_id)
);

-- A pending email change: the new address only replaces the old one once the
-- student types the code we emailed to it.
CREATE TABLE IF NOT EXISTS email_changes (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  new_email  TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Clinical / volunteer / shadowing hours a student logs on the checklist.
CREATE TABLE IF NOT EXISTS experience_hours (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,                -- volunteer | shadowing | paid | other
  job        TEXT NOT NULL,                -- role / activity
  location   TEXT,
  doctor     TEXT,                         -- who they shadowed
  hours      REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_experience_user ON experience_hours(user_id);

-- Feedback board: anonymous feature requests with upvotes. user_id is kept only for
-- rate limits and "delete my post"; it is never shown. status: open | added | hidden.
CREATE TABLE IF NOT EXISTS feedback_posts (
  id         TEXT PRIMARY KEY,
  user_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  added_at   TEXT
);
CREATE INDEX IF NOT EXISTS ix_feedback_status ON feedback_posts(status, created_at);
CREATE TABLE IF NOT EXISTS feedback_votes (
  post_id    TEXT NOT NULL REFERENCES feedback_posts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS feedback_reports (
  post_id    TEXT NOT NULL REFERENCES feedback_posts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);

-- Forgot-password codes, keyed by the account email.
CREATE TABLE IF NOT EXISTS password_resets (
  email      TEXT PRIMARY KEY,
  code_hash  TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Aggregate view of our own review scores, joined with the RMP mirror.
CREATE VIEW IF NOT EXISTS instructor_ratings AS
SELECT
  i.id,
  i.name,
  i.section_count,
  COUNT(r.id)                       AS review_count,
  ROUND(AVG(r.stars), 2)            AS avg_stars,
  ROUND(AVG(r.difficulty), 2)       AS avg_difficulty,
  i.rmp_quality,
  i.rmp_difficulty                  AS rmp_difficulty,
  i.rmp_num_ratings,
  i.rmp_url
FROM instructors i
LEFT JOIN reviews r ON r.instructor_id = i.id
GROUP BY i.id;

-- Passkeys that unlock the operator console (/admin). Not tied to any student
-- account; the first one is registered with CYCLE_ADMIN_TOKEN.
CREATE TABLE IF NOT EXISTS admin_credentials (
  credential_id TEXT PRIMARY KEY,
  public_key    TEXT NOT NULL,             -- base64url COSE key
  counter       INTEGER NOT NULL DEFAULT 0,
  transports    TEXT,                      -- JSON array
  created_at    TEXT NOT NULL
);


-- Advising: advisor -> mentor (a student) -> mentee, plus direct advisor <-> student links.
-- role 'mentor': parent is an advisor, child is the student serving as their mentor.
-- role 'mentee': parent is a mentor, child is the student they mentor.
-- role 'advisee': parent is an advisor a student asked for directly.
CREATE TABLE IF NOT EXISTS advising_links (
  parent_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (parent_id, child_id)
);
CREATE INDEX IF NOT EXISTS idx_advising_child ON advising_links(child_id);

-- Emailed links. kind 'mentor' / 'mentee' expire after 24h; 'advisor_request' (a student
-- asking an advisor) never expires. The link only works for the invited email address.
CREATE TABLE IF NOT EXISTS advising_invites (
  token      TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,
  from_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_email   TEXT NOT NULL,
  expires_at INTEGER,
  used_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_advising_inv_from ON advising_invites(from_id);

-- A time window in which a mentor / advisor may look at a student's four-year plan.
-- The student has to accept; access only exists while status = 'accepted' and now is inside the window.
CREATE TABLE IF NOT EXISTS advising_sessions (
  id         TEXT PRIMARY KEY,
  host_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT,
  starts_at  INTEGER NOT NULL,
  ends_at    INTEGER NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',  -- pending | accepted | declined | ended
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_adv_sess_host ON advising_sessions(host_id);
CREATE INDEX IF NOT EXISTS idx_adv_sess_student ON advising_sessions(student_id);

-- A suggested change to a student's plan. Nothing happens until the student accepts.
CREATE TABLE IF NOT EXISTS suggestions (
  id         TEXT PRIMARY KEY,
  from_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action     TEXT NOT NULL,                    -- 'add' | 'remove'
  section_id TEXT NOT NULL,
  label      TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',  -- pending | accepted | declined
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sugg_to ON suggestions(to_id);

-- Advisor / mentor calendar: a secret iCal link (Google Calendar, Outlook, ...) synced on demand, plus meetings added by hand.
CREATE TABLE IF NOT EXISTS calendar_feeds (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  last_synced INTEGER,
  last_error  TEXT
);
CREATE TABLE IF NOT EXISTS calendar_events (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source    TEXT NOT NULL,                   -- 'ics' | 'manual'
  starts_at INTEGER NOT NULL,
  ends_at   INTEGER NOT NULL,
  title     TEXT NOT NULL,
  link      TEXT,                            -- Google Meet / Zoom / Calendly page
  attendees TEXT NOT NULL DEFAULT '[]'       -- JSON array of lowercase emails
);
CREATE INDEX IF NOT EXISTS idx_cal_user_time ON calendar_events(user_id, starts_at);
