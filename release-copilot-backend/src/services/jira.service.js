const axios = require("axios");
require("dotenv").config();

const BASE_URL = process.env.JIRA_BASE_URL;
const EMAIL = process.env.JIRA_EMAIL;
const API_TOKEN = process.env.JIRA_API_TOKEN;
const PROJECT_KEY = process.env.JIRA_PROJECT_KEY;
const BOARD_ID = process.env.JIRA_BOARD_ID;
// const TEAM_IN_CONTEXT = "Team Lightbringer"; // "Team Three-Eyed Ravens" // "Team Winterfell" // "Team Direwolves"// "Team Lightbringer"

// --------------------------------------------------
// AI-usage custom fields (developer-supplied on each ticket)
// --------------------------------------------------
// These map to the fields every developer is required to fill in:
//   - AI Empowered (Yes/No)      -> did the developer use AI on this ticket?
//   - AI Saved SP                -> story points saved by using AI
//   - Story Points               -> current story points (customfield_10100)
//   - FRAML Original Story Point -> original story points, without AI
//
// The exact custom field IDs differ per Jira instance, so they are configurable
// via .env. Update these to match your instance (use the field-discovery
// helper `exports.getFields()` below if you don't know the IDs).
const FIELD_AI_EMPOWERED =
  process.env.JIRA_FIELD_AI_EMPOWERED || "customfield_12345";
const FIELD_AI_SAVED_SP =
  process.env.JIRA_FIELD_AI_SAVED_SP || "customfield_12346";
const FIELD_STORY_POINTS =
  process.env.JIRA_FIELD_STORY_POINTS || "customfield_10100";
const FIELD_FRAML_ORIGINAL_SP =
  process.env.JIRA_FIELD_FRAML_ORIGINAL_SP || "customfield_12277";

// Acceptance Criteria is a custom field whose ID differs per Jira instance.
// Set JIRA_FIELD_ACCEPTANCE_CRITERIA in .env (find it with exports.getFields()).
// If unset, we fall back to the issue description, which often holds the AC.
const FIELD_ACCEPTANCE_CRITERIA =
  process.env.JIRA_FIELD_ACCEPTANCE_CRITERIA || "";

// Jira Cloud may return rich text as Atlassian Document Format (ADF) JSON.
// Flatten it (or pass a plain string through) to readable text.
function richTextToPlain(node) {
  if (node == null) return "";
  if (typeof node === "string") return node.trim();
  if (Array.isArray(node)) {
    return node.map(richTextToPlain).filter(Boolean).join("\n").trim();
  }
  if (node.type === "text") return node.text || "";
  if (node.type === "hardBreak") return "\n";
  const inner = (node.content || []).map(richTextToPlain).join(
    node.type === "paragraph" || node.type === "listItem" ? "" : "\n",
  );
  if (node.type === "listItem") return `- ${inner}`;
  return inner.trim();
}

// Pull just the "Acceptance Criteria" section out of a description (wiki
// markup "h2. Acceptance Criteria", markdown "## ...", or a bare heading line)
// up to the next heading. Returns "" when no such section exists.
function extractAcceptanceCriteria(text) {
  if (!text) return "";
  const lines = text.split("\n");
  const start = lines.findIndex(
    (l) => /acceptance\s+criteria|\bAC\b\s*:?\s*$/i.test(l) && l.length < 80,
  );
  if (start === -1) return "";
  // In wiki markup "# x" is a numbered list item, so only treat "#" as a
  // heading when the AC heading itself is markdown-style.
  const markdownStyle = /^\s*#{1,6}\s/.test(lines[start]);
  const isHeading = (l) =>
    /^\s*h[1-6]\.\s/.test(l) || (markdownStyle && /^\s*#{1,6}\s/.test(l));
  const out = [];
  const inlineRest = lines[start].replace(/^.*?(acceptance\s+criteria)\W*/i, "").trim();
  if (inlineRest) out.push(inlineRest);
  for (let i = start + 1; i < lines.length; i++) {
    if (isHeading(lines[i]) && out.length) break;
    out.push(lines[i]);
  }
  return out.join("\n").trim();
}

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

// --------------------------------------------------
// Sprint history helpers
// --------------------------------------------------

// Fetch ALL sprints (active + closed) for the board, paging through results.
async function fetchAllSprints() {
  const all = [];
  let startAt = 0;
  const maxResults = 50;
  // Guard against runaway loops on very large boards.
  for (let page = 0; page < 20; page++) {
    const response = await jiraClient.get(
      `/rest/agile/1.0/board/${BOARD_ID}/sprint`,
      {
        params: {
          state: "active,closed",
          startAt,
          maxResults,
        },
      },
    );
    const values = response.data.values || [];
    all.push(...values);
    if (response.data.isLast || values.length < maxResults) break;
    startAt += maxResults;
  }
  return all;
}

// Return the most recent `count` sprints (active + closed), newest first.
exports.getSprints = async (count = 3) => {
  const sprints = await fetchAllSprints();
  const dateOf = (s) =>
    new Date(s.completeDate || s.endDate || s.startDate || 0).getTime();
  sprints.sort((a, b) => dateOf(b) - dateOf(a));
  return sprints.slice(0, count).map((s) => ({
    id: s.id,
    name: s.name,
    state: s.state,
    startDate: s.startDate || null,
    endDate: s.endDate || null,
    completeDate: s.completeDate || null,
  }));
};

// Shared issue-fetch for a specific sprint id, optionally filtered by team.
async function fetchIssuesForSprint(sprintId, team) {
  const response = await jiraClient.get(
    `/rest/agile/1.0/sprint/${sprintId}/issue`,
    {
      params: {
        maxResults: 500,
        fields: [
          "status",
          "assignee",
          "updated",
          "priority",
          "customfield_10100", // Story Points
          "customfield_10015", // Sprint name
          "customfield_12227", // Team Name
          FIELD_AI_EMPOWERED, // AI Empowered (Yes/No)
          FIELD_AI_SAVED_SP, // AI Saved SP
          FIELD_STORY_POINTS, // Story Points (with AI / current)
          FIELD_FRAML_ORIGINAL_SP, // FRAML Original Story Point (without AI)
          "summary",
          "description",
          "parent",
          "epic",
          ...(FIELD_ACCEPTANCE_CRITERIA ? [FIELD_ACCEPTANCE_CRITERIA] : []),
          "created",
          "issuetype",
          "labels",
          "resolutiondate",
          "comment",
        ],
      },
    },
  );

  let issues = response.data.issues || [];
  if (team && team !== "All") {
    issues = issues.filter(
      (issue) => issue.fields["customfield_12227"]?.value === team,
    );
  }
  return transformIssues(issues, sprintId);
}

// Fetch normalized tickets for a specific sprint id (used for history).
exports.getTicketsBySprint = async (sprintId, team) => {
  try {
    return await fetchIssuesForSprint(sprintId, team);
  } catch (err) {
    console.error(
      `[jira] Failed to fetch tickets for sprint ${sprintId}:`,
      err.message,
    );
    throw new Error(`Failed to fetch Jira tickets for sprint ${sprintId}`);
  }
};

// 🔹 Fetch tickets using JQL
exports.getTickets = async (team) => {
  try {
    const sprintId = await getActiveSprintId(team);
    return await fetchIssuesForSprint(sprintId, team);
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

  // Normalise a Jira "Yes/No" custom field. It may arrive as a select-option
  // object ({value:"Yes"}), an ARRAY of options ([{value:"Yes"}]) for a
  // multi-select/checkbox field, a plain string, or a boolean.
  const parseYesNo = (raw) => {
    if (raw == null) return false;
    if (Array.isArray(raw)) return raw.some((item) => parseYesNo(item));
    const val =
      typeof raw === "object" ? raw.value ?? raw.name ?? "" : String(raw);
    return /^(yes|true|y|1)$/i.test(String(val).trim());
  };

  const parseNumber = (raw) => {
    if (raw == null) return 0;
    if (Array.isArray(raw)) raw = raw[0];
    const val = typeof raw === "object" ? raw.value ?? raw.name ?? 0 : raw;
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  };

  return issues.map((issue) => {
    const f = issue.fields;

    return {
      id: issue.key,

      summary: f.summary || "",

      // Acceptance criteria (custom field if configured, else description)
      acceptanceCriteria:
        richTextToPlain(
          FIELD_ACCEPTANCE_CRITERIA && f[FIELD_ACCEPTANCE_CRITERIA],
        ) || extractAcceptanceCriteria(richTextToPlain(f.description)),

      // Short description, used only when no AC section was found
      description: richTextToPlain(f.description).slice(0, 400),

      // Feature grouping: epic if present, else parent issue
      epicKey: f.epic?.key || f.parent?.key || null,
      epicName:
        f.epic?.name ||
        f.epic?.summary ||
        f.parent?.fields?.summary ||
        null,

      status: f.status?.name || "",

      assignee: f.assignee?.displayName || "Unassigned",

      assigneeId: f.assignee?.accountId || null,

      priority: f.priority?.name || "",

      issueType: f.issuetype?.name || "",

      labels: f.labels || [],

      storyPoints: Number(f[FIELD_STORY_POINTS]) || 0,

      // -------------------------
      // AI-usage fields (developer-supplied)
      // -------------------------

      aiEmpowered: parseYesNo(f[FIELD_AI_EMPOWERED]),

      aiSavedSP: parseNumber(f[FIELD_AI_SAVED_SP]),

      framlOriginalSP: parseNumber(f[FIELD_FRAML_ORIGINAL_SP]),

      sprint: sprintData?.name || "",

      sprintId: sprintId || null,

      sprintStartDate,

      sprintEndDate,

      createdAt: f.created,

      updatedAt: f.updated,

      resolvedAt: f.resolutiondate,

      comments: f.comment?.comments || [],
    };
  });
}

// --------------------------------------------------
// Field discovery helper
// --------------------------------------------------
// Run this once against your Jira instance to find the custom field IDs for the
// AI-usage fields, then set them in .env. Returns [{ id, name }, ...].
exports.getFields = async () => {
  const response = await jiraClient.get("/rest/api/3/field");
  return response.data
    .filter((field) => field.custom)
    .map((field) => ({ id: field.id, name: field.name }));
};
