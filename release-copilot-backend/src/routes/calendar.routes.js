// routes/calendarRoutes.js
const express = require('express');
const router = express.Router();
const calendarController = require('../controllers/calendar.controller');
const graphService = require('../services/calendar.service');

// Your existing metadata endpoint view
router.get('/view', calendarController.fetchLiveCalendarView);

// NEW CALLBACK ROUTE: Processes the browser handshake code to build tokenCache.json
router.get('/callback', async (req, res) => {
    const authCode = req.query.code;
    if (!authCode) {
        return res.status(400).send("Authentication code parameter is missing.");
    }
    try {
        await graphService.handleCallbackAndGenerateCache(authCode);
        res.send("<h1>Authentication Successful!</h1><p>You can close this tab and return to your terminal. Your dashboard token cache file has been generated.</p>");
    } catch (error) {
        res.status(500).send(`Failed to process authorization handshake: ${error.message}`);
    }
});

module.exports = router;
