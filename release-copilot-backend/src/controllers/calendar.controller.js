// controllers/calendarController.js
const graphService = require('../services/calendar.service');

exports.fetchLiveCalendarView = async (req, res, next) => {
    try {
        const metadataPayload = await graphService.getCalendarMetadata();
        
        res.status(200).json({
            success: true,
            count: metadataPayload.length,
            data: metadataPayload
        });
    } catch (error) {
        console.error("Calendar Controller Processing Failure:", error.response?.data || error.message);
        
        res.status(500).json({
            success: false,
            error: "Internal pipeline error extraction failed from Outlook servers."
        });
    }
};
