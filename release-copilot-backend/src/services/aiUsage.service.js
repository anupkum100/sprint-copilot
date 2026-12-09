// --------------------------------------------------
// AI Usage & Time Saved analytics (Jira-derived)
// --------------------------------------------------
// Every developer is required to fill in these fields on their Jira tickets:
//   - AI Empowered (Yes/No)      -> whether AI was used on the ticket
//   - AI Saved SP                -> story points saved by using AI
//   - Story Points               -> current story points (with AI)
//   - FRAML Original Story Point -> original story points, without AI
//
// All metrics come STRICTLY from those Jira fields — nothing is hard-coded or
// assumed. Story points are tracked in man-hours, so:
//   hoursSaved   = AI Saved SP            (1 SP = 1 man-hour, by definition)
//   usagePct     = AI-empowered tickets / total tickets
//   savedSPRatio = AI Saved SP / FRAML Original SP  (efficiency gain)
// --------------------------------------------------

const TREND_WEEKS = 6;

// Which week bucket (0 = oldest, TREND_WEEKS-1 = current) a date falls into.
function weekBucket(dateStr) {
  if (!dateStr) return -1;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return -1;
  const now = new Date();
  const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return TREND_WEEKS - 1;
  const weeksAgo = Math.floor(diffDays / 7);
  if (weeksAgo >= TREND_WEEKS) return -1; // older than our window
  return TREND_WEEKS - 1 - weeksAgo;
}

/**
 * Build the AI-usage payload for a team from normalized Jira tickets.
 *
 * @param {string} team
 * @param {Array} tickets Normalized tickets (from processing.service). Each is
 *   expected to carry: assignee, aiEmpowered, aiSavedSP, framlOriginalSP,
 *   storyPoints, resolvedAt, updatedAt.
 */
exports.getAIUsage = (team, tickets = []) => {
  const byEngineer = new Map();

  const ensure = (name) => {
    if (!byEngineer.has(name)) {
      byEngineer.set(name, {
        name,
        totalTickets: 0,
        aiTickets: 0,
        aiSavedSP: 0,
        originalSP: 0,
        hoursSaved: 0,
        trend: Array(TREND_WEEKS).fill(0),
      });
    }
    return byEngineer.get(name);
  };

  for (const t of tickets) {
    const name = t.assignee || "Unassigned";
    if (name === "Unassigned") continue; // no engineer to attribute usage to

    const eng = ensure(name);
    eng.totalTickets++;

    // Only tickets the developer marked "AI Empowered = Yes" count as AI usage.
    if (!t.aiEmpowered) continue;

    eng.aiTickets++;

    const savedSP = Number(t.aiSavedSP) || 0;
    const originalSP =
      Number(t.framlOriginalSP) || Number(t.storyPoints) || 0;

    eng.aiSavedSP += savedSP;
    eng.originalSP += originalSP;

    // Story points are man-hours, so saved hours == saved story points.
    eng.hoursSaved += savedSP;

    // Weekly trend keyed on when the work landed (resolved, else last updated).
    const bucket = weekBucket(t.resolvedAt || t.updatedAt);
    if (bucket >= 0) eng.trend[bucket] += Math.round(savedSP * 10) / 10;
  }

  const engineers = Array.from(byEngineer.values()).map((e) => {
    const usagePct = e.totalTickets
      ? Math.round((e.aiTickets / e.totalTickets) * 100)
      : 0;
    // Efficiency: SP saved as a share of the original (pre-AI) estimate.
    const savedSPRatio = e.originalSP
      ? Math.round((e.aiSavedSP / e.originalSP) * 100)
      : 0;
    return {
      name: e.name,
      usagePct,
      aiTickets: e.aiTickets,
      totalTickets: e.totalTickets,
      aiSavedSP: Math.round(e.aiSavedSP * 10) / 10,
      originalSP: Math.round(e.originalSP * 10) / 10,
      savedSPRatio,
      hoursSaved: Math.round(e.hoursSaved * 10) / 10,
      trend: e.trend.map((v) => Math.round(v * 10) / 10),
    };
  });

  const totalHoursSaved =
    Math.round(engineers.reduce((s, e) => s + e.hoursSaved, 0) * 10) / 10;
  const totalSavedSP =
    Math.round(engineers.reduce((s, e) => s + e.aiSavedSP, 0) * 10) / 10;
  const totalOriginalSP =
    Math.round(engineers.reduce((s, e) => s + e.originalSP, 0) * 10) / 10;
  const totalAiTickets = engineers.reduce((s, e) => s + e.aiTickets, 0);
  const totalTickets = engineers.reduce((s, e) => s + e.totalTickets, 0);
  const avgUsagePct = totalTickets
    ? Math.round((totalAiTickets / totalTickets) * 100)
    : 0;
  // Overall efficiency gain = SP saved as a share of original (pre-AI) SP.
  const savedSPRatio = totalOriginalSP
    ? Math.round((totalSavedSP / totalOriginalSP) * 100)
    : 0;

  const weeklyTrend = Array.from({ length: TREND_WEEKS }, (_, w) =>
    Math.round(engineers.reduce((s, e) => s + (e.trend[w] || 0), 0) * 10) / 10,
  );

  // Engineers already sorted by hours saved (desc). Top 3 AI contributors this
  // sprint — the resources delivering the most AI-driven time savings.
  const sortedByHours = [...engineers].sort((a, b) => b.hoursSaved - a.hoursSaved);
  const topResources = sortedByHours
    .filter((e) => e.hoursSaved > 0)
    .slice(0, 3)
    .map((e, i) => ({
      rank: i + 1,
      name: e.name,
      hoursSaved: e.hoursSaved,
      aiSavedSP: e.aiSavedSP,
      usagePct: e.usagePct,
      savedSPRatio: e.savedSPRatio,
      aiTickets: e.aiTickets,
    }));

  return {
    team: team || "All",
    generatedAt: new Date().toISOString(),
    source: "jira",
    summary: {
      totalHoursSaved,
      totalSavedSP,
      totalOriginalSP,
      avgUsagePct,
      savedSPRatio,
      aiTickets: totalAiTickets,
      totalTickets,
      engineerCount: engineers.length,
    },
    topResources,
    weeklyTrend,
    engineers: engineers.sort((a, b) => b.hoursSaved - a.hoursSaved),
    // Definitions used to compute these numbers (no hard-coded assumptions).
    methodology: {
      hoursSaved: "Equal to AI Saved SP — story points are tracked in man-hours (1 SP = 1 man-hour).",
      aiEmpowered: "Jira field 'AI Empowered = Yes' on the ticket.",
      aiSavedSP: "Jira field 'AI Saved SP' summed across AI-empowered tickets.",
      originalSP: "Jira field 'FRAML Original Story Point' (falls back to Story Points).",
      usagePct: "AI-empowered tickets ÷ total assigned tickets.",
      savedSPRatio: "AI Saved SP ÷ FRAML Original SP (efficiency gain).",
    },
  };
};

/**
 * Build a sprint-by-sprint AI-usage history from a set of sprints and their
 * normalized tickets. Each sprint is summarised using the same field-based
 * logic as `getAIUsage`, so the numbers are strictly Jira-derived.
 *
 * @param {string} team
 * @param {Array<{ sprint: object, tickets: Array }>} sprintBundles
 *   Each bundle carries the sprint meta ({ id, name, state, startDate,
 *   endDate, completeDate }) and its normalized tickets. Order: newest first.
 */
exports.getAIUsageHistory = (team, sprintBundles = []) => {
  const sprints = sprintBundles.map(({ sprint, tickets }) => {
    const usage = exports.getAIUsage(team, tickets);
    const s = usage.summary;
    return {
      sprintId: sprint.id,
      sprintName: sprint.name,
      state: sprint.state,
      startDate: sprint.startDate || null,
      endDate: sprint.endDate || null,
      completeDate: sprint.completeDate || null,
      totalHoursSaved: s.totalHoursSaved,
      totalSavedSP: s.totalSavedSP,
      totalOriginalSP: s.totalOriginalSP,
      avgUsagePct: s.avgUsagePct,
      savedSPRatio: s.savedSPRatio,
      aiTickets: s.aiTickets,
      totalTickets: s.totalTickets,
      engineerCount: s.engineerCount,
      topResources: usage.topResources,
    };
  });

  // Present oldest → newest so charts read left-to-right chronologically.
  const chronological = [...sprints].reverse();

  // Combined weekly "hours saved" trend across ALL history sprints, so the
  // chart spans several real weeks instead of just the active sprint's ~2.
  const WEEKS = 8;
  const now = new Date();
  const weekly = Array(WEEKS).fill(0);
  const weekLabels = Array(WEEKS).fill("");
  for (let i = 0; i < WEEKS; i++) {
    // Label each bucket with the Monday-ish date of that week (oldest → newest).
    const d = new Date(now);
    d.setDate(d.getDate() - (WEEKS - 1 - i) * 7);
    weekLabels[i] = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  for (const { tickets } of sprintBundles) {
    for (const t of tickets || []) {
      if (!t.aiEmpowered) continue;
      const savedSP = Number(t.aiSavedSP) || 0;
      if (!savedSP) continue;
      const dateStr = t.resolvedAt || t.updatedAt;
      if (!dateStr) continue;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) continue;
      const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
      const weeksAgo = Math.floor(diffDays / 7);
      if (weeksAgo < 0 || weeksAgo >= WEEKS) continue;
      const bucket = WEEKS - 1 - weeksAgo;
      weekly[bucket] += savedSP;
    }
  }
  const weeklyTrend = weekly.map((v) => Math.round(v * 10) / 10);

  // Sprint-over-sprint deltas (current vs previous), based on newest two.
  let delta = null;
  if (sprints.length >= 2) {
    const [cur, prev] = sprints;
    const pct = (a, b) =>
      b ? Math.round(((a - b) / b) * 1000) / 10 : a > 0 ? 100 : 0;
    delta = {
      hoursSavedPct: pct(cur.totalHoursSaved, prev.totalHoursSaved),
      savedSPPct: pct(cur.totalSavedSP, prev.totalSavedSP),
      usagePctPoints:
        Math.round((cur.avgUsagePct - prev.avgUsagePct) * 10) / 10,
      efficiencyPctPoints:
        Math.round((cur.savedSPRatio - prev.savedSPRatio) * 10) / 10,
    };
  }

  return {
    team: team || "All",
    generatedAt: new Date().toISOString(),
    source: "jira",
    sprintCount: sprints.length,
    sprints: chronological,
    weeklyTrend,
    weekLabels,
    delta,
  };
};
