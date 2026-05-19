const cron = require("node-cron");
const jiraService = require("./services/jira.service");
const processingService = require("./services/processing.service");
const rulesService = require("./services/rules.service");
const teamsService = require("./services/teams.service");

cron.schedule("*/1 * * * *", async () => {
  const rawData = await jiraService.getTickets();
  const processed = processingService.normalizeTickets(rawData);
  const insights = rulesService.generateInsights(processed);

  if (insights.status !== "Ready") {
    // console.log("🚨 Release Risk Detected:", insights.blockers);
    const message = `🚨 Release Risk\n${insights.blockers.join("\n")}`;
    // await teamsService.sendMessage("Test");
  }
});