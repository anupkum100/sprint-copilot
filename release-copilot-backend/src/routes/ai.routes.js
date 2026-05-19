const express = require("express");

const router = express.Router();

const { copilotChat } = require("../controllers/ai.controller");

router.post("/copilot/chat", copilotChat);

module.exports = router;
