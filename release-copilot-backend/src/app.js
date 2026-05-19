const express = require("express");
const cors = require("cors");

const dashboardRoutes = require("./routes/dashboard.routes");
const aiRoutes = require("./routes/ai.routes");
const calendarRoutes = require("./routes/calendar.routes");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/dashboard", dashboardRoutes);
app.use("/api", aiRoutes);
app.use("/api/calendar", calendarRoutes);

module.exports = app;
