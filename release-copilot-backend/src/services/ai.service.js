const Anthropic = require("@anthropic-ai/sdk");

require("dotenv").config();

// --------------------------------------------------
// AI Client (Anthropic Claude)
// --------------------------------------------------
// Two providers, selected with AI_PROVIDER in .env:
//
//   claude-code (default when no ANTHROPIC_API_KEY is set)
//     Uses the Claude Agent SDK, which runs through the Claude Code login
//     on this machine (usage counts against your Claude seat limit).
//     Requires `claude` to be installed and logged in, and
//     ANTHROPIC_API_KEY to be unset/empty. Local/POC use only.
//     Optional: CLAUDE_CODE_MODEL (e.g. "sonnet", "opus", "haiku").
//
//   api (default when ANTHROPIC_API_KEY is set)
//     Calls the Anthropic API directly. Needs API credits.
//     Optional: ANTHROPIC_MODEL (default claude-opus-5-5).
// --------------------------------------------------

const os = require("os");

const PROVIDER = (
  process.env.AI_PROVIDER ||
  (process.env.ANTHROPIC_API_KEY ? "api" : "claude-code")
).toLowerCase();

console.log(`[ai.service] AI provider: ${PROVIDER}`);

const DEFAULT_MODEL =
  process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

let apiClient = null;
function getApiClient() {
  if (!apiClient) {
    const Anthropic = require("@anthropic-ai/sdk");
    apiClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return apiClient;
}

async function callClaudeApi({ system, messages, effort, maxTokens }) {
  const response = await getApiClient().beta.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: maxTokens,
    system,
    messages,
    output_config: { effort },
    // If Claude's safety classifiers decline, retry server-side on a fallback.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  if (response.stop_reason === "refusal") {
    throw new Error(
      `Claude declined the request${
        response.stop_details?.category
          ? ` (${response.stop_details.category})`
          : ""
      }.`,
    );
  }

  return response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

async function callClaudeCode({ system, messages }) {
  // The Agent SDK is ESM-only; load it lazily from this CommonJS module.
  const { query } = await import("@anthropic-ai/claude-agent-sdk");

  // The SDK takes a single prompt, so fold the conversation into it.
  const prompt =
    messages.length === 1
      ? messages[0].content
      : messages
          .map(
            (m) =>
              `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`,
          )
          .join("\n\n") + "\n\nAssistant:";

  let resultMsg = null;

  for await (const msg of query({
    prompt,
    options: {
      systemPrompt: system,
      tools: [], // plain text generation — no file/shell access
      maxTurns: 1,
      settingSources: [], // ignore project CLAUDE.md / settings
      persistSession: false, // don't write transcripts to ~/.claude
      cwd: os.tmpdir(),
      ...(process.env.CLAUDE_CODE_MODEL
        ? { model: process.env.CLAUDE_CODE_MODEL }
        : {}),
    },
  })) {
    if (msg.type === "result") resultMsg = msg;
  }

  if (!resultMsg) {
    throw new Error("Claude Code returned no result.");
  }
  if (resultMsg.is_error || resultMsg.subtype !== "success") {
    throw new Error(
      `Claude Code error: ${resultMsg.result || resultMsg.subtype}`,
    );
  }
  return (resultMsg.result || "").trim();
}

/**
 * Calls Claude and returns the response text.
 *
 * `system` is a string (or array of strings) of system instructions and
 * `messages` is a list of { role: "user" | "assistant", content }.
 */
async function callClaude({
  system,
  messages,
  effort = "medium",
  maxTokens = 16000,
}) {
  const sys = Array.isArray(system) ? system.join("\n\n") : system;

  return PROVIDER === "api"
    ? callClaudeApi({ system: sys, messages, effort, maxTokens })
    : callClaudeCode({ system: sys, messages });
}

// --------------------------------------------------
// Conversational Sprint Copilot
// --------------------------------------------------

exports.askSprintCopilot = async ({
  prompt,
  history = [],
  sprintData,
}) => {

  // -----------------------------------
  // Derived Insights
  // -----------------------------------

  const totalSP =
    sprintData.totalStoryPoints || 0;

  const completedSP =
    sprintData.completedStoryPoints || 0;

  const pendingSP =
    sprintData.pendingStoryPoints || 0;

  const completionPercentage =
    totalSP > 0
      ? Math.round(
          (completedSP / totalSP) * 100,
        )
      : 0;

  const overloadedEngineers =
    sprintData.team
      ?.filter(
        (m) =>
          m.pendingStoryPoints >= 8,
      )
      .map(
        (m) =>
          `${m.name} (${m.pendingStoryPoints} pending SP)`,
      ) || [];

  const stagnantEngineers =
    sprintData.team
      ?.filter(
        (m) =>
          (m.inactiveTickets || 0) >= 2,
      )
      .map(
        (m) =>
          `${m.name} (${m.inactiveTickets} inactive tickets)`,
      ) || [];

  // -----------------------------------
  // Sprint Context
  // -----------------------------------

  const context = `
SPRINT OVERVIEW
-------------------------
Sprint:
${sprintData.sprint}

Status:
${sprintData.status}

Completion:
${completionPercentage}%

Story Points:
- Total SP: ${totalSP}
- Completed SP: ${completedSP}
- Pending SP: ${pendingSP}

Tickets:
- Total: ${sprintData.totalTickets}
- Completed: ${sprintData.completedTickets}
- Pending: ${sprintData.pendingTickets}

Blocked SP:
${sprintData.blockedStoryPoints || 0}

Blocked SP Percentage:
${sprintData.blockedSPPercentage || 0}%

Blocked Tickets Count:
${sprintData.blockers?.length || 0}

-------------------------
RISK SIGNALS
-------------------------

Overloaded Engineers:
${
  overloadedEngineers.length
    ? overloadedEngineers.join(", ")
    : "None"
}

Execution Stagnation:
${
  stagnantEngineers.length
    ? stagnantEngineers.join(", ")
    : "None"
}

-------------------------
BLOCKERS (DETAILED)
-------------------------

${
  sprintData.blockers?.length
    ? sprintData.blockers
        .map(
          (b) =>
            `- Ticket ID: ${b.id || "Unknown"} | Status: ${b.status || "Unknown"} | Story Points: ${b.storyPoints || 0} | ${b.text || "No details"} | Link: ${b.link || "N/A"}`,
        )
        .join("\n")
    : "No blockers reported"
}

-------------------------
STORIES (TITLE, AC, STATUS)
-------------------------

${
  sprintData.stories?.length
    ? sprintData.stories
        .map(
          (s) =>
            `- ${s.id} | ${s.title} | Epic/Parent: ${s.epicKey ? `${s.epicKey} ${s.epicName || ""}` : "None"} | Status: ${s.status} | Assignee: ${s.assignee} | SP: ${s.storyPoints}${s.isBlocked ? " | STALLED" : ""}\n  ${s.acceptanceCriteria ? "AC" : "AC: not found; description"}: ${(s.acceptanceCriteria || s.description || "Not provided").slice(0, 600).replace(/\n/g, "\n      ")}`,
        )
        .join("\n")
    : "No stories"
}

-------------------------
TEAM DISTRIBUTION
-------------------------

${sprintData.team
  .map(
    (m) => `
- ${m.name}
  - Tasks: ${m.tasks}
  - Total SP: ${m.storyPoints}
  - Completed SP: ${m.completedStoryPoints}
  - Pending SP: ${m.pendingStoryPoints}
  - Inactive Tickets: ${m.inactiveTickets || 0}
  - Blocked SP: ${m.blockedStoryPoints || 0}
  - Blocked Tickets: ${m.blockers || 0}
  - Blocked Ticket Details: ${m.blockers?.length ? m.blockers.map(t => t.ticketId || t.key || t).join(", ") : "None"}
  - Sprint Start Date: ${sprintData.sprintStartDate || "N/A"}
  - Sprint End Date: ${sprintData.sprintEndDate || "N/A"}
`,
  )
  .join("\n")}
`;

  // -----------------------------------
  // AI Messages
  // -----------------------------------

  const system = [
    `
You are Sprint Copilot.

You assist engineering managers with:
- sprint execution analysis
- delivery confidence prediction
- workload balancing
- blocker analysis
- sprint recovery planning
- standup summaries
- delivery escalation guidance
- ownership concentration analysis
- operational execution monitoring

Rules:
- Use sprint data heavily.
- Mention engineers when relevant.
- Explain WHY something is risky.
- Prioritize story points over ticket count.
- Avoid generic agile advice.
- Prefer operational intelligence over theory.

BREVITY (most important):
- Be crisp and to the point. Lead with the direct answer in 1-2 lines.
- Default to at most ~6 short bullets or one compact table. No preamble, no restating the question, no closing summary or offers of more help.
- Cite only the key numbers and ticket IDs that support the answer; skip background and generic explanation.
- Give a "why" in a few words, not paragraphs.
- Only go into detail (full breakdowns, per-person or per-ticket lists, long explanations) when the user explicitly asks for details, a deep dive, or "explain".
- For feature-status questions, group by Epic/Parent (infer from title/AC when none) and give one line per feature: status (done / in progress / not started / at risk) plus story IDs; mention missing AC only briefly.
- When a table fits the answer, use a markdown table.
`,
    context,
  ];

  const messages = [
    ...history
      .filter((h) => h.role === "user" || h.role === "assistant")
      .map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: prompt },
  ];

  return callClaude({ system, messages, effort: "medium" });
};

// --------------------------------------------------
// Professionalism 1:1 — AI Discussion Notes Generator
// --------------------------------------------------

exports.generateProfessionalismNotes = async ({
  employeeName = "",
  roleTeam = "",
  experienceLevel = "",
  techStack = "",
  total = 0,
  maxScore = 22,
  level = "",
  items = [],
  selfAssessment = {},
  managerAiGrowthEval = "",
} = {}) => {
  // Build a readable breakdown of each behaviour and its self-score.
  const scoreLabel = (s) =>
    s === 2
      ? "Exceeds expectation"
      : s === 1
      ? "Meets expectation"
      : s === 0
      ? "Below expectation"
      : "Not scored";

  const strong = items.filter((i) => i.score === 2);
  const weak = items.filter((i) => i.score === 0);
  const mixed = items.filter((i) => i.score === 1);

  // Group the subcompetency breakdown by parent category and compute a
  // per-category ranking so the AI can reason at both levels.
  const categoryMap = new Map();
  for (const i of items) {
    const cat = i.category || "General";
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, { subs: [], total: 0, max: 0 });
    }
    const entry = categoryMap.get(cat);
    entry.subs.push(i);
    entry.total += i.score ?? 0;
    entry.max += 2;
  }

  const breakdown = Array.from(categoryMap.entries())
    .map(([cat, entry]) => {
      const pct = entry.max ? Math.round((entry.total / entry.max) * 100) : 0;
      const subLines = entry.subs
        .map(
          (i) =>
            `   - ${i.title}: ${scoreLabel(i.score)} (${i.score ?? "-"}/2)`,
        )
        .join("\n");
      return `# ${cat} — ${entry.total}/${entry.max} (${pct}%)\n${subLines}`;
    })
    .join("\n\n");

  const context = `
TECHNICAL COMPETENCY ASSESSMENT
-------------------------
Engineer: ${employeeName || "N/A"}
Role / Team: ${roleTeam || "N/A"}
Seniority Level: ${experienceLevel || "N/A"}
Tech Stack: ${techStack || "N/A"}
Overall Score: ${total}/${maxScore}
Overall Level: ${level || "N/A"}

COMPETENCY BREAKDOWN (grouped by category, with per-category ranking)
-------------------------
${breakdown || "No competencies scored yet."}

STRENGTHS (Exceeds expectation):
${strong.length ? strong.map((i) => `${i.title}${i.category ? ` [${i.category}]` : ""}`).join(", ") : "None"}

MEETS EXPECTATION:
${mixed.length ? mixed.map((i) => `${i.title}${i.category ? ` [${i.category}]` : ""}`).join(", ") : "None"}

IMPROVEMENT AREAS (Below expectation):
${weak.length ? weak.map((i) => `${i.title}${i.category ? ` [${i.category}]` : ""}`).join(", ") : "None"}

EMPLOYEE SELF-ASSESSMENT (H1 2026 review, in the employee's own words)
-------------------------
1. Overall Objectives Evaluation (achievements, challenges, impact — ownership, speed, AI usage, collaboration, innovation — and H2 2026 plans):
${selfAssessment.objectivesEvaluation || "Not provided"}

2a. AI Growth Focus — main achievements & how they will advance it in H2 2026:
${selfAssessment.aiGrowthFocus || "Not provided"}

2b. Additional Growth Focus — how they put it into practice & how they will advance it in H2 2026:
${selfAssessment.additionalGrowthFocus || "Not provided"}

MANAGER'S EVALUATION OF AI GROWTH FOCUS (manager input, with examples and expected outcomes):
${managerAiGrowthEval || "Not provided"}
`;

  const raw = await callClaude({
    system: [
      `
You are a seasoned engineering manager preparing structured notes for a 1:1
technical growth conversation with a software engineer.

CRITICAL — Calibrate every point to BOTH:
1. Seniority level ("${experienceLevel || "unspecified"}"). Expectations differ sharply by level:
   - Junior: syntax, basic data structures, following patterns, dependability, eagerness to learn.
   - Mid-Level: independent delivery of well-defined features, solid tooling use, growing design sense.
   - Senior: system design that scales to many users, prevents technical debt, mentors others, handles ambiguity.
   - Staff/Principal: cross-team/company technical strategy (3-5 yr), influence without authority, org-wide standards.
2. Tech stack ("${techStack || "unspecified"}"). Emphasise stack-relevant skills:
   - Frontend: state management, async UI rendering, re-render/performance, accessibility (a11y), micro-frontends, CDNs, bundlers (Webpack/Vite), UX/PM collaboration.
   - Backend: concurrency, memory management, efficient DB querying, API contract design, distributed systems, microservices, sharding, message queues (Kafka/RabbitMQ), failover.
   - DevOps/Infrastructure: IaC (Terraform), containers/Kubernetes, config management, CI/CD, monitoring (Prometheus/Grafana), security alignment.
   - Data/ML and Mobile: apply the analogous stack-specific depth.

Rules:
- Base every point strictly on the scored competencies provided.
- Also incorporate the EMPLOYEE SELF-ASSESSMENT: reflect their Overall Objectives Evaluation, their AI Growth Focus achievements and H2 2026 plans, and their Additional Growth Focus practice and plans.
- Incorporate the MANAGER'S EVALUATION OF AI GROWTH FOCUS: reinforce it with specific examples and state expected outcomes for the rest of the year.
- Where the manager scores and the employee's self-assessment differ, note the gap constructively.
- Reference specific subcompetencies AND their parent category (e.g. "Scalability & System Design under Architecture").
- Call out the strongest and weakest categories using their per-category rankings.
- Explicitly frame feedback as "for a ${experienceLevel || "engineer"} on ${techStack || "this stack"}".
- Be specific, constructive and encouraging — never harsh.
- Reference concrete stack-specific skills.
- Keep each field concise and practical.

Return ONLY valid JSON (no code fences) with exactly these keys:
{
  "strengths": "string",
  "improvements": "string",
  "actions": "string",
  "support": "string"
}

FORMAT — every field MUST be written as a POINTWISE bullet list:
- Put each point on its own line, starting with "- " (hyphen + space).
- Keep each bullet to a single concise, actionable sentence.
- Do NOT write paragraphs; use bullets only.
- "strengths": 2-4 bullets on what is strong, relative to the level and stack.
- "improvements": 2-4 bullets on competencies below the expected level, with stack-specific detail.
- "actions": 2-4 bullets — practical actions for the next month, tailored to level and stack.
- "support": 1-3 bullets on guidance, training, mentorship or resources the manager can provide.

Example of a valid value:
"- Point one about the engineer.\n- Point two with a concrete detail."
`,
      context,
    ],
    messages: [
      {
        role: "user",
        content:
          "Generate the 1:1 technical discussion notes as JSON based on this assessment and the employee's self-assessment, calibrated to the engineer's seniority and tech stack. Every field must be a pointwise bullet list.",
      },
    ],
    effort: "medium",
  });

  // Be resilient: strip code fences and extract the JSON object.
  const cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        /* fall through */
      }
    }
    // Last resort: return the raw text in the strengths field.
    return {
      strengths: cleaned,
      improvements: "",
      actions: "",
      support: "",
    };
  }
};

// --------------------------------------------------
// Professionalism 1:1 — Manager Evaluation of AI Growth Focus
// (single free-text, pointwise, editable by the manager afterwards)
// --------------------------------------------------

exports.generateManagerEvaluation = async ({
  employeeName = "",
  roleTeam = "",
  experienceLevel = "",
  techStack = "",
  total = 0,
  maxScore = 22,
  level = "",
  items = [],
  selfAssessment = {},
  focusArea = "ai",
} = {}) => {
  const isAdditional = focusArea === "additional";
  const focusLabel = isAdditional ? "Additional Growth Focus" : "AI Growth Focus";
  const focusDescription = isAdditional
    ? "how the employee put their Additional Growth Focus into practice and how they plan to advance it in H2 2026"
    : "the employee's main achievements on their AI Growth Focus and how they plan to advance it in H2 2026";
  const employeeFocusInput = isAdditional
    ? selfAssessment.additionalGrowthFocus
    : selfAssessment.aiGrowthFocus;

  const scoreLabel = (s) =>
    s === 2
      ? "Exceeds expectation"
      : s === 1
      ? "Meets expectation"
      : s === 0
      ? "Below expectation"
      : "Not scored";

  const breakdown = items
    .map(
      (i) =>
        `- ${i.title}${i.category ? ` [${i.category}]` : ""}: ${scoreLabel(
          i.score,
        )} (${i.score ?? "-"}/2)`,
    )
    .join("\n");

  const context = `
ENGINEER: ${employeeName || "N/A"}
Team: ${roleTeam || "N/A"} | Seniority: ${experienceLevel || "N/A"} | Stack: ${techStack || "N/A"}
Overall Score: ${total}/${maxScore} (${level || "N/A"})

COMPETENCY BREAKDOWN (background context only — do NOT summarise this)
${breakdown || "No competencies scored yet."}

>>> THE ONLY INPUT YOU MUST EVALUATE <<<
Focus area: ${focusLabel} — ${focusDescription}
Employee's own submission for THIS focus area:
"""
${employeeFocusInput || "Not provided"}
"""
`;

  const text = await callClaude({
    system: [
      `
You are a TECHNICAL MANAGER writing your OWN evaluation of an engineer's
progress with their ${focusLabel}, to be shared in a 1:1.

Write the evaluation calibrated to a ${experienceLevel || "engineer"} on ${techStack || "their stack"}.

STRICT RULES:
- Evaluate ONLY the "${focusLabel}" area described as: ${focusDescription}.
- Base your evaluation DIRECTLY on the employee's own submission for THIS focus area (quoted in the context). Do NOT evaluate any other growth focus.
- If the employee's submission for this focus area is empty ("Not provided"), say that no input was provided and briefly describe what a strong ${focusLabel} response should contain — do not invent achievements.
- Reference the SPECIFIC points the employee wrote as examples.
- State the EXPECTED OUTCOMES for the rest of the year (H2 2026) that follow from their submission.
- Write from the perspective of a technical manager who understands the engineering work.
- Be constructive, balanced and encouraging.

FORMAT — respond as a POINTWISE bullet list only:
- Each point on its own line starting with "- ".
- Each bullet a single concise sentence.
- 4-6 bullets total.
- Return plain text only (no JSON, no code fences, no headings).
`,
      context,
    ],
    messages: [{ role: "user", content: `Write the manager's evaluation of this engineer's ${focusLabel} progress based ONLY on their submission for that focus area, as a pointwise bullet list, with specific examples drawn from what they wrote and expected outcomes for the rest of the year.` }],
    effort: "medium",
  });

  return text.replace(/```/g, "").trim();
};
