import { useEffect, useMemo, useState } from "react";
import {
  generateProfessionalismNotes,
  generateManagerEvaluation,
  saveAssessment,
  fetchEmployees,
  fetchVersions,
  fetchAssessment,
  fetchDashboard,
  type ProfessionalismNotes,
  type EmployeeSummary,
  type AssessmentRecord,
} from "../services/api";
import { TEAMS } from "../constants/teams";

// --------------------------------------------------
// Data — Technical competency assessment
// (Categories → ranked subcategories)
// --------------------------------------------------

type SubCompetency = {
  title: string;
  doText: string;
  dont: string;
  dontText: string;
};

type Category = {
  name: string;
  subs: SubCompetency[];
};

const CATEGORIES: Category[] = [
  {
    name: "Technical Competency & Coding",
    subs: [
      ["Code Quality & Craftsmanship", "Writes clean, readable, maintainable code and follows established patterns.", "Poor code quality", "Messy code, repeats anti-patterns, or ignores standards."],
      ["Language / Framework Proficiency", "Strong command of the core languages and frameworks for the stack.", "Shallow proficiency", "Struggles with core language/framework fundamentals."],
      ["Technical Debt & Standards", "Prevents technical debt and enforces quality standards across the team.", "Introduces debt", "Adds avoidable technical debt or bypasses quality gates."],
      ["Stack-Specific Depth", "Deep in stack essentials (FE: state, async UI, perf, a11y · BE: concurrency, memory, DB, API · DevOps: IaC, containers, config).", "Weak stack depth", "Lacks depth in the stack-specific fundamentals."],
    ].map(toSub),
  },
  {
    name: "Architecture & System Design",
    subs: [
      ["Feature / Component Design", "Designs the architecture of their own features soundly.", "Weak feature design", "Poorly structured features with unclear boundaries."],
      ["Scalability & System Design", "Designs systems that scale (FE: micro-frontends, caching, CDNs · BE: distributed systems, sharding, queues, load balancing).", "Doesn't scale", "Designs that ignore scale, trade-offs, or failure modes."],
      ["Long-term Technical Strategy", "Aligns cross-team technical strategy with business goals for the next 3–5 years.", "No strategic view", "No awareness of long-term or cross-company impact."],
    ].map(toSub),
  },
  {
    name: "Engineering Workflows & Tooling",
    subs: [
      ["Version Control & PRs", "Uses Git effectively and creates clear, reviewable pull requests.", "Weak VCS habits", "Messy history, unclear PRs, or poor review etiquette."],
      ["CI/CD & Automation", "Uses (and at senior levels designs) CI/CD, security scanning, and automation.", "Ignores automation", "Relies on manual steps or bypasses pipelines."],
      ["Tooling Mastery & AI Use", "Masters stack tooling (FE: Vite/Webpack, browser tools · DevOps: Kubernetes, Terraform, Prometheus) and uses AI assistants safely.", "Inefficient tooling", "Struggles with core tools or misuses AI assistants."],
    ].map(toSub),
  },
  {
    name: "Problem Solving & Execution",
    subs: [
      ["Problem Decomposition", "Breaks problems into clear, well-scoped pieces.", "Can't decompose", "Struggles to break down or scope problems."],
      ["Handling Ambiguity & Risk", "Solves ambiguous problems, balances speed vs. debt, and manages risk.", "Blocked by ambiguity", "Gets stuck without explicit requirements; ignores risk."],
      ["Debugging & Delivery", "Reliably delivers and debugs (BE/DevOps: distributed tracing · FE: cross-browser & client perf).", "Unreliable delivery", "Incomplete work or unable to debug complex failures."],
    ].map(toSub),
  },
  {
    name: "Professional Behaviour & Interpersonal Skills",
    subs: [
      ["Dependability & Ownership", "Dependable, proactive, takes direction well, and asks for help when stuck.", "Low ownership", "Unreliable, passive, or reluctant to seek help."],
      ["Communication & Collaboration", "Communicates clearly and collaborates well (FE: with UX/PM · DevOps: with security/stakeholders).", "Weak collaboration", "Poor communication or siloed working style."],
      ["Leadership, Mentorship & Influence", "Leads, mentors, and influences cross-functionally without formal authority.", "No influence", "Unable to mentor or align other teams and stakeholders."],
    ].map(toSub),
  },
];

function toSub(arr: string[]): SubCompetency {
  const [title, doText, dont, dontText] = arr;
  return { title, doText, dont, dontText };
}

// Company objectives grouped by category (for the Overall Objectives Evaluation).
type ObjectiveGroup = { category: string; objectives: string[] };

const OBJECTIVES: ObjectiveGroup[] = [
  {
    category: "Delivery & Execution Excellence",
    objectives: [
      "Ensure predictable and efficient RM delivery aligned to committed schedules and plans.",
      "Ensure high-quality and secure delivery with minimal defects and strong test coverage.",
    ],
  },
  {
    category: "Customer Satisfaction Improvement",
    objectives: [
      "Enhance customer satisfaction by ensuring timely support, reliable deployments, and effective cross-team collaboration to meet customer needs.",
    ],
  },
  {
    category: "Automation & AI Adoption",
    objectives: [
      "Drive adoption of AI and automation to improve development productivity, efficiency, and delivery outcomes.",
    ],
  },
];

// Flattened list used for scoring; each item keeps its parent category.
type ChecklistItem = SubCompetency & { category: string; catIndex: number };

const ITEMS: ChecklistItem[] = CATEGORIES.flatMap((cat, catIndex) =>
  cat.subs.map((sub) => ({ ...sub, category: cat.name, catIndex })),
);

// Precompute the global start offset for each category so grouped rendering
// can map subcategories back to their global score index.
const CATEGORY_OFFSETS: number[] = (() => {
  const offsets: number[] = [];
  let running = 0;
  for (const cat of CATEGORIES) {
    offsets.push(running);
    running += cat.subs.length;
  }
  return offsets;
})();

// Experience / seniority levels
const EXPERIENCE_LEVELS = [
  "Junior",
  "Mid-Level",
  "Senior",
  "Staff / Principal",
];

// Generic, transparent expectation for each seniority level. This is surfaced
// next to every competency so the employee clearly understands the bar being
// applied to the "Strong" expectation for their level.
const LEVEL_EXPECTATIONS: Record<string, string> = {
  "Junior":
    "Learning the fundamentals with guidance. Expected to apply this reliably on well-scoped tasks and steadily need less oversight.",
  "Mid-Level":
    "Works independently. Expected to demonstrate this consistently in day-to-day delivery without close supervision.",
  "Senior":
    "Sets the standard. Expected to master this, make sound trade-offs under ambiguity, and raise the bar for the team.",
  "Staff / Principal":
    "Drives it org-wide. Expected to define best practice, mentor others, and influence outcomes across teams.",
};

// Tech stack focus areas
const TECH_STACKS = [
  "Frontend (React / Vue / iOS)",
  "Backend (Java / Go / Python)",
  "DevOps / Infrastructure",
  "Full Stack",
];

// Stack-specific lens applied to each competency so the expectation is concrete
// for the employee's technical area.
const STACK_FOCUS: Record<string, string> = {
  "Frontend (React / Vue / iOS)":
    "Judged through a frontend lens — component/state design, async UI, performance, accessibility, and UX collaboration.",
  "Backend (Java / Go / Python)":
    "Judged through a backend lens — APIs, data modelling, concurrency, reliability, and service performance.",
  "DevOps / Infrastructure":
    "Judged through a DevOps lens — IaC, containers/orchestration, CI/CD, observability, and security.",
  "Full Stack":
    "Judged end-to-end — from UI/UX through APIs and data to deployment and operability.",
};

const MAX_SCORE = ITEMS.length * 2;

const BANDS = [
  { range: "90–100%", label: "Exceeds Level — consistently operates above expectations for the role." },
  { range: "70–89%", label: "Meets Level — solid, reliable performance for the seniority." },
  { range: "50–69%", label: "Developing — competent but needs more consistency to fully meet the level." },
  { range: "30–49%", label: "Below Level — several competencies need focused improvement." },
  { range: "0–29%", label: "Significant Gaps — core competencies require immediate development." },
];

const STORAGE_KEY = "professionalismAssessmentDraft";

type Draft = {
  employeeName: string;
  managerName: string;
  meetingDate: string;
  roleTeam: string;
  experienceLevel: string;
  techStack: string;
  strengths: string;
  improvements: string;
  actions: string;
  support: string;
  objectivesEvaluation: string;
  aiGrowthFocus: string;
  additionalGrowthFocus: string;
  managerAiGrowthEval: string;
  managerAdditionalGrowthEval: string;
  followupDate: string;
  scores: (number | null)[];
};

function evaluate(total: number, completed: boolean) {
  if (!completed) {
    return {
      level: "Not evaluated yet",
      message: "Complete all competencies to see the overall assessment.",
    };
  }
  const pct = (total / MAX_SCORE) * 100;
  if (pct >= 90)
    return { level: "Exceeds Level", message: "Consistently operates above expectations for the seniority and stack." };
  if (pct >= 70)
    return { level: "Meets Level", message: "Solid, reliable performance that meets expectations for the role." };
  if (pct >= 50)
    return { level: "Developing", message: "Competent foundation but needs more consistency to fully meet the level." };
  if (pct >= 30)
    return { level: "Below Level", message: "Several competencies need focused, measurable improvement." };
  return {
    level: "Significant Gaps",
    message: "Core competencies require immediate development with clear follow-up.",
  };
}

export default function ProfessionalismAssessment() {
  const [employeeName, setEmployeeName] = useState("");
  const [managerName, setManagerName] = useState("Anup Kumar");
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roleTeam, setRoleTeam] = useState(TEAMS[0]);
  const [experienceLevel, setExperienceLevel] = useState(EXPERIENCE_LEVELS[0]);
  const [techStack, setTechStack] = useState(TECH_STACKS[0]);
  const [scores, setScores] = useState<(number | null)[]>(() => Array(ITEMS.length).fill(1));

  // Roster of members for the selected team (reused from the Sprint Dashboard API).
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [actions, setActions] = useState("");
  const [support, setSupport] = useState("");
  const [followupDate, setFollowupDate] = useState("");

  // ---- Employee self-assessment (structured H1 2026 review) ----
  const [objectivesEvaluation, setObjectivesEvaluation] = useState("");
  const [aiGrowthFocus, setAiGrowthFocus] = useState("");
  const [additionalGrowthFocus, setAdditionalGrowthFocus] = useState("");

  // ---- Manager evaluation ----
  const [managerAiGrowthEval, setManagerAiGrowthEval] = useState("");
  const [generatingManagerEval, setGeneratingManagerEval] = useState(false);
  const [managerAdditionalGrowthEval, setManagerAdditionalGrowthEval] = useState("");
  const [generatingManagerAddlEval, setGeneratingManagerAddlEval] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // ---- Versioning / persistence state ----
  const [readOnly, setReadOnly] = useState(false);
  const [viewingVersion, setViewingVersion] = useState<AssessmentRecord | null>(null);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [versions, setVersions] = useState<AssessmentRecord[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  // Derived score data
  const total = useMemo(() => scores.reduce<number>((s, v) => s + (v ?? 0), 0), [scores]);
  const completed = useMemo(() => scores.every((v) => v !== null), [scores]);
  const { level, message } = useMemo(() => evaluate(total, completed), [total, completed]);
  const progress = Math.round((total / MAX_SCORE) * 100);

  // Load draft on mount
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const d = JSON.parse(raw) as Partial<Draft>;
      if (d.employeeName != null) setEmployeeName(d.employeeName);
      if (d.managerName != null) setManagerName(d.managerName);
      if (d.meetingDate) setMeetingDate(d.meetingDate);
      if (d.roleTeam != null) setRoleTeam(d.roleTeam);
      if (d.experienceLevel) setExperienceLevel(d.experienceLevel);
      if (d.techStack) setTechStack(d.techStack);
      if (d.strengths != null) setStrengths(d.strengths);
      if (d.improvements != null) setImprovements(d.improvements);
      if (d.actions != null) setActions(d.actions);
      if (d.support != null) setSupport(d.support);
      if (d.objectivesEvaluation != null) setObjectivesEvaluation(d.objectivesEvaluation);
      if (d.aiGrowthFocus != null) setAiGrowthFocus(d.aiGrowthFocus);
      if (d.additionalGrowthFocus != null) setAdditionalGrowthFocus(d.additionalGrowthFocus);
      if (d.managerAiGrowthEval != null) setManagerAiGrowthEval(d.managerAiGrowthEval);
      if (d.managerAdditionalGrowthEval != null) setManagerAdditionalGrowthEval(d.managerAdditionalGrowthEval);
      if (d.followupDate != null) setFollowupDate(d.followupDate);
      if (Array.isArray(d.scores)) {
        setScores((prev) => prev.map((_, i) => (d.scores![i] ?? 1)));
      }
    } catch {
      /* ignore corrupt draft */
    }
  }, []);

  // Fetch the roster for the selected team from the Sprint Dashboard API and
  // reuse those member names as the employee options.
  useEffect(() => {
    if (!roleTeam) {
      setTeamMembers([]);
      return;
    }
    const controller = new AbortController();
    setMembersLoading(true);
    fetchDashboard(roleTeam, controller.signal)
      .then((res) => {
        const members = (res.data?.insights?.team ?? []) as { name: string }[];
        const names = members
          .map((m) => m?.name)
          .filter((n): n is string => Boolean(n))
          .sort((a, b) => a.localeCompare(b));
        setTeamMembers(names);
      })
      .catch((err) => {
        const name = (err as { name?: string })?.name;
        if (name === "CanceledError" || name === "AbortError") return;
        console.error("Failed to load team members", err);
        setTeamMembers([]);
      })
      .finally(() => setMembersLoading(false));
    return () => controller.abort();
  }, [roleTeam]);

  const setScore = (index: number, value: number) =>
    setScores((prev) => prev.map((s, i) => (i === index ? value : s)));

  const saveDraft = () => {
    const draft: Draft = {
      employeeName, managerName, meetingDate, roleTeam,
      experienceLevel, techStack,
      strengths, improvements, actions, support,
      objectivesEvaluation, aiGrowthFocus,
      additionalGrowthFocus, managerAiGrowthEval, managerAdditionalGrowthEval,
      followupDate, scores,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    alert("Draft saved in this browser.");
  };

  const resetForm = () => {
    if (!confirm("Reset all scores and notes?")) return;
    localStorage.removeItem(STORAGE_KEY);
    setEmployeeName("");
    setRoleTeam(TEAMS[0]);
    setScores(Array(ITEMS.length).fill(1));
    setStrengths("");
    setImprovements("");
    setActions("");
    setSupport("");
    setObjectivesEvaluation("");
    setAiGrowthFocus("");
    setAdditionalGrowthFocus("");
    setManagerAiGrowthEval("");
    setManagerAdditionalGrowthEval("");
    setFollowupDate("");
  };

  const generateNotes = async () => {
    setGenerating(true);
    setAiError(null);
    try {
      const { data } = await generateProfessionalismNotes({
        employeeName,
        roleTeam,
        experienceLevel,
        techStack,
        total,
        maxScore: MAX_SCORE,
        level,
        items: ITEMS.map((it, i) => ({ category: it.category, title: it.title, score: scores[i] })),
        selfAssessment: {
          objectivesEvaluation,
          aiGrowthFocus,
          additionalGrowthFocus,
        },
        managerAiGrowthEval,
      });
      const notes = data as ProfessionalismNotes;
      if (notes.strengths) setStrengths(notes.strengths);
      if (notes.improvements) setImprovements(notes.improvements);
      if (notes.actions) setActions(notes.actions);
      if (notes.support) setSupport(notes.support);
    } catch (e) {
      console.error(e);
      setAiError("Could not generate notes. Please ensure the backend is running and try again.");
    } finally {
      setGenerating(false);
    }
  };

  const generateManagerEval = async () => {
    setGeneratingManagerEval(true);
    setAiError(null);
    try {
      const { data } = await generateManagerEvaluation({
        employeeName,
        roleTeam,
        experienceLevel,
        techStack,
        total,
        maxScore: MAX_SCORE,
        level,
        items: ITEMS.map((it, i) => ({ category: it.category, title: it.title, score: scores[i] })),
        selfAssessment: {
          objectivesEvaluation,
          aiGrowthFocus,
          additionalGrowthFocus,
        },
        focusArea: "ai",
      });
      if (data.evaluation) setManagerAiGrowthEval(data.evaluation);
    } catch (e) {
      console.error(e);
      setAiError("Could not generate manager evaluation. Please ensure the backend is running and try again.");
    } finally {
      setGeneratingManagerEval(false);
    }
  };

  const generateManagerAdditionalEval = async () => {
    setGeneratingManagerAddlEval(true);
    setAiError(null);
    try {
      const { data } = await generateManagerEvaluation({
        employeeName,
        roleTeam,
        experienceLevel,
        techStack,
        total,
        maxScore: MAX_SCORE,
        level,
        items: ITEMS.map((it, i) => ({ category: it.category, title: it.title, score: scores[i] })),
        selfAssessment: {
          objectivesEvaluation,
          aiGrowthFocus,
          additionalGrowthFocus,
        },
        focusArea: "additional",
      });
      if (data.evaluation) setManagerAdditionalGrowthEval(data.evaluation);
    } catch (e) {
      console.error(e);
      setAiError("Could not generate manager evaluation. Please ensure the backend is running and try again.");
    } finally {
      setGeneratingManagerAddlEval(false);
    }
  };

  // ---- Versioning handlers ----

  const loadEmployees = async () => {
    try {
      const { data } = await fetchEmployees();
      setEmployees(data);
    } catch (e) {
      console.error("Failed to load employees", e);
    }
  };

  // Load the saved-people list whenever the history panel opens.
  useEffect(() => {
    if (panelOpen) loadEmployees();
  }, [panelOpen]);

  const openVersionsFor = async (employee: string) => {
    setSelectedEmployee(employee);
    try {
      const { data } = await fetchVersions(employee);
      setVersions(data);
    } catch (e) {
      console.error("Failed to load versions", e);
      setVersions([]);
    }
  };

  const applyRecordToForm = (rec: AssessmentRecord) => {
    setEmployeeName(rec.employeeName);
    setManagerName(rec.managerName || "");
    setMeetingDate(rec.meetingDate || "");
    setRoleTeam(rec.roleTeam || "");
    if (rec.experienceLevel) setExperienceLevel(rec.experienceLevel);
    if (rec.techStack) setTechStack(rec.techStack);
    setScores(
      ITEMS.map((_, i) => (rec.scores?.[i] ?? null)),
    );
    setStrengths(rec.notes?.strengths || "");
    setImprovements(rec.notes?.improvements || "");
    setActions(rec.notes?.actions || "");
    setSupport(rec.notes?.support || "");
    setObjectivesEvaluation(rec.selfAssessment?.objectivesEvaluation || "");
    setAiGrowthFocus(rec.selfAssessment?.aiGrowthFocus || "");
    setAdditionalGrowthFocus(rec.selfAssessment?.additionalGrowthFocus || "");
    setManagerAiGrowthEval(rec.managerAiGrowthEval || "");
    setManagerAdditionalGrowthEval(rec.managerAdditionalGrowthEval || "");
    setFollowupDate(rec.followupDate || "");
  };

  const viewVersion = async (id: string) => {
    try {
      const { data } = await fetchAssessment(id);
      applyRecordToForm(data);
      setViewingVersion(data);
      setReadOnly(true);
      setPanelOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error("Failed to open version", e);
    }
  };

  const exitReadOnly = () => {
    setReadOnly(false);
    setViewingVersion(null);
  };

  const saveVersion = async () => {
    if (!employeeName.trim()) {
      setSaveMsg("Please enter an employee name before saving.");
      return;
    }
    setSaving(true);
    setSaveMsg(null);
    try {
      const { data } = await saveAssessment({
        employeeName: employeeName.trim(),
        managerName,
        meetingDate,
        roleTeam,
        experienceLevel,
        techStack,
        followupDate,
        total,
        maxScore: MAX_SCORE,
        level,
        scores,
        items: ITEMS.map((it, i) => ({ category: it.category, title: it.title, score: scores[i] })),
        notes: { strengths, improvements, actions, support },
        selfAssessment: {
          objectivesEvaluation,
          aiGrowthFocus,
          additionalGrowthFocus,
        },
        managerAiGrowthEval,
        managerAdditionalGrowthEval,
      });
      setSaveMsg(`Saved as version ${data.version} for ${data.employeeName}.`);
      // Refresh lists if the panel is showing this person
      loadEmployees();
      if (selectedEmployee) openVersionsFor(selectedEmployee);
    } catch (e) {
      console.error(e);
      setSaveMsg("Could not save. Please ensure the backend is running and try again.");
    } finally {
      setSaving(false);
    }
  };

  const startNewVersion = () => {
    // Keep the person's details but clear scores/notes to author a fresh version.
    exitReadOnly();
    setSaveMsg(null);
  };

  return (
    <div style={styles.scrollHost}>
      <div style={styles.page}>
      {/* Hero */}
      <section style={styles.hero}>
        <div style={styles.heroGrid}>
          <div>
            <span style={styles.eyebrow}>Engineering 1:1 Template</span>
            <h1 style={styles.h1}>Technical Competency Assessment</h1>
            <p style={styles.heroP}>
              Evaluate engineering competencies against seniority and tech stack, then let AI
              generate a tailored 1:1 discussion focused on growth and next steps.
            </p>
          </div>
          <div style={styles.scoreCard}>
            <div style={styles.scoreNumber}>
              {total}
              <span style={{ fontSize: 24 }}>/{MAX_SCORE}</span>
            </div>
            <div style={styles.scoreLabel}>{level}</div>
            <div style={styles.progress}>
              <div style={{ ...styles.progressFill, width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div style={styles.toolbar}>
        <button style={{ ...styles.btn, ...styles.btnSecondary }} onClick={() => setPanelOpen(true)}>
          🗂 History
        </button>
        <button style={{ ...styles.btn, ...styles.btnSecondary }} onClick={() => window.print()}>
          Print / Save PDF
        </button>
        <button
          style={{ ...styles.btn, ...styles.btnDanger, ...(readOnly ? styles.btnDisabled : {}) }}
          onClick={resetForm}
          disabled={readOnly}
        >
          Reset
        </button>
        <button
          style={{ ...styles.btn, ...styles.btnPrimary, ...(readOnly ? styles.btnDisabled : {}) }}
          onClick={saveDraft}
          disabled={readOnly}
        >
          Save Draft
        </button>
        <button
          style={{ ...styles.btn, ...styles.btnSave, ...(saving || readOnly ? styles.btnDisabled : {}) }}
          onClick={saveVersion}
          disabled={saving || readOnly}
        >
          {saving ? "Saving…" : "💾 Save Version"}
        </button>
      </div>

      {saveMsg && <div style={styles.saveBanner}>{saveMsg}</div>}

      {readOnly && viewingVersion && (
        <div style={styles.readonlyBanner}>
          <div>
            👁 Viewing <strong>version {viewingVersion.version}</strong> of{" "}
            <strong>{viewingVersion.employeeName}</strong> · saved{" "}
            {new Date(viewingVersion.createdAt).toLocaleString()} ·{" "}
            <em>read-only</em>
          </div>
          <button style={{ ...styles.btn, ...styles.btnPrimary }} onClick={startNewVersion}>
            ✎ Edit as new version
          </button>
        </div>
      )}

      {/* Meeting details */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.h2}>Meeting Details</h2>
            <div style={styles.subtitle}>Complete this before starting the discussion.</div>
          </div>
        </div>
        <div style={styles.profileGrid}>
          <Field label="Team">
            <select style={styles.input} value={roleTeam}
              disabled={readOnly}
              onChange={(e) => { setRoleTeam(e.target.value); setEmployeeName(""); }}>
              {TEAMS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Employee">
            <select style={styles.input} value={employeeName}
              disabled={readOnly}
              onChange={(e) => setEmployeeName(e.target.value)}>
              <option value="">
                {membersLoading ? "Loading team…" : "Select an employee"}
              </option>
              {/* Ensure a previously-saved name still shows even if not in the roster */}
              {employeeName && !teamMembers.includes(employeeName) && (
                <option value={employeeName}>{employeeName}</option>
              )}
              {teamMembers.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Meeting Date">
            <input style={styles.input} type="date" value={meetingDate}
              disabled={readOnly}
              onChange={(e) => setMeetingDate(e.target.value)} />
          </Field>
          <Field label="Experience / Seniority">
            <select style={styles.input} value={experienceLevel}
              disabled={readOnly}
              onChange={(e) => setExperienceLevel(e.target.value)}>
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
          </Field>
          <Field label="Tech Stack">
            <select style={styles.input} value={techStack}
              disabled={readOnly}
              onChange={(e) => setTechStack(e.target.value)}>
              {TECH_STACKS.map((ts) => (
                <option key={ts} value={ts}>{ts}</option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      {/* Checklist */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.h2}>Technical Competency Assessment</h2>
            <div style={styles.subtitle}>
              Score each competency: 0 = Below expectation, 1 = Meets, 2 = Exceeds — judged
              against a <strong>{experienceLevel}</strong> engineer on <strong>{techStack}</strong>.
            </div>
          </div>
        </div>
        {/* Transparent calibration banner — makes the bar explicit for the employee */}
        <div style={styles.calibrationBanner}>
          <div style={styles.calibrationRow}>
            <span style={styles.calibrationTag}>Level bar · {experienceLevel}</span>
            <span style={styles.calibrationText}>{LEVEL_EXPECTATIONS[experienceLevel]}</span>
          </div>
          <div style={styles.calibrationRow}>
            <span style={styles.calibrationTag}>Stack lens · {techStack}</span>
            <span style={styles.calibrationText}>{STACK_FOCUS[techStack]}</span>
          </div>
        </div>
        <div style={styles.assessmentList}>
          {CATEGORIES.map((cat, catIndex) => {
            const offset = CATEGORY_OFFSETS[catIndex];
            const catMax = cat.subs.length * 2;
            const catTotal = cat.subs.reduce(
              (sum, _s, si) => sum + (scores[offset + si] ?? 0),
              0,
            );
            const catDone = cat.subs.every((_s, si) => scores[offset + si] !== null);
            return (
              <div key={cat.name} style={styles.categoryBlock}>
                <div style={styles.categoryHeader}>
                  <span style={styles.categoryName}>{cat.name}</span>
                  <span
                    style={{
                      ...styles.categoryScore,
                      ...(catDone ? {} : { opacity: 0.5 }),
                    }}
                  >
                    {catTotal}/{catMax}
                  </span>
                </div>
                {cat.subs.map((sub, si) => {
                  const index = offset + si;
                  return (
                    <div key={index} style={styles.item}>
                      <div style={styles.itemNumber}>{index + 1}</div>
                      <div style={styles.doCol}>
                        <span style={{ ...styles.tag, ...styles.doTag }}>✓ Strong</span>
                        <div style={styles.itemTitle}>{sub.title}</div>
                        <div style={styles.itemText}>{sub.doText}</div>
                        <div style={styles.expectation}>
                          <span style={styles.expectationLabel}>Expected at {experienceLevel}</span>
                          {LEVEL_EXPECTATIONS[experienceLevel]}
                        </div>
                      </div>
                      <div style={styles.dontCol}>
                        <span style={{ ...styles.tag, ...styles.dontTag }}>✕ Watch</span>
                        <div style={styles.itemTitle}>{sub.dont}</div>
                        <div style={styles.itemText}>{sub.dontText}</div>
                      </div>
                      <div style={styles.rating}>
                        <label style={styles.label}>Rating</label>
                        <div style={styles.ratingButtons}>
                          {[0, 1, 2].map((v) => (
                            <button
                              key={v}
                              type="button"
                              disabled={readOnly}
                              style={{
                                ...styles.rateBtn,
                                ...(scores[index] === v ? styles.rateBtnActive : {}),
                                ...(readOnly ? { cursor: "default" } : {}),
                              }}
                              onClick={() => !readOnly && setScore(index, v)}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      {/* Levels */}
      <section style={styles.section}>
        <h2 style={styles.h2}>Competency Levels</h2>
        <div style={styles.scoreGuide}>
          {BANDS.map((b) => {
            const active = completed && b.label.startsWith(level);
            return (
              <div key={b.range} style={{ ...styles.band, ...(active ? styles.bandActive : {}) }}>
                <strong style={styles.bandStrong}>
                  {b.range}
                  {active ? <span style={styles.bandBadge}>You are here</span> : null}
                </strong>
                <small style={styles.bandSmall}>{b.label}</small>
              </div>
            );
          })}
        </div>
        <div style={styles.summaryCard}>
          <div>
            <div style={styles.summaryLevel}>{completed ? level : "Complete the assessment"}</div>
            <div style={styles.summaryMessage}>{message}</div>
          </div>
          <div style={{ fontSize: 34 }}>📌</div>
        </div>
      </section>

      {/* Employee self-assessment */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.h2}>Employee Self-Assessment (H1 2026)</h2>
            <div style={styles.subtitle}>
              The employee's own review. The AI will factor this in when generating the overall report.
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gap: 18 }}>
          <div>
            <div style={styles.subHeading}>1. Overall Objectives Evaluation</div>
            <div style={styles.helpText}>
              Reflect on progress toward objectives — key achievements and challenges, overall impact
              (ownership, speed of execution, AI usage, collaboration, innovation) — and plans to
              achieve objectives for the second half of 2026. (3–4 sentences)
            </div>
            <div style={styles.objectivesCard}>
              {OBJECTIVES.map((group) => (
                <div key={group.category} style={styles.objectiveGroup}>
                  <div style={styles.objectiveCategory}>{group.category}</div>
                  <ul style={styles.objectiveList}>
                    {group.objectives.map((obj) => (
                      <li key={obj} style={styles.objectiveItem}>{obj}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <textarea style={styles.textarea} value={objectivesEvaluation}
              disabled={readOnly}
              placeholder="Provide a brief answer of 3-4 sentences…"
              onChange={(e) => setObjectivesEvaluation(e.target.value)} />
          </div>

          <div>
            <div style={styles.subHeading}>2. Growth Focuses Check-in</div>

            <div style={styles.discussionGrid}>
              <Field label="AI Growth Focus — main achievements & how I'll advance it in H2 2026">
                <textarea style={styles.textarea} value={aiGrowthFocus}
                  disabled={readOnly}
                  placeholder={"- Achievement one\n- Achievement two\n- How I'll advance it in H2 2026"}
                  onChange={(e) => setAiGrowthFocus(e.target.value)} />
              </Field>
              <Field label="Additional Growth Focus — how I put it into practice & how I'll advance it in H2 2026">
                <textarea style={styles.textarea} value={additionalGrowthFocus}
                  disabled={readOnly}
                  placeholder={"- How I put it into practice\n- How I'll advance it in H2 2026"}
                  onChange={(e) => setAdditionalGrowthFocus(e.target.value)} />
              </Field>
            </div>
          </div>
        </div>
      </section>

      {/* Manager evaluation */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.h2}>Manager Evaluation</h2>
            <div style={styles.subtitle}>AI-generated from the assessment &amp; self-review. You can edit the result.</div>
          </div>
        </div>

        <div style={{ display: "grid", gap: 20 }}>
          <div>
            <div style={styles.evalHeader}>
              <label style={styles.label}>Evaluation of the employee's AI Growth Focus progress</label>
              <button
                style={{ ...styles.btn, ...styles.btnAi, ...(generatingManagerEval || readOnly ? styles.btnDisabled : {}) }}
                onClick={generateManagerEval}
                disabled={generatingManagerEval || readOnly}
              >
                {generatingManagerEval ? "Generating…" : "✨ Generate with AI"}
              </button>
            </div>
            <textarea style={styles.textarea} value={managerAiGrowthEval}
              disabled={readOnly}
              placeholder="Share your evaluation with specific examples and the expected outcomes for the rest of the year…"
              onChange={(e) => setManagerAiGrowthEval(e.target.value)} />
          </div>

          <div>
            <div style={styles.evalHeader}>
              <label style={styles.label}>Evaluation of the employee's Additional Growth Focus progress</label>
              <button
                style={{ ...styles.btn, ...styles.btnAi, ...(generatingManagerAddlEval || readOnly ? styles.btnDisabled : {}) }}
                onClick={generateManagerAdditionalEval}
                disabled={generatingManagerAddlEval || readOnly}
              >
                {generatingManagerAddlEval ? "Generating…" : "✨ Generate with AI"}
              </button>
            </div>
            <textarea style={styles.textarea} value={managerAdditionalGrowthEval}
              disabled={readOnly}
              placeholder="Share your evaluation on the employee's progress with their Additional Growth Focus, supported by specific examples and the expected outcomes for the rest of the year…"
              onChange={(e) => setManagerAdditionalGrowthEval(e.target.value)} />
          </div>
        </div>
      </section>

      {/* Discussion notes */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.h2}>1:1 Discussion Notes</h2>
            <div style={styles.subtitle}>Focus on specific examples and practical next steps.</div>
          </div>
          <button
            style={{ ...styles.btn, ...styles.btnAi, ...(generating || readOnly ? styles.btnDisabled : {}) }}
            onClick={generateNotes}
            disabled={generating || readOnly}
          >
            {generating ? "Generating…" : "✨ Generate with AI"}
          </button>
        </div>

        {aiError && <div style={styles.errorBanner}>{aiError}</div>}

        <div style={styles.discussionGrid}>
          <Field label="Strengths Observed">
            <textarea style={styles.textarea} value={strengths}
              disabled={readOnly}
              placeholder="What is going well? Add clear examples."
              onChange={(e) => setStrengths(e.target.value)} />
          </Field>
          <Field label="Areas to Improve">
            <textarea style={styles.textarea} value={improvements}
              disabled={readOnly}
              placeholder="Which behaviours need more consistency?"
              onChange={(e) => setImprovements(e.target.value)} />
          </Field>
          <Field label="Agreed Actions">
            <textarea style={styles.textarea} value={actions}
              disabled={readOnly}
              placeholder="List 2–3 practical actions for the next month."
              onChange={(e) => setActions(e.target.value)} />
          </Field>
          <Field label="Support Needed from Manager">
            <textarea style={styles.textarea} value={support}
              disabled={readOnly}
              placeholder="What guidance, training, or support is required?"
              onChange={(e) => setSupport(e.target.value)} />
          </Field>
        </div>

        <div style={{ marginTop: 16 }}>
          <Field label="Follow-up Date">
            <input style={{ ...styles.input, maxWidth: 260 }} type="date" value={followupDate}
              disabled={readOnly}
              onChange={(e) => setFollowupDate(e.target.value)} />
          </Field>
        </div>
        <div style={styles.signature}>
          Prepared for professional development discussions · Manager: {managerName || "Anup Kumar"}
        </div>
      </section>
      </div>

      {/* History drawer */}
      {panelOpen && (
        <div style={styles.overlay} onClick={() => setPanelOpen(false)}>
          <aside style={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div style={styles.drawerHeader}>
              <div>
                <h3 style={styles.drawerTitle}>Saved Discussions</h3>
                <div style={styles.subtitle}>
                  {selectedEmployee ? `Versions for ${selectedEmployee}` : "Pick a person to see their versions"}
                </div>
              </div>
              <button style={styles.closeBtn} onClick={() => setPanelOpen(false)}>✕</button>
            </div>

            {!selectedEmployee ? (
              <div style={styles.drawerBody}>
                {employees.length === 0 && (
                  <div style={styles.emptyState}>No saved discussions yet.</div>
                )}
                {employees.map((emp) => (
                  <button
                    key={emp.employeeName}
                    style={styles.employeeRow}
                    onClick={() => openVersionsFor(emp.employeeName)}
                  >
                    <div>
                      <div style={styles.employeeName}>{emp.employeeName}</div>
                      <div style={styles.employeeMeta}>
                        {emp.roleTeam || "—"} · {emp.versionCount} version{emp.versionCount > 1 ? "s" : ""}
                      </div>
                    </div>
                    <div style={styles.employeeScore}>
                      <div style={{ fontWeight: 800 }}>{emp.latestScore}/{MAX_SCORE}</div>
                      <div style={styles.employeeMeta}>{emp.latestLevel}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={styles.drawerBody}>
                <button
                  style={styles.backBtn}
                  onClick={() => { setSelectedEmployee(""); setVersions([]); }}
                >
                  ← All people
                </button>
                {versions.length === 0 && (
                  <div style={styles.emptyState}>No versions found.</div>
                )}
                {versions.map((v) => (
                  <div key={v.id} style={styles.versionRow}>
                    <div>
                      <div style={styles.employeeName}>Version {v.version}</div>
                      <div style={styles.employeeMeta}>
                        {new Date(v.createdAt).toLocaleString()} · {v.total}/{v.maxScore} · {v.level}
                      </div>
                    </div>
                    <button
                      style={{ ...styles.btn, ...styles.btnSecondary, padding: "8px 12px" }}
                      onClick={() => viewVersion(v.id)}
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={styles.label}>{label}</label>
      {children}
    </div>
  );
}

// --------------------------------------------------
// Inline styles (faithful to the source template)
// --------------------------------------------------

const c = {
  navy: "#0f2742",
  blue: "#245b8f",
  green: "#2f8f6b",
  greenSoft: "#eaf8f2",
  orangeSoft: "#fff4e8",
  red: "#c94d4d",
  redSoft: "#fdeeee",
  ink: "#1d2a36",
  muted: "#667788",
  line: "#dce5ec",
  white: "#ffffff",
};

const styles: Record<string, React.CSSProperties> = {
  scrollHost: {
    width: "100%",
    flex: "1 1 0",
    minHeight: 0,
    overflowY: "auto",
    overflowX: "hidden",
    WebkitOverflowScrolling: "touch",
    boxSizing: "border-box",
  },
  page: {
    width: "min(1180px, calc(100% - 32px))",
    margin: "28px auto 60px",
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    color: c.ink,
    lineHeight: 1.5,
  },
  hero: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 28,
    padding: 34,
    color: c.white,
    background: `linear-gradient(135deg, ${c.navy}, ${c.blue})`,
    boxShadow: "0 18px 45px rgba(15, 39, 66, 0.12)",
  },
  heroGrid: {
    display: "grid",
    gridTemplateColumns: "1.5fr .7fr",
    gap: 28,
    alignItems: "center",
    position: "relative",
    zIndex: 1,
  },
  eyebrow: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 999,
    background: "rgba(255,255,255,.12)",
    fontSize: 13,
    fontWeight: 700,
    letterSpacing: ".08em",
    textTransform: "uppercase",
  },
  h1: { margin: "16px 0 10px", fontSize: "clamp(28px, 5vw, 48px)", lineHeight: 1.05 },
  heroP: { margin: 0, maxWidth: 760, color: "rgba(255,255,255,.86)", fontSize: 17 },
  scoreCard: {
    background: "rgba(255,255,255,.12)",
    border: "1px solid rgba(255,255,255,.18)",
    borderRadius: 22,
    padding: 22,
    textAlign: "center",
    backdropFilter: "blur(8px)",
  },
  scoreNumber: { fontSize: 58, fontWeight: 800, lineHeight: 1 },
  scoreLabel: { marginTop: 8, fontWeight: 700 },
  progress: { height: 10, background: "rgba(255,255,255,.15)", borderRadius: 999, overflow: "hidden", marginTop: 16 },
  progressFill: { height: "100%", background: "linear-gradient(90deg, #9fe6d1, #ffffff)", transition: "width .3s ease" },
  toolbar: { margin: "18px 0 22px", display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "flex-end" },
  btn: {
    border: 0, borderRadius: 12, padding: "11px 16px", font: "inherit", fontWeight: 700,
    cursor: "pointer", transition: "transform .15s ease",
  },
  btnPrimary: { background: c.navy, color: "white", boxShadow: "0 8px 18px rgba(15,39,66,.18)" },
  btnSecondary: { background: "white", color: c.navy, border: `1px solid ${c.line}` },
  btnDanger: { background: c.redSoft, color: c.red },
  btnAi: { background: `linear-gradient(135deg, ${c.green}, ${c.blue})`, color: "white", boxShadow: "0 8px 18px rgba(47,143,107,.25)" },
  btnDisabled: { opacity: 0.6, cursor: "wait" },
  section: {
    background: c.white, borderRadius: 20, boxShadow: "0 10px 30px rgba(15,39,66,.07)",
    padding: 28, marginTop: 22,
  },
  sectionHeader: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 20, marginBottom: 18 },
  h2: { margin: 0, fontSize: 24, color: c.navy },
  subtitle: { color: c.muted, fontSize: 14, marginTop: 4 },
  profileGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 16,
  },
  label: { fontSize: 13, fontWeight: 700, color: c.muted, display: "block", marginBottom: 7 },
  input: {
    width: "100%", border: `1px solid ${c.line}`, borderRadius: 12, padding: "12px 13px",
    font: "inherit", color: c.ink, background: "#fbfdff", outline: "none", boxSizing: "border-box",
  },
  textarea: {
    width: "100%", border: `1px solid ${c.line}`, borderRadius: 12, padding: "12px 13px",
    font: "inherit", color: c.ink, background: "#fbfdff", outline: "none", boxSizing: "border-box",
    minHeight: 110, resize: "vertical",
  },
  assessmentList: { display: "grid", gap: 14 },
  categoryBlock: { display: "grid", gap: 10 },
  categoryHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "10px 14px", borderRadius: 12, marginTop: 6,
    background: "linear-gradient(135deg, #eef4fb, #e9f6f1)", border: "1px solid #d5e5ee",
  },
  categoryName: { fontWeight: 800, color: c.navy, fontSize: 16 },
  categoryScore: {
    fontWeight: 800, color: c.blue, fontSize: 15,
    background: "#fff", borderRadius: 999, padding: "4px 12px", border: `1px solid ${c.line}`,
  },
  item: {
    border: `1px solid ${c.line}`, borderRadius: 18, overflow: "hidden", display: "grid",
    gridTemplateColumns: "54px 1fr 1fr 160px", minHeight: 116, background: "white",
  },
  itemNumber: {
    display: "grid", placeItems: "center", fontSize: 22, fontWeight: 800, color: c.navy,
    background: "#f4f8fb", borderRight: `1px solid ${c.line}`,
  },
  doCol: { padding: 18, background: `linear-gradient(180deg, ${c.greenSoft}, #fff)` },
  dontCol: { padding: 18, background: `linear-gradient(180deg, ${c.orangeSoft}, #fff)`, borderLeft: `1px solid ${c.line}` },
  tag: {
    display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 800,
    padding: "6px 9px", borderRadius: 999, marginBottom: 10,
  },
  doTag: { background: "#d8f2e7", color: c.green },
  dontTag: { background: "#ffe6cb", color: "#b45e14" },
  itemTitle: { fontWeight: 800, marginBottom: 4, color: c.navy },
  itemText: { color: c.muted, fontSize: 14 },
  expectation: {
    marginTop: 10,
    padding: "8px 10px",
    borderRadius: 10,
    background: "#eef7f2",
    border: "1px solid #cfe9dd",
    color: c.ink,
    fontSize: 13,
    lineHeight: 1.4,
  },
  expectationLabel: {
    display: "block",
    fontWeight: 800,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    color: c.green,
    marginBottom: 3,
  },
  calibrationBanner: {
    display: "grid",
    gap: 8,
    padding: "14px 16px",
    borderRadius: 14,
    background: "linear-gradient(135deg, #f1f7fb, #eef9f5)",
    border: "1px solid #d5e5ee",
    marginBottom: 18,
  },
  calibrationRow: { display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" },
  calibrationTag: {
    flexShrink: 0,
    fontWeight: 800,
    fontSize: 12,
    color: "#fff",
    background: c.blue,
    borderRadius: 999,
    padding: "4px 12px",
    whiteSpace: "nowrap",
  },
  calibrationText: { color: c.ink, fontSize: 14, lineHeight: 1.45 },
  rating: {
    display: "flex", flexDirection: "column", justifyContent: "center",
    borderLeft: `1px solid ${c.line}`, background: "#fbfdff", padding: 18,
  },
  ratingButtons: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 8 },
  rateBtn: {
    border: `1px solid ${c.line}`, background: "white", color: c.muted, padding: "10px 0",
    borderRadius: 10, cursor: "pointer", fontWeight: 700,
  },
  rateBtnActive: { color: "white", background: c.navy, borderColor: c.navy, boxShadow: "0 7px 15px rgba(15,39,66,.18)" },
  scoreGuide: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginTop: 16 },
  band: { borderRadius: 16, padding: 16, border: `1px solid ${c.line}`, background: "#fbfdff" },
  bandActive: {
    border: `2px solid ${c.blue}`,
    background: "#eef5fc",
    boxShadow: `0 0 0 3px rgba(36,91,143,0.12)`,
  },
  bandBadge: {
    marginLeft: 8,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: "#fff",
    background: c.blue,
    borderRadius: 999,
    padding: "2px 8px",
    verticalAlign: "middle",
  },
  bandStrong: { display: "block", color: c.navy, marginBottom: 4 },
  bandSmall: { color: c.muted },
  summaryCard: {
    marginTop: 18, padding: 20, borderRadius: 18,
    background: "linear-gradient(135deg, #f1f7fb, #eef9f5)", border: "1px solid #d5e5ee",
    display: "grid", gridTemplateColumns: "1fr auto", gap: 20, alignItems: "center",
  },
  summaryLevel: { fontSize: 22, fontWeight: 800, color: c.navy },
  summaryMessage: { color: c.muted, marginTop: 5 },
  discussionGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  evalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 7,
  },
  subHeading: { fontWeight: 800, color: c.navy, fontSize: 16, marginBottom: 6 },
  objectivesCard: {
    background: "#f6faff",
    border: `1px solid ${c.line}`,
    borderRadius: 14,
    padding: "14px 16px",
    marginBottom: 12,
    display: "grid",
    gap: 12,
  },
  objectiveGroup: { display: "grid", gap: 4 },
  objectiveCategory: {
    fontWeight: 800,
    color: c.blue,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  objectiveList: { margin: 0, paddingLeft: 20, display: "grid", gap: 3 },
  objectiveItem: { color: c.ink, fontSize: 14, lineHeight: 1.45 },
  signature: { textAlign: "right", color: c.muted, fontSize: 13, marginTop: 20 },
  errorBanner: {
    background: c.redSoft, color: c.red, border: `1px solid #f3cfcf`,
    borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14, fontWeight: 600,
  },
  btnSave: { background: c.green, color: "white", boxShadow: "0 8px 18px rgba(47,143,107,.22)" },
  saveBanner: {
    background: "#eef9f5", color: c.green, border: "1px solid #cfeadd",
    borderRadius: 12, padding: "10px 14px", marginBottom: 12, fontSize: 14, fontWeight: 700,
  },
  readonlyBanner: {
    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16,
    background: "#fff8e8", color: "#8a6d1f", border: "1px solid #f0dfad",
    borderRadius: 14, padding: "12px 16px", marginBottom: 16, fontSize: 14,
  },
  overlay: {
    position: "fixed", inset: 0, background: "rgba(15,39,66,0.45)",
    zIndex: 10000, display: "flex", justifyContent: "flex-end",
  },
  drawer: {
    width: "min(420px, 100%)", height: "100%", background: "#fff",
    boxShadow: "-12px 0 40px rgba(15,39,66,0.25)", display: "flex", flexDirection: "column",
  },
  drawerHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12,
    padding: "20px 22px", borderBottom: `1px solid ${c.line}`,
  },
  drawerTitle: { margin: 0, fontSize: 20, color: c.navy },
  closeBtn: {
    border: 0, background: "#f4f8fb", borderRadius: 10, width: 34, height: 34,
    cursor: "pointer", fontSize: 16, color: c.muted,
  },
  drawerBody: { padding: 16, overflowY: "auto", display: "grid", gap: 10 },
  emptyState: { color: c.muted, textAlign: "center", padding: "30px 10px", fontSize: 14 },
  employeeRow: {
    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
    border: `1px solid ${c.line}`, background: "#fbfdff", borderRadius: 14,
    padding: "12px 14px", cursor: "pointer", textAlign: "left",
  },
  employeeName: { fontWeight: 800, color: c.navy },
  employeeMeta: { color: c.muted, fontSize: 12, marginTop: 2 },
  employeeScore: { textAlign: "right", color: c.navy },
  versionRow: {
    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
    border: `1px solid ${c.line}`, background: "#fff", borderRadius: 14, padding: "12px 14px",
  },
  backBtn: {
    border: 0, background: "transparent", color: c.blue, cursor: "pointer",
    fontWeight: 700, textAlign: "left", padding: "4px 0", fontSize: 14,
  },
};
