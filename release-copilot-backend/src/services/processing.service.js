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

      assignee: ticket.assignee || "Unassigned",

      assigneeId: ticket.assigneeId || null,

      priority: ticket.priority || "Medium",

      // -------------------------
      // Story Points
      // -------------------------

      storyPoints: Number(ticket.storyPoints) || 0,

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
