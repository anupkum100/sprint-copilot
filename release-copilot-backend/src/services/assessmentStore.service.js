const fs = require("fs");
const path = require("path");

// --------------------------------------------------
// Simple local JSON persistence for Professionalism
// 1:1 assessments (with per-employee versioning).
// --------------------------------------------------

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const DATA_FILE = path.join(DATA_DIR, "assessments.json");

// --------------------------------------------------
// Low-level file helpers
// --------------------------------------------------

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), "utf-8");
  }
}

function readAll() {
  ensureStore();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("Failed to read assessments store:", err);
    return [];
  }
}

function writeAll(records) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), "utf-8");
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function normaliseKey(name) {
  return (name || "").trim().toLowerCase();
}

function generateId() {
  return `pa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// --------------------------------------------------
// Public API
// --------------------------------------------------

/**
 * Save a new immutable version for a person. The version number is
 * auto-incremented based on how many versions already exist for that
 * employee (case-insensitive match on name).
 */
exports.saveAssessment = (payload = {}) => {
  const records = readAll();

  const employeeName = (payload.employeeName || "Unnamed").trim();
  const key = normaliseKey(employeeName);

  const existingForEmployee = records.filter(
    (r) => normaliseKey(r.employeeName) === key,
  );

  const version = existingForEmployee.length + 1;

  const record = {
    id: generateId(),
    version,
    employeeName,
    roleTeam: payload.roleTeam || "",
    experienceLevel: payload.experienceLevel || "",
    techStack: payload.techStack || "",
    managerName: payload.managerName || "",
    meetingDate: payload.meetingDate || "",
    followupDate: payload.followupDate || "",
    total: payload.total ?? 0,
    maxScore: payload.maxScore ?? 22,
    level: payload.level || "",
    scores: Array.isArray(payload.scores) ? payload.scores : [],
    items: Array.isArray(payload.items) ? payload.items : [],
    notes: {
      strengths: payload.notes?.strengths || "",
      improvements: payload.notes?.improvements || "",
      actions: payload.notes?.actions || "",
      support: payload.notes?.support || "",
    },
    selfAssessment: {
      objectivesEvaluation: payload.selfAssessment?.objectivesEvaluation || "",
      aiGrowthFocus: payload.selfAssessment?.aiGrowthFocus || "",
      additionalGrowthFocus: payload.selfAssessment?.additionalGrowthFocus || "",
    },
    managerAiGrowthEval: payload.managerAiGrowthEval || "",
    managerAdditionalGrowthEval: payload.managerAdditionalGrowthEval || "",
    createdAt: new Date().toISOString(),
  };

  records.push(record);
  writeAll(records);

  return record;
};

/**
 * List distinct employees with a summary of their versions.
 */
exports.listEmployees = () => {
  const records = readAll();
  const map = new Map();

  for (const r of records) {
    const key = normaliseKey(r.employeeName);
    if (!map.has(key)) {
      map.set(key, {
        employeeName: r.employeeName,
        roleTeam: r.roleTeam,
        versionCount: 0,
        latestLevel: r.level,
        latestScore: r.total,
        lastUpdated: r.createdAt,
      });
    }
    const entry = map.get(key);
    entry.versionCount += 1;
    // Keep the most recent metadata
    if (new Date(r.createdAt) >= new Date(entry.lastUpdated)) {
      entry.lastUpdated = r.createdAt;
      entry.latestLevel = r.level;
      entry.latestScore = r.total;
      entry.roleTeam = r.roleTeam;
      entry.employeeName = r.employeeName;
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated),
  );
};

/**
 * List all versions for a given employee (newest first).
 */
exports.listVersions = (employeeName) => {
  const key = normaliseKey(employeeName);
  return readAll()
    .filter((r) => normaliseKey(r.employeeName) === key)
    .sort((a, b) => b.version - a.version);
};

/**
 * Get a single version by id.
 */
exports.getById = (id) => {
  return readAll().find((r) => r.id === id) || null;
};
