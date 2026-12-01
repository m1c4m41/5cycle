/**
 * What happens when a student majors at a different Claremont college than
 * their home campus ("off-campus major"). Keyed by the student's HOME campus.
 * Taken from each college's catalog (see `source`); shown next to the major
 * picker when the chosen program belongs to another campus.
 */
export type OffCampusRule = {
  /** yes: allowed with conditions · limited: only some fields · no: not offered as a route */
  allowed: "yes" | "limited" | "no";
  headline: string;
  points: string[];
  source: string;
};

export const OFF_CAMPUS: Record<string, OffCampusRule> = {
  HM: {
    allowed: "yes",
    headline: "Harvey Mudd: allowed, with an HMC technical minor if it's your only major",
    points: [
      "Talk to the Associate/Assistant Dean for Academic Affairs early; they oversee off-campus majors.",
      "If the off-campus major is your only major, you must also complete a minor in an HMC department that grants majors (biology, chemistry, computer science, engineering, mathematics or physics). No minor is needed if it is a second major beside a regular HMC major.",
      "HMC expects at least 10 full courses (30 credits) in the major, even if the other college asks for fewer.",
      "A sole off-campus major needs a senior thesis or an approved capstone (research, Clinic, internship); as a second major the capstone may be waived.",
      "The HMC Common Core, the HSA program and all other HMC graduation requirements still apply. For a sole off-campus major, up to 4 overlapping courses may count toward more than one of the major, HSA and the minor.",
    ],
    source: "https://catalog.hmc.edu/content.php?catoid=28&navoid=1443",
  },
  SC: {
    allowed: "limited",
    headline: "Scripps: allowed only when a comparable program isn't offered at Scripps",
    points: [
      "You follow the other college's major requirements, including at least 8 courses and a senior thesis.",
      "A faculty member in the other department is your major advisor, and a Scripps faculty member serves as a thesis reader. The declaration form needs both advisors' signatures, and the program is reviewed by the dean of the faculty and the Faculty Executive Committee.",
      "If a major is offered at Scripps, the Scripps major requirements apply instead.",
      "All Scripps general education (Core, Breadth, Race and Ethnic Studies, Gender and Women's Studies, language, math) and the 32-course rule still apply.",
    ],
    source: "https://catalog.scrippscollege.edu/content.php?catoid=37&navoid=4665",
  },
  PZ: {
    allowed: "limited",
    headline: "Pitzer: allowed only for fields Pitzer does not offer as a major",
    points: [
      "You follow the other college's requirements for that major (see its catalog).",
      "You also need a Pitzer faculty advisor to oversee your Pitzer Educational Objectives, so Pitzer's breadth and other educational objectives still apply.",
      "Your major advisers are at the other college; you also keep a Pitzer faculty member as an adviser.",
      "At least a 2.00 GPA in your major field is needed to graduate.",
    ],
    source: "https://catalog.pitzer.edu/content.php?catoid=36&navoid=2521",
  },
  PO: {
    allowed: "no",
    headline: "Pomona: you must complete a Pomona major",
    points: [
      "Pomona students may cross-enroll in areas Pomona doesn't teach, but they must complete a Pomona major. Some intercollegiate programs (for example Asian American Studies, Media Studies, Gender and Women's Studies) are Pomona majors that include courses from other colleges.",
      "Cross-enrolled courses are capped at about 40% of your overall program.",
      "All Pomona general education requirements still apply.",
    ],
    source: "https://catalog.pomona.edu/academicpolicies/enrollmentpolicies/enrollment",
  },
  CM: {
    allowed: "yes",
    headline: "CMC: allowed for any major CMC doesn't offer",
    points: [
      "Complete an Off-Campus Major Degree Audit with your CMC advisor and a department member at the other college, then submit it to the CMC Registrar with a Major Change form. Admission to the program is up to the other college.",
      "You follow that college's major requirements, with at least a C (2.00) average in the major.",
      "GE changes: you must take at least 3 CMC social science GE courses and at least 2 CMC humanities GE courses, all outside your major. Your other CMC GE requirements still apply.",
      "Courses at other colleges count toward major or GE only with advance written approval from the department chair.",
      "Senior thesis: you can do it in the other college's major or through CMC. Dual majors that include an off-campus major aren't possible if the other college can't arrange it.",
    ],
    source: "https://catalog.claremontmckenna.edu/content.php?catoid=43&navoid=9158",
  },
};
