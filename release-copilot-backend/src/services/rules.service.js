const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const PROJECT_KEY = process.env.JIRA_PROJECT_KEY;

function getAllowedInactiveDays(storyPoints) {
  if (storyPoints <= 1) return 1;
  if (storyPoints <= 3) return 2;
  if (storyPoints <= 5) return 3;
  if (storyPoints <= 8) return 4;
  return 5;
}

// Count working days (Mon–Fri) inclusive between two dates.
function countWorkingDays(start, end) {
  if (!start || !end) return 0;

  const cur = new Date(start);
  const last = new Date(end);

  if (isNaN(cur.getTime()) || isNaN(last.getTime()) || last < cur) return 0;

  cur.setHours(0, 0, 0, 0);
  last.setHours(0, 0, 0, 0);

  let count = 0;
  while (cur <= last) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }

  return count;
}

exports.generateInsights = (tickets) => {
  let sprintStartDate = null;
  let sprintEndDate = null;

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
      deliveryProgress: 0,
      sprintTimeProgress: 0,
      executionGap: 0,
      totalSprintDays: 0,
      elapsedSprintDays: 0,
      remainingSprintDays: 0,
      requiredDailyBurn: 0,
      sprint: "",
      sprintId: null,
    };
  }

  // Remove duplicate tickets
  const uniqueTickets = Array.from(
    new Map(tickets.map((t) => [t.id, t])).values(),
  );

  // Initial State
  let blockers = [];
  let teamMap = {};
  let completed = 0;
  let totalStoryPoints = 0;
  let completedStoryPoints = 0;
  let blockedStoryPoints = 0;
  let sprint = "";
  let sprintId = null;
  const DONE_STATUSES = ["Done", "Closed", "Resolved"];
  // Real Jira workflow statuses include e.g. "In Testing (Dev / Model /
  // Integration)". "Ready for ..." / "New" / "To Do" are queued, not active.
  const isActiveStatus = (status) =>
    /^(in progress|in testing|in review|code review|pr review|qa)\b/i.test(
      (status || "").trim(),
    );

  // Process Tickets
  uniqueTickets.forEach((t) => {
    // Sprint Context
    if (!sprint) sprint = t.sprint || "";
    if (!sprintId) sprintId = t.sprintId || null;
    if (!sprintStartDate) {
      sprintStartDate = t.sprintStartDate;
      sprintEndDate = t.sprintEndDate;
    }

    const key = `${t.assignee}||${t.assigneeId || "unknown"}`;
    const storyPoints = Number(t.storyPoints) || 0;
    const isDone = DONE_STATUSES.includes(t.status);
    const allowedDays = getAllowedInactiveDays(storyPoints);

    const hasWorkStarted = isActiveStatus(t.status);

    const isStuck =
      hasWorkStarted &&
      !DONE_STATUSES.includes(t.status) &&
      t.lastUpdatedDays > allowedDays;
    const pendingSP = isDone ? 0 : storyPoints;

    const storyPointInProgress = hasWorkStarted && !isDone ? storyPoints : 0;

    // Initialize Team Member
    if (!teamMap[key]) {
      teamMap[key] = {
        name: t.assignee,
        accountId: t.assigneeId,
        tasks: 0,
        storyPoints: 0,
        completedStoryPoints: 0,
        pendingStoryPoints: 0,
        inProgressStoryPoints: 0,
        blockedStoryPoints: 0,
        inactiveTickets: 0,
      };
    }

    // Team Aggregation
    // Only Stories count as team "tasks" (matches the Jira link on the card);
    // bugs/tasks/sub-tasks carry no story points.
    if (!t.issueType || t.issueType === "Story") teamMap[key].tasks++;
    teamMap[key].inProgressStoryPoints += storyPointInProgress;
    teamMap[key].storyPoints += storyPoints;
    teamMap[key].pendingStoryPoints += pendingSP - storyPointInProgress;

    // Blocker Detection
    if (isStuck) {
      blockers.push({
        id: t.id,
        text: `${t.assignee} stuck for ${t.lastUpdatedDays} days`,
        link: `${JIRA_BASE_URL}/browse/${t.id}`,
        status: t.status,
        storyPoints,
        allowedDays,
      });
      blockedStoryPoints += storyPoints;
      teamMap[key].blockedStoryPoints += storyPoints;
    }

    // Inactive Ticket Detection
    if (t.lastUpdatedDays >= 4 && !isDone) {
      teamMap[key].inactiveTickets++;
    }

    // Completion Metrics
    if (isDone) {
      completed++;
      completedStoryPoints += storyPoints;
      teamMap[key].completedStoryPoints += storyPoints;
    }

    // Sprint Totals
    totalStoryPoints += storyPoints;
  });

  // Derived Metrics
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

  // Sprint Health
  let status = "Ready";
  if (score < 80) status = "Risk";
  if (score < 50) status = "Not Ready";

  // Sprint Timeline Metrics (working days, Mon–Fri)
  const today = new Date();
  const totalSprintDays = countWorkingDays(sprintStartDate, sprintEndDate);

  let elapsedSprintDays = 0;
  if (sprintStartDate && sprintEndDate) {
    const start = new Date(sprintStartDate);
    const end = new Date(sprintEndDate);
    // Clamp "today" inside the sprint window before counting elapsed days
    const clampedToday = today < start ? start : today > end ? end : today;
    elapsedSprintDays = countWorkingDays(start, clampedToday);
  }

  const remainingSprintDays = Math.max(0, totalSprintDays - elapsedSprintDays);

  // Delivery vs. time pacing
  const deliveryProgress = Math.round(completionRate);
  const sprintTimeProgress =
    totalSprintDays > 0
      ? Math.round((elapsedSprintDays / totalSprintDays) * 100)
      : 0;

  // Execution gap in percentage points (>0 = behind schedule)
  const executionGap = sprintTimeProgress - deliveryProgress;

  // Story points that must be cleared per remaining working day
  const requiredDailyBurn =
    remainingSprintDays > 0
      ? Math.round((pendingStoryPoints / remainingSprintDays) * 10) / 10
      : pendingStoryPoints;

  // Team Insights
  const team = Object.values(teamMap)
    .filter((m) => m.tasks > 0)
    .map((member) => {
    const jql = `project = ${PROJECT_KEY} AND sprint = ${sprintId} AND issuetype = Story AND assignee = "${member.accountId}" ORDER BY priority DESC, updated DESC`;
    return {
      name: member.name,
      tasks: member.tasks,
      storyPoints: member.storyPoints,
      completedStoryPoints: member.completedStoryPoints,
      pendingStoryPoints: member.pendingStoryPoints,
      inProgressStoryPoints: member.inProgressStoryPoints,
      blockedStoryPoints: member.blockedStoryPoints,
      inactiveTickets: member.inactiveTickets,
      link: member.accountId
        ? `${JIRA_BASE_URL}/issues/?jql=${encodeURIComponent(jql)}`
        : `${JIRA_BASE_URL}/issues/?jql=${encodeURIComponent(`project = ${PROJECT_KEY} AND sprint = ${sprintId} AND issuetype = Story AND assignee is EMPTY`)}`,
    };
  });

  // Final Response
  // Story-level view (title + AC + status) so the copilot can answer
  // consolidated feature-status questions.
  const stories = uniqueTickets
    .filter((t) => !t.issueType || t.issueType === "Story")
    .map((t) => ({
      id: t.id,
      title: t.summary,
      acceptanceCriteria: t.acceptanceCriteria,
      description: t.description,
      epicKey: t.epicKey,
      epicName: t.epicName,
      status: t.status,
      assignee: t.assignee,
      storyPoints: t.storyPoints,
      isDone: t.isDone,
      isBlocked: t.isBlocked,
    }));

  return {
    status,
    score,
    blockers,
    team,
    stories,

    totalTickets: total,
    completedTickets: completed,
    pendingTickets,

    totalStoryPoints,
    completedStoryPoints,
    pendingStoryPoints,

    blockedStoryPoints,
    blockedSPPercentage,

    deliveryProgress,
    sprintTimeProgress,
    executionGap,

    totalSprintDays,
    elapsedSprintDays,
    remainingSprintDays,
    requiredDailyBurn,

    sprint,
    sprintId,

    sprintStartDate,
    sprintEndDate,
  };
};
