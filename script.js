const STORAGE_KEY = "ticket_board_v1";

const projectForm = document.getElementById("project-form");
const projectNameInput = document.getElementById("project-name-input");
const projectError = document.getElementById("project-error");
const projectList = document.getElementById("project-list");
const projectsEmptyState = document.getElementById("projects-empty-state");

const activeProjectTitle = document.getElementById("active-project-title");
const renameProjectBtn = document.getElementById("rename-project-btn");
const deleteProjectBtn = document.getElementById("delete-project-btn");
const openTicketModalBtn = document.getElementById("open-ticket-modal-btn");

const searchInput = document.getElementById("search-input");
const filterButtons = document.querySelectorAll(".filter-btn");
const ticketCount = document.getElementById("ticket-count");
const completionSummary = document.getElementById("completion-summary");
const ticketsContainer = document.getElementById("tickets-container");
const ticketsEmptyState = document.getElementById("tickets-empty-state");

const modalBackdrop = document.getElementById("ticket-modal-backdrop");
const modalTitle = document.getElementById("ticket-modal-title");
const closeModalBtn = document.getElementById("close-ticket-modal-btn");
const cancelTicketBtn = document.getElementById("cancel-ticket-btn");
const ticketForm = document.getElementById("ticket-form");
const ticketTitleInput = document.getElementById("ticket-title-input");
const ticketDescInput = document.getElementById("ticket-description-input");
const ticketPrioritySelect = document.getElementById("ticket-priority-select");
const ticketError = document.getElementById("ticket-error");
const saveTicketBtn = document.getElementById("save-ticket-btn");

let state = {
  projects: [],
  activeProjectId: null,
  nextTicketId: 1,
  searchQuery: "",
  priorityFilter: "All",
  editingTicketId: null,
};

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      projects: state.projects,
      activeProjectId: state.activeProjectId,
      nextTicketId: state.nextTicketId,
    }),
  );
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved.projects)) return;

    let maxId = 0;
    state.projects = saved.projects.map((p) => ({
      id: p.id,
      name: p.name,
      tickets: Array.isArray(p.tickets)
        ? p.tickets.map((t) => {
            const numId = Number(t.id);
            if (!Number.isNaN(numId) && numId > maxId) maxId = numId;
            return {
              id: t.id,
              title: t.title,
              description: t.description,
              priority: t.priority,
              status: t.status === "Completed" ? "Completed" : "Pending",
            };
          })
        : [],
    }));

    const exists = state.projects.some((p) => p.id === saved.activeProjectId);
    state.activeProjectId = exists ? saved.activeProjectId : null;
    state.nextTicketId = Math.max(Number(saved.nextTicketId) || 1, maxId + 1);
  } catch {
    state.projects = [];
    state.activeProjectId = null;
    state.nextTicketId = 1;
  }
}

function getActiveProject() {
  return state.projects.find((p) => p.id === state.activeProjectId) || null;
}

function validateProjectName(rawName, ignoreProjectId = null) {
  const name = rawName.trim();
  if (!name) return "Project name cannot be empty.";
  if (name.length < 3 || name.length > 30) {
    return "Project name must be 3 to 30 characters.";
  }
  const duplicate = state.projects.some(
    (p) =>
      p.id !== ignoreProjectId && p.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) return "A project with this name already exists.";
  return null;
}

function setError(el, message) {
  if (!message) {
    el.textContent = "";
    el.classList.add("hidden");
  } else {
    el.textContent = message;
    el.classList.remove("hidden");
  }
}

function renderProjects() {
  projectList.innerHTML = "";
  projectsEmptyState.classList.toggle("hidden", state.projects.length > 0);

  state.projects.forEach((project) => {
    const li = document.createElement("li");
    li.className = "project-item";
    if (project.id === state.activeProjectId) li.classList.add("active");
    li.dataset.id = project.id;
    li.textContent = project.name;
    projectList.appendChild(li);
  });
}

function updateControls() {
  const hasProject = Boolean(getActiveProject());
  renameProjectBtn.disabled = !hasProject;
  deleteProjectBtn.disabled = !hasProject;
  openTicketModalBtn.disabled = !hasProject;
  searchInput.disabled = !hasProject;
  filterButtons.forEach((btn) => {
    btn.disabled = !hasProject;
  });
}

function getPriorityClass(priority) {
  if (priority === "High") return "priority-high";
  if (priority === "Medium") return "priority-medium";
  return "priority-low";
}

function renderWorkspace() {
  updateControls();
  const project = getActiveProject();

  if (!project) {
    activeProjectTitle.textContent = "Select a project";
    ticketCount.textContent = "0 tickets";
    completionSummary.textContent = "0 of 0 tickets completed";
    ticketsContainer.innerHTML = "";
    ticketsEmptyState.textContent =
      "Select or create a project to view tickets.";
    ticketsEmptyState.classList.remove("hidden");
    return;
  }

  activeProjectTitle.textContent = project.name;

  const allTickets = project.tickets;
  const completedCount = allTickets.filter(
    (t) => t.status === "Completed",
  ).length;
  completionSummary.textContent = `${completedCount} of ${allTickets.length} tickets completed`;

  const query = state.searchQuery.trim().toLowerCase();
  const filtered = allTickets.filter((t) => {
    const matchesPriority =
      state.priorityFilter === "All" || t.priority === state.priorityFilter;
    const matchesSearch =
      !query ||
      t.title.toLowerCase().includes(query) ||
      t.description.toLowerCase().includes(query);
    return matchesPriority && matchesSearch;
  });

  ticketCount.textContent = `Showing ${filtered.length} of ${allTickets.length} tickets`;
  ticketsContainer.innerHTML = "";

  if (filtered.length === 0) {
    ticketsEmptyState.classList.remove("hidden");
    if (allTickets.length === 0) {
      ticketsEmptyState.textContent = "No tickets in this project yet.";
    } else if (query) {
      ticketsEmptyState.textContent = "No matching tickets found";
    } else {
      ticketsEmptyState.textContent =
        "No tickets match the selected priority filter.";
    }
    return;
  }

  ticketsEmptyState.classList.add("hidden");

  filtered.forEach((ticket) => {
    const isCompleted = ticket.status === "Completed";
    const pClass = getPriorityClass(ticket.priority);

    const card = document.createElement("article");
    card.className = `ticket-card ${pClass}${isCompleted ? " completed" : ""}`;
    card.dataset.id = ticket.id;

    card.innerHTML = `
      <div class="ticket-header">
        <h3 class="ticket-title">${ticket.title}</h3>
        <label>
          <input type="checkbox" class="toggle-status" ${isCompleted ? "checked" : ""}>
          Done
        </label>
      </div>
      <p class="ticket-description">${ticket.description}</p>
      <div class="ticket-meta">
        <span class="priority-badge ${pClass}">${ticket.priority}</span>
        <span class="status-badge ${isCompleted ? "completed" : ""}">${ticket.status}</span>
      </div>
      <div class="ticket-actions">
        <button type="button" class="btn btn-secondary edit-ticket-btn">Edit</button>
        <button type="button" class="btn btn-danger delete-ticket-btn">Delete</button>
      </div>
    `;

    ticketsContainer.appendChild(card);
  });
}

function selectProject(projectId) {
  state.activeProjectId = projectId;
  state.searchQuery = "";
  state.priorityFilter = "All";
  searchInput.value = "";
  filterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.priority === "All");
  });
  saveState();
  renderProjects();
  renderWorkspace();
}

function openModal(ticket = null) {
  if (!getActiveProject()) return;
  setError(ticketError, "");

  if (ticket) {
    state.editingTicketId = ticket.id;
    modalTitle.textContent = "Edit ticket";
    saveTicketBtn.textContent = "Save changes";
    ticketTitleInput.value = ticket.title;
    ticketDescInput.value = ticket.description;
    ticketPrioritySelect.value = ticket.priority;
  } else {
    state.editingTicketId = null;
    modalTitle.textContent = "Create ticket";
    saveTicketBtn.textContent = "Create ticket";
    ticketForm.reset();
  }

  modalBackdrop.classList.remove("hidden");
  modalBackdrop.setAttribute("aria-hidden", "false");
  ticketTitleInput.focus();
}

function closeModal() {
  state.editingTicketId = null;
  ticketForm.reset();
  setError(ticketError, "");
  modalTitle.textContent = "Create ticket";
  saveTicketBtn.textContent = "Create ticket";
  modalBackdrop.classList.add("hidden");
  modalBackdrop.setAttribute("aria-hidden", "true");
}

projectForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const error = validateProjectName(projectNameInput.value);
  if (error) {
    setError(projectError, error);
    return;
  }

  const name = projectNameInput.value.trim();
  const newProject = {
    id: String(Date.now()),
    name,
    tickets: [],
  };

  state.projects.push(newProject);
  projectNameInput.value = "";
  setError(projectError, "");
  selectProject(newProject.id);
});

projectList.addEventListener("click", (e) => {
  const item = e.target.closest(".project-item");
  if (!item) return;
  selectProject(item.dataset.id);
});

renameProjectBtn.addEventListener("click", () => {
  const project = getActiveProject();
  if (!project) return;

  const input = prompt("Enter new project name:", project.name);
  if (input === null) return;

  const error = validateProjectName(input, project.id);
  if (error) {
    alert(error);
    return;
  }

  project.name = input.trim();
  saveState();
  renderProjects();
  renderWorkspace();
});

deleteProjectBtn.addEventListener("click", () => {
  const project = getActiveProject();
  if (!project) return;

  const ok = confirm(
    `Delete "${project.name}"? All tickets inside this project will also be deleted.`,
  );
  if (!ok) return;

  state.projects = state.projects.filter((p) => p.id !== project.id);
  state.activeProjectId = null;
  state.searchQuery = "";
  state.priorityFilter = "All";
  searchInput.value = "";
  filterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.priority === "All");
  });

  saveState();
  renderProjects();
  renderWorkspace();
});

openTicketModalBtn.addEventListener("click", () => openModal(null));
closeModalBtn.addEventListener("click", closeModal);
cancelTicketBtn.addEventListener("click", closeModal);

modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalBackdrop.classList.contains("hidden")) {
    closeModal();
  }
});

ticketForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const project = getActiveProject();
  if (!project) {
    setError(ticketError, "Please select a project first.");
    return;
  }

  const title = ticketTitleInput.value.trim();
  const description = ticketDescInput.value.trim();
  const priority = ticketPrioritySelect.value;

  if (title.length < 3 || title.length > 60) {
    setError(ticketError, "Title must be 3 to 60 characters.");
    return;
  }
  if (description.length < 5 || description.length > 300) {
    setError(ticketError, "Description must be 5 to 300 characters.");
    return;
  }
  if (!["High", "Medium", "Low"].includes(priority)) {
    setError(ticketError, "Please select High, Medium, or Low priority.");
    return;
  }

  if (state.editingTicketId !== null) {
    const ticket = project.tickets.find((t) => t.id === state.editingTicketId);
    if (ticket) {
      ticket.title = title;
      ticket.description = description;
      ticket.priority = priority;
    }
  } else {
    project.tickets.push({
      id: state.nextTicketId,
      title,
      description,
      priority,
      status: "Pending",
    });
    state.nextTicketId += 1;
  }

  saveState();
  closeModal();
  renderWorkspace();
});

searchInput.addEventListener("input", () => {
  state.searchQuery = searchInput.value;
  renderWorkspace();
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.priorityFilter = btn.dataset.priority;
    filterButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderWorkspace();
  });
});

ticketsContainer.addEventListener("change", (e) => {
  if (!e.target.classList.contains("toggle-status")) return;
  const card = e.target.closest(".ticket-card");
  const project = getActiveProject();
  if (!card || !project) return;

  const ticket = project.tickets.find((t) => String(t.id) === card.dataset.id);
  if (!ticket) return;

  ticket.status = e.target.checked ? "Completed" : "Pending";
  saveState();
  renderWorkspace();
});

ticketsContainer.addEventListener("click", (e) => {
  const card = e.target.closest(".ticket-card");
  const project = getActiveProject();
  if (!card || !project) return;

  const ticketId = card.dataset.id;
  const ticket = project.tickets.find((t) => String(t.id) === ticketId);
  if (!ticket) return;

  if (e.target.classList.contains("edit-ticket-btn")) {
    openModal(ticket);
  } else if (e.target.classList.contains("delete-ticket-btn")) {
    const ok = confirm(`Delete ticket "${ticket.title}"?`);
    if (!ok) return;
    project.tickets = project.tickets.filter((t) => String(t.id) !== ticketId);
    saveState();
    renderWorkspace();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  renderProjects();
  renderWorkspace();
});
