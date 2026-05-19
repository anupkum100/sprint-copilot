const jiraService = require("../services/jira.service");

const processingService = require("../services/processing.service");

const rulesService = require("../services/rules.service");

const { askSprintCopilot } = require("../services/ai.service");

// --------------------------------------------------
// Sprint Copilot Chat
// --------------------------------------------------

const copilotChat = async (req, res) => {
  const team = req.query.team || req.body.team;

  try {
    const { prompt, history = [] } = req.body;

    // -----------------------------------
    // Fetch Jira Data
    // -----------------------------------

    const rawData = await jiraService.getTickets(team);

    const processed = processingService.normalizeTickets(rawData);

    const insights = rulesService.generateInsights(processed);

    // -----------------------------------
    // Ask AI
    // -----------------------------------

    const response = await askSprintCopilot({
      prompt,
      history,
      sprintData: insights,
    });

    res.json({
      response,
    });
  } catch (err) {
    console.error("Copilot Chat Error:", err);

    res.status(500).json({
      error: "Failed to generate copilot response",
    });
  }
};

// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  copilotChat,
};
