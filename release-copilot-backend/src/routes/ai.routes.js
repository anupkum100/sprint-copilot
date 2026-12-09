const express = require("express");

const router = express.Router();

const {
  copilotChat,
  professionalismNotes,
  managerEvaluation,
  saveAssessment,
  listEmployees,
  listVersions,
  getAssessment,
} = require("../controllers/ai.controller");

router.post("/copilot/chat", copilotChat);
router.post("/professionalism/notes", professionalismNotes);
router.post("/professionalism/manager-evaluation", managerEvaluation);

// Persistence (versioned local JSON store)
router.post("/professionalism/assessments", saveAssessment);
router.get("/professionalism/employees", listEmployees);
router.get("/professionalism/assessments", listVersions);
router.get("/professionalism/assessments/:id", getAssessment);

module.exports = router;
