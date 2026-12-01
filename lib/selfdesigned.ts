/**
 * Self-designed / special / individualized majors, one per college that has
 * the option, built in code (loaded by ensureBuiltinSets in lib/requirements.ts).
 *
 * Numbers come from each college's own catalog or registrar page (see the
 * `source` of each set). A self-designed major has no fixed course list: the
 * student's advisors/committee approve one, so the course boxes below are
 * "open" (any course, assigned with the 🎯 button) and the process rules are
 * written into the set notes. Rules that can't be counted from the catalog
 * (faculty make-up, committee approval, deadlines) live in the notes only.
 */
import type { TrackSet } from "./prehealth";
import type { Matcher } from "./types";

const any: Matcher = { type: "any" };
const level = (min?: number, max?: number, schools?: ("PO" | "PZ" | "CM" | "HM" | "SC")[]): Matcher => ({
  type: "level",
  min,
  max,
  schools,
});

export const SELF_DESIGNED_SETS: TrackSet[] = [
  {
    id: "major-PZ-SELFDESIGNED",
    school: "PZ",
    kind: "major",
    name: "Self-Designed Major",
    verified: true,
    source: "https://catalog.pitzer.edu/content.php?catoid=36&navoid=2521 · https://www.pitzer.edu/design-your-major",
    notes:
      "Pitzer's self-designed major (2026-27 catalog). Course list: at least 10 courses, no more than 4 introductory and at least 6 upper-level, with a substantial number of advanced courses and some theory and/or research methods courses. Capstone: a synthesizing paper, project, seminar or thesis, with one full-credit independent study devoted to it (or an existing advanced seminar that serves the purpose). " +
      "Advisors: at least 2 faculty in appropriate fields (the heavily represented fields must be among them) and at least 1 from Pitzer; if both are off-campus, a third, Pitzer advisor is required. Advisors write a supporting letter. " +
      "Process: attend the self-designed major information meeting first, then submit the proposal (explanation, student learning outcomes, coherence, mastery, capstone, Major Declaration form with a 10+ course list) to the Registrar's Office for the Curriculum Committee. Normally due no later than the first semester of junior year; in senior year only with an approved petition and a proposal that needs no revision; never approved in the second semester of senior year. " +
      "A self-designed major cannot be one half of a combined major. At least a 2.00 GPA in the major is needed to graduate. Upper-level here means course numbers 100 and up; confirm what counts with your advisors.",
    groups: [
      {
        name: "Upper-level courses (at least 6)",
        minCourses: 6,
        notes: "Numbered 100 or higher. Include a substantial number of advanced courses and some theory and/or research methods.",
        matchers: [level(100)],
      },
      {
        name: "Other major courses (no more than 4 introductory)",
        minCourses: 4,
        notes: "Brings the course list to at least 10. Include your capstone: one full-credit independent study (or approved advanced seminar).",
        matchers: [any],
      },
    ],
  },
  {
    id: "major-PO-SPECIAL",
    school: "PO",
    kind: "major",
    name: "Special Major",
    verified: true,
    source: "https://catalog.pomona.edu/academicpolicies/degreegraduationpolicies/specialmajorsdoublemajorsminors",
    notes:
      "Pomona's special major. You propose a major that is not among Pomona's approved majors and show depth, breadth and coherence; the college must have the faculty expertise to support it. " +
      "Committee: three permanent Claremont Colleges faculty, at least two from Pomona, with a Pomona member as chair. The chair schedules a meeting with the Curriculum Committee, which judges feasibility, cohesion, fit for a liberal arts college, and how it compares with existing majors and minors. " +
      "At least 50% of the curriculum must be coursework offered by permanent Pomona faculty (the rest may be other Claremont Colleges or approved abroad programs). Courses for the major are letter-graded unless the committee notes otherwise, and every Pomona major includes a senior exercise. " +
      "Deadline: the full application is due to the Curriculum Committee by March 1 of sophomore year, or November 1 of sophomore year if you plan to study abroad in the first semester of junior year. " +
      "The number of courses is set by your approved proposal, so the box below is optional; add your approved courses with the 🎯 button.",
    groups: [
      {
        name: "Courses in your approved special major",
        required: false,
        minCourses: 1,
        notes: "Your committee sets the list. At least half must come from permanent Pomona faculty.",
        matchers: [any],
      },
      {
        name: "Senior exercise or thesis (usually numbered 190+)",
        required: false,
        minCourses: 1,
        notes: "Confirm which course or exercise your committee requires; Pomona senior exercises are usually numbered 190 and up.",
        matchers: [level(190, undefined, ["PO"])],
      },
    ],
  },
  {
    id: "major-CM-INDIVIDUALIZED",
    school: "CM",
    kind: "major",
    name: "Individualized Major",
    verified: true,
    source: "https://catalog.claremontmckenna.edu/content.php?catoid=43&navoid=9158",
    notes:
      "CMC's individualized major (2026-27 catalog). You choose courses in two or more disciplines in a coherent way, approved by three CMC faculty members from at least two disciplines. It is for interests that existing CMC or off-campus majors can't meet, and the combination should include an appropriate distribution of introductory, intermediate and advanced courses. It does not replace or reduce the requirements of an existing major. " +
      "At least 10 courses (more if needed for quality exploration of the combined disciplines). Proposal: a complete course list with some alternates, plus your rationale, reviewed by the Registrar and then sent to the Curriculum Committee through the Dean of the Faculty at least 90 days before you complete 24 courses (normally before February 15 of junior year). CMC does not grant honors in the major for individualized majors. " +
      "General education: students with individualized or interdisciplinary majors must complete at least 6 humanities and social science GE courses (humanities fields: foreign literature, literature, philosophy, religious studies; social science fields: economics, government, history, psychology). Courses for the major and GE must be taken for a letter grade. " +
      "Majors can't be changed after the tenth day of classes of your last semester without the Registrar's permission.",
    groups: [
      {
        name: "Individualized major courses (at least 10)",
        minCourses: 10,
        notes: "Approved by three CMC faculty from at least two disciplines. Mix introductory, intermediate and advanced courses. One course can't count toward two major requirements.",
        matchers: [any],
      },
    ],
  },
  {
    id: "major-HM-IPS",
    school: "HM",
    kind: "major",
    name: "Individual Program of Studies (IPS)",
    verified: true,
    source: "https://catalog.hmc.edu/content.php?catoid=28&navoid=1443 · https://www.hmc.edu/registrar/wp-content/uploads/sites/12/2022/10/IPS-Application.pdf",
    notes:
      "Harvey Mudd's Individual Program of Studies (2026-27 catalog): a major you design from predominantly STEM disciplines, consistent with HMC's purposes and different in a significant way from existing majors. " +
      "At least 14 courses (42 credits) forming a coherent set, at least 7 of them (21 credits) at Harvey Mudd, at least 3 of them forming a sequence, and at least 2 of them in each of your last four semesters. It must culminate in original research and design and include a capstone experience of at least two courses. " +
      "Advisors: at least two faculty advisors, one from a technical department and one from the Humanities, Social Sciences and the Arts (HSA) department, plus approval from the Associate/Assistant Dean for Academic Affairs and the Registrar. The application form collects signatures in that order. " +
      "Timing: declare a major or file an IPS plan by the end of semester 4; after semester 6 you need prior approval from the Scholarly Standing Committee. " +
      "The Common Core, the HSA requirement, PE and the 120-credit minimum still apply, with at least a 2.000 cumulative and major GPA. At most 4 courses may count toward both the IPS and the HSA requirement. Ask your advisors whether the two capstone courses are inside the 14.",
    groups: [
      {
        name: "IPS courses at Harvey Mudd (at least 7 of 14)",
        minCourses: 7,
        notes: "At least 7 courses (21 credits) must be taken at HMC. Include your 3-course sequence.",
        matchers: [{ type: "any", schools: ["HM"] }],
      },
      {
        name: "Other IPS courses (any 5C college, bringing the total to 14)",
        minCourses: 7,
        notes: "Up to 7 of the 14 may come from other Claremont Colleges. Include the 2-course capstone with original research and design.",
        matchers: [any],
      },
    ],
  },
  {
    id: "major-SC-SELFDESIGNED",
    school: "SC",
    kind: "major",
    name: "Self-Designed Major",
    verified: true,
    source: "https://catalog.scrippscollege.edu/content.php?catoid=37&navoid=4665",
    notes:
      "Scripps's self-designed major (2026-27 catalog), approved only in exceptional cases by the Academic Policy Subcommittee of the Faculty Executive Committee. At least 10 semester courses including the senior thesis; the program culminates in a thesis. You work closely with a Scripps academic advisor who has experience in the field. " +
      "Petition (form from the Registrar's Office): a description of the major and its learning objectives; why it is a unified, coherent course of study; why it can't be met by existing majors, minors and electives or combinations of them; statements from at least 2 faculty defending it; and the signature of a Scripps faculty member as thesis reader (plus a Claremont Colleges first reader if the Scripps faculty member can't be first reader). Faculty whose courses you count also sign. " +
      "Petitions are not accepted for majors that already exist at The Claremont Colleges. There is no self-designed-specific deadline: declare a major before spring pre-registration of sophomore year, and no new major can be declared after the add deadline (10th day) of the penultimate semester. At least half of major courses must be taken at Scripps unless waived. " +
      "All Scripps general education (Core, Breadth, Race and Ethnic Studies, Gender and Women's Studies, language, math) still applies.",
    groups: [
      {
        name: "Senior thesis",
        minCourses: 1,
        notes: "The program culminates in a senior thesis with a Scripps faculty thesis reader.",
        matchers: [{ type: "title", keywords: ["Thesis"] }],
      },
      {
        name: "Other major courses (bringing the total to 10 with the thesis)",
        minCourses: 9,
        notes: "At least half of the major's courses must be taken at Scripps unless waived. Approved by your advisor and the faculty whose courses you count.",
        matchers: [any],
      },
    ],
  },
];
