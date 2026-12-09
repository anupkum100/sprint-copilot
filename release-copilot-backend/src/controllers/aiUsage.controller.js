const aiUsageService = require("../services/aiUsage.service");
const jiraService = require("../services/jira.service");
const processingService = require("../services/processing.service");

exports.getAIUsage = async (req, res) => {
  const team = req.query.team || req.body?.team || "All";

  try {
    // Pull the same live Jira tickets the dashboard uses, then derive AI-usage
    // metrics from their labels, comments and story points.
    const rawData = await jiraService.getTickets(team);
    const tickets = processingService.normalizeTickets(rawData);

    const usage = aiUsageService.getAIUsage(team, tickets);
    res.json(usage);
  } catch (err) {
    console.error("[aiUsage] Failed to compute AI usage:", err.message);
    res.status(500).json({ error: "Failed to compute AI usage from Jira" });
  }
};

// --------------------------------------------------
// Sprint-wise AI-usage history.
// GET /api/ai-usage/history?team=All&sprints=2
// Returns per-sprint summaries for the last N sprints (default 2).
// --------------------------------------------------
exports.getAIUsageHistory = async (req, res) => {
  const team = req.query.team || req.body?.team || "All";
  const count = Math.max(
    1,
    Math.min(6, parseInt(req.query.sprints, 10) || 2),
  );

  try {
    const sprints = await jiraService.getSprints(count);

    // Fetch + normalize tickets for each sprint in parallel.
    const sprintBundles = await Promise.all(
      sprints.map(async (sprint) => {
        const raw = await jiraService.getTicketsBySprint(sprint.id, team);
        const tickets = processingService.normalizeTickets(raw);
        return { sprint, tickets };
      }),
    );

    const history = aiUsageService.getAIUsageHistory(team, sprintBundles);
    res.json(history);
  } catch (err) {
    console.error("[aiUsage] Failed to compute AI usage history:", err.message);
    res
      .status(500)
      .json({ error: "Failed to compute AI usage history from Jira" });
  }
};

// --------------------------------------------------
// Field discovery — helps you find the custom field IDs to set in .env.
// GET /api/ai-usage/fields            -> only AI/SP-related custom fields
// GET /api/ai-usage/fields?all=true   -> every custom field
// --------------------------------------------------
exports.getFields = async (req, res) => {
  try {
    const fields = await jiraService.getFields();
    const showAll = req.query.all === "true";
    const filtered = showAll
      ? fields
      : fields.filter((f) => /ai|framl|story\s*point|saved/i.test(f.name));
    res.json(filtered);
  } catch (err) {
    console.error("[aiUsage] Failed to list Jira fields:", err.message);
    res.status(500).json({ error: "Failed to list Jira fields" });
  }
};
