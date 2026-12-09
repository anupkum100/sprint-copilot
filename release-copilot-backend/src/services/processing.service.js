exports.normalizeTickets = (tickets) => {
  return tickets.map((ticket) => {
    const createdDate = new Date(ticket.createdAt);

    const updatedDate = new Date(ticket.updatedAt);

    const now = new Date();

    const createdDays = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));

    const lastUpdatedDays = Math.floor(
      (now - updatedDate) / (1000 * 60 * 60 * 24),
    );

    const isDone = ["Done", "Closed", "Resolved"].includes(ticket.status);

    const isBlocked = lastUpdatedDays >= 3 && !isDone;

    return {
      // -------------------------
      // Basic Fields
      // -------------------------

      id: ticket.id,

      status: ticket.status,

      summary: ticket.summary || "",

      acceptanceCriteria: ticket.acceptanceCriteria || "",

      description: ticket.description || "",

      epicKey: ticket.epicKey || null,

      epicName: ticket.epicName || null,

      assignee: ticket.assignee || "Unassigned",

      assigneeId: ticket.assigneeId || null,

      priority: ticket.priority || "Medium",

      issueType: ticket.issueType || "",

      // -------------------------
      // AI-usage signals (from Jira)
      // -------------------------

      labels: ticket.labels || [],

      comments: ticket.comments || [],

      // -------------------------
      // Story Points
      // -------------------------

      storyPoints: Number(ticket.storyPoints) || 0,

      // -------------------------
      // AI-usage fields (developer-supplied on the ticket)
      // -------------------------

      aiEmpowered: Boolean(ticket.aiEmpowered),

      aiSavedSP: Number(ticket.aiSavedSP) || 0,

      framlOriginalSP: Number(ticket.framlOriginalSP) || 0,

      // -------------------------
      // Sprint
      // -------------------------

      sprint: ticket.sprint || "No Sprint",

      sprintId: ticket.sprintId || null,

      // -------------------------
      // Dates
      // -------------------------

      createdAt: ticket.createdAt,

      updatedAt: ticket.updatedAt,

      resolvedAt: ticket.resolvedAt || null,

      createdDays,

      lastUpdatedDays,

      sprintStartDate: ticket.sprintStartDate || null,

      sprintEndDate: ticket.sprintEndDate || null,

      // -------------------------
      // Derived Flags
      // -------------------------

      isDone,

      isBlocked,
    };
  });
};
