const express = require("express");
const router = express.Router();

const {
  getAIUsage,
  getAIUsageHistory,
  getFields,
} = require("../controllers/aiUsage.controller");

router.get("/fields", getFields);
router.get("/history", getAIUsageHistory);
router.get("/", getAIUsage);

module.exports = router;
