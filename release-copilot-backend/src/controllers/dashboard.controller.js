const jiraService = require("../services/jira.service");
const processingService = require("../services/processing.service");
const rulesService = require("../services/rules.service");

exports.getDashboard = async (req, res) => {
  const team = req.query.team || req.body.team;
  try {
    const rawData = await jiraService.getTickets(team);

    const processed = processingService.normalizeTickets(rawData);

    const insights = rulesService.generateInsights(processed);

    res.json({
      insights,
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Something went wrong",
    });
  }
};
