const OpenAI = require("openai");

require("dotenv").config();

// --------------------------------------------------
// GitHub Models Client
// --------------------------------------------------

const client = new OpenAI({
  apiKey: process.env.GITHUB_TOKEN,

  baseURL:
    "https://models.inference.ai.azure.com",
});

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

Blocked Tickets:
${sprintData.blockers}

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
BLOCKERS
-------------------------

${
  sprintData.blockers?.length
    ? sprintData.blockers
        .map(
          (b) =>
            `- ${b.text}`,
        )
        .join("\n")
    : "No blockers reported"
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
`,
  )
  .join("\n")}
`;

  // -----------------------------------
  // AI Messages
  // -----------------------------------

  const messages = [
    {
      role: "system",

      content: `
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
- Be conversational like GitHub Copilot Chat.
- Keep responses insightful and actionable.
- Prefer operational intelligence over theory.
- Use bullets wherever useful.
`,
    },

    {
      role: "system",

      content: context,
    },

    ...history.map((h) => ({
      role: h.role,
      content: h.content,
    })),

    {
      role: "user",

      content: prompt,
    },
  ];

  // -----------------------------------
  // AI Call
  // -----------------------------------

  const response =
    await client.chat.completions.create({
      model:
        process.env.GITHUB_MODEL ||
        "gpt-4o-mini",

      messages,

      temperature: 0.5,
    });

  return response.choices[0]
    .message.content;
};