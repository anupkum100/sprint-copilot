const JIRA_BASE_URL = process.env.JIRA_BASE_URL;

const PROJECT_KEY = process.env.JIRA_PROJECT_KEY;

exports.generateInsights = (tickets) => {
  if (!tickets || tickets.length === 0) {
    return {
      status: "No Data",

      score: 0,

      blockers: [],

      team: [],

      totalTickets: 0,

      completedTickets: 0,

      pendingTickets: 0,

      totalStoryPoints: 0,

      completedStoryPoints: 0,

      pendingStoryPoints: 0,

      blockedStoryPoints: 0,

      blockedSPPercentage: 0,

      sprint: "",

      sprintId: null,
    };
  }

  // -----------------------------------
  // Remove duplicate tickets
  // -----------------------------------

  const uniqueTickets = Array.from(
    new Map(tickets.map((t) => [t.id, t])).values(),
  );

  // -----------------------------------
  // Initial State
  // -----------------------------------

  let blockers = [];

  let teamMap = {};

  let completed = 0;

  let totalStoryPoints = 0;

  let completedStoryPoints = 0;

  let blockedStoryPoints = 0;

  let sprint = "";

  let sprintId = null;

  const DONE_STATUSES = ["Done", "Closed", "Resolved"];

  const STUCK_DAYS = 1;

  // -----------------------------------
  // Process Tickets
  // -----------------------------------

  uniqueTickets.forEach((t) => {
    // Sprint Context
    if (!sprint) sprint = t.sprint || "";

    if (!sprintId) sprintId = t.sprintId || null;

    const key = `${t.assignee}||${t.assigneeId || "unknown"}`;

    const storyPoints = Number(t.storyPoints) || 0;

    const isDone = DONE_STATUSES.includes(t.status);

    const isBlocked = t.lastUpdatedDays >= STUCK_DAYS && !isDone;

    const pendingSP = isDone ? 0 : storyPoints;

    // -----------------------------------
    // Initialize Team Member
    // -----------------------------------

    if (!teamMap[key]) {
      teamMap[key] = {
        name: t.assignee,

        accountId: t.assigneeId,

        tasks: 0,

        storyPoints: 0,

        completedStoryPoints: 0,

        pendingStoryPoints: 0,

        blockedStoryPoints: 0,

        inactiveTickets: 0,
      };
    }

    // -----------------------------------
    // Team Aggregation
    // -----------------------------------

    teamMap[key].tasks++;

    teamMap[key].storyPoints += storyPoints;

    teamMap[key].pendingStoryPoints += pendingSP;

    // -----------------------------------
    // Blocker Detection
    // -----------------------------------

    if (isBlocked) {
      blockers.push({
        id: t.id,

        text: `${t.assignee} stuck for ${t.lastUpdatedDays} days`,

        link: `${JIRA_BASE_URL}/browse/${t.id}`,

        status: t.status,

        storyPoints,
      });

      blockedStoryPoints += storyPoints;

      teamMap[key].blockedStoryPoints += storyPoints;
    }

    // -----------------------------------
    // Inactive Ticket Detection
    // -----------------------------------

    if (t.lastUpdatedDays >= 4 && !isDone) {
      teamMap[key].inactiveTickets++;
    }

    // -----------------------------------
    // Completion Metrics
    // -----------------------------------

    if (isDone) {
      completed++;

      completedStoryPoints += storyPoints;

      teamMap[key].completedStoryPoints += storyPoints;
    }

    // -----------------------------------
    // Sprint Totals
    // -----------------------------------

    totalStoryPoints += storyPoints;
  });

  // -----------------------------------
  // Derived Metrics
  // -----------------------------------

  const total = uniqueTickets.length;

  const pendingTickets = total - completed;

  const pendingStoryPoints = totalStoryPoints - completedStoryPoints;

  const completionRate =
    totalStoryPoints > 0 ? (completedStoryPoints / totalStoryPoints) * 100 : 0;

  const score = Math.round(completionRate);

  const blockedSPPercentage =
    totalStoryPoints > 0
      ? Math.round((blockedStoryPoints / totalStoryPoints) * 100)
      : 0;

  // -----------------------------------
  // Sprint Health
  // -----------------------------------

  let status = "Ready";

  if (score < 80) status = "Risk";

  if (score < 50) status = "Not Ready";

  // -----------------------------------
  // Team Insights
  // -----------------------------------

  const team = Object.values(teamMap).map((member) => {
    const jql = `
          project = ${PROJECT_KEY}
          AND sprint = ${sprintId}
          AND issuetype = Story
          AND assignee = "${member.accountId}"
          ORDER BY priority DESC, updated DESC
        `;

    return {
      name: member.name,

      tasks: member.tasks,

      storyPoints: member.storyPoints,

      completedStoryPoints: member.completedStoryPoints,

      pendingStoryPoints: member.pendingStoryPoints,

      blockedStoryPoints: member.blockedStoryPoints,

      inactiveTickets: member.inactiveTickets,

      link: member.accountId
        ? `${JIRA_BASE_URL}/issues/?jql=${encodeURIComponent(jql)}`
        : `${JIRA_BASE_URL}/issues/?jql=${encodeURIComponent(`
                project = ${PROJECT_KEY}
                AND sprint = ${sprintId}
                AND issuetype = Story
                AND assignee is EMPTY
              `)}`,
    };
  });

  // -----------------------------------
  // Final Response
  // -----------------------------------

  return {
    status,

    score,

    blockers,

    team,

    totalTickets: total,

    completedTickets: completed,

    pendingTickets,

    totalStoryPoints,

    completedStoryPoints,

    pendingStoryPoints,

    blockedStoryPoints,

    blockedSPPercentage,

    sprint,

    sprintId,
  };
};
