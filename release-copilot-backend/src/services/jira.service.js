const axios = require("axios");
require("dotenv").config();

const BASE_URL = process.env.JIRA_BASE_URL;
const EMAIL = process.env.JIRA_EMAIL;
const API_TOKEN = process.env.JIRA_API_TOKEN;
const PROJECT_KEY = process.env.JIRA_PROJECT_KEY;
const BOARD_ID = process.env.JIRA_BOARD_ID;
// const TEAM_IN_CONTEXT = "Team Lightbringer"; // "Team Three-Eyed Ravens" // "Team Winterfell" // "Team Direwolves"// "Team Lightbringer"

// Basic Auth (Jira requirement)
const auth = Buffer.from(`${EMAIL}:${API_TOKEN}`).toString("base64");

const jiraClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Basic ${auth}`,
    Accept: "application/json",
  },
});

async function getActiveSprintId(team) {
  const response = await jiraClient.get(
    `/rest/agile/1.0/board/${BOARD_ID}/sprint`,
    {
      params: {
        state: "active",
      },
    },
  );

  return response.data.values[0]?.id;
}

// 🔹 Fetch tickets using JQL
exports.getTickets = async (team) => {
  try {
    // const res = await jiraClient.get("/rest/api/3/issue/FRAML-27615");
    // console.log("data->", res.data.fields);

    const sprintId = await getActiveSprintId(team);

    const jqlLocal = `
      project = ${PROJECT_KEY}
      AND Sprint = ${sprintId}
      AND issuetype = Story
      ORDER BY priority DESC, updated DESC
    `;
    const response = await jiraClient.get(
      `/rest/agile/1.0/sprint/${sprintId}/issue`,
      {
        params: {
          jql: jqlLocal,
          maxResults: 500,
          fields: [
            "status",
            "assignee",
            "updated",
            "priority",
            "customfield_10100", // Story Points
            "customfield_10015", // Sprint name
            "customfield_12227", // Team Name
            "summary",
            "created",
            "issuetype",
            "labels",
            "resolutiondate",
            "comment",
          ],
        },
      },
    );

    if (team === "All") {
      return transformIssues(response.data.issues, sprintId);
    }
    const filteredIssues = response.data.issues.filter(
      (issue) => issue.fields["customfield_12227"]?.value === team,
    );

    // return transformIssues(response.data.issues, sprintId);
    return transformIssues(filteredIssues, sprintId);
  } catch (err) {
    console.error("Status:", err.response?.status);
    console.error("Data:", err.response?.data);
    console.error("Message:", err.message);

    throw new Error("Failed to fetch Jira tickets");
  }
};

// 🔹 Transform Jira → your internal format
function transformIssues(issues, sprintId) {
  const sprintData = issues[0]?.fields.customfield_10015?.find(
    (sprint) => sprint.id === sprintId,
  );

  const sprintStartDate = sprintData?.startDate || null;

  const sprintEndDate = sprintData?.endDate || null;

  return issues.map((issue) => {
    return {
      id: issue.key,

      summary: issue.fields.summary || "",

      status: issue.fields.status?.name || "",

      assignee: issue.fields.assignee?.displayName || "Unassigned",

      assigneeId: issue.fields.assignee?.accountId || null,

      priority: issue.fields.priority?.name || "",

      issueType: issue.fields.issuetype?.name || "",

      labels: issue.fields.labels || [],

      storyPoints: Number(issue.fields.customfield_10100) || 0,

      sprint: sprintData?.name || "",

      sprintId: sprintId || null,

      sprintStartDate,

      sprintEndDate,

      createdAt: issue.fields.created,

      updatedAt: issue.fields.updated,

      resolvedAt: issue.fields.resolutiondate,

      comments: issue.fields.comment?.comments || [],
    };
  });
}
