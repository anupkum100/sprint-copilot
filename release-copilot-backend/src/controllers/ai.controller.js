const jiraService = require("../services/jira.service");

const processingService = require("../services/processing.service");

const rulesService = require("../services/rules.service");

const { askSprintCopilot } = require("../services/ai.service");
const {
  generateProfessionalismNotes,
} = require("../services/ai.service");
const {
  generateManagerEvaluation,
} = require("../services/ai.service");
const assessmentStore = require("../services/assessmentStore.service");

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

    const t0 = Date.now();
    const rawData = await jiraService.getTickets(team);
    console.log(`[copilotChat] Jira fetch: ${Date.now() - t0}ms`);

    const processed = processingService.normalizeTickets(rawData);

    const insights = rulesService.generateInsights(processed);

    // -----------------------------------
    // Ask AI
    // -----------------------------------

    const t1 = Date.now();
    const response = await askSprintCopilot({
      prompt,
      history,
      sprintData: insights,
    });
    console.log(`[copilotChat] AI call: ${Date.now() - t1}ms`);

    res.json({
      response,
    });
  } catch (err) {
    console.error("Copilot Chat Error:", err);

    const status = err?.status || err?.response?.status || 500;
    const detail =
      err?.response?.data?.error?.message ||
      err?.error?.message ||
      err?.message ||
      "Unknown error";

    res.status(500).json({
      error: "Failed to generate copilot response",
      detail,
      upstreamStatus: status,
    });
  }
};

// --------------------------------------------------
// Professionalism 1:1 — AI Discussion Notes
// --------------------------------------------------

const professionalismNotes = async (req, res) => {
  try {
    const notes = await generateProfessionalismNotes(req.body || {});
    res.json(notes);
  } catch (err) {
    console.error("Professionalism Notes Error:", err);
    res.status(500).json({
      error: "Failed to generate discussion notes",
    });
  }
};

const managerEvaluation = async (req, res) => {
  try {
    const evaluation = await generateManagerEvaluation(req.body || {});
    res.json({ evaluation });
  } catch (err) {
    console.error("Manager Evaluation Error:", err);
    res.status(500).json({
      error: "Failed to generate manager evaluation",
    });
  }
};

// --------------------------------------------------
// Professionalism 1:1 — Persistence (versioned)
// --------------------------------------------------

const saveAssessment = (req, res) => {
  try {
    const record = assessmentStore.saveAssessment(req.body || {});
    res.status(201).json(record);
  } catch (err) {
    console.error("Save Assessment Error:", err);
    res.status(500).json({ error: "Failed to save assessment" });
  }
};

const listEmployees = (req, res) => {
  try {
    res.json(assessmentStore.listEmployees());
  } catch (err) {
    console.error("List Employees Error:", err);
    res.status(500).json({ error: "Failed to list employees" });
  }
};

const listVersions = (req, res) => {
  try {
    const employee = req.query.employee || "";
    res.json(assessmentStore.listVersions(employee));
  } catch (err) {
    console.error("List Versions Error:", err);
    res.status(500).json({ error: "Failed to list versions" });
  }
};

const getAssessment = (req, res) => {
  try {
    const record = assessmentStore.getById(req.params.id);
    if (!record) {
      return res.status(404).json({ error: "Assessment not found" });
    }
    res.json(record);
  } catch (err) {
    console.error("Get Assessment Error:", err);
    res.status(500).json({ error: "Failed to fetch assessment" });
  }
};

// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  copilotChat,
  professionalismNotes,
  managerEvaluation,
  saveAssessment,
  listEmployees,
  listVersions,
  getAssessment,
};
