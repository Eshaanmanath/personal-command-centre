
"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Circle, Loader2, Pencil, Trash2, X } from "lucide-react";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "todo" | "in_progress" | "done" | "cancelled";
  priority: "low" | "medium" | "high" | "urgent";
  due_at: string | null;
  source: string;
  created_at: string;
  project_id: string | null;
};

type Project = {
  id: string;
  name: string;
  color: string | null;
};

const priorityOrder = ["urgent", "high", "medium", "low"];

function toLocalDateTime(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

export default function TasksView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueAt, setDueAt] = useState("");

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] =
    useState<Task["priority"]>("medium");
  const [editDueAt, setEditDueAt] = useState("");

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [editProjectId, setEditProjectId] = useState("");

  const [statusFilter, setStatusFilter] = useState("open");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskSort, setTaskSort] = useState<"priority" | "due" | "newest">("priority");

  async function loadTasks() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/tasks");

      if (!response.ok) {
        throw new Error("Couldn't load tasks.");
      }

      const result = await response.json();
      setTasks(result.tasks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function loadProjects() {
  try {
    const response = await fetch("/api/projects");

    if (!response.ok) {
      throw new Error("Couldn't load projects.");
    }

    const result = await response.json();
    setProjects(result.projects ?? []);
  } catch (err) {
    console.error(err);
  }
}

  useEffect(() => {
    loadTasks();
    loadProjects();
  }, []);

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          priority,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          project_id: selectedProjectId || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Couldn't create task.");
      }

      setTasks((current) => [result.task, ...current]);
      setTitle("");
      setPriority("medium");
      setDueAt("");
      setSelectedProjectId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  function startEditing(task: Task) {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditDueAt(toLocalDateTime(task.due_at));
    setEditProjectId(task.project_id ?? "");
    setError("");
  }

  async function saveTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingTask || !editTitle.trim()) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/tasks/${editingTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          priority: editPriority,
          due_at: editDueAt
            ? new Date(editDueAt).toISOString()
            : null,
          project_id: editProjectId || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Couldn't update task.");
      }

      setTasks((current) =>
        current.map((task) =>
          task.id === editingTask.id ? result.task : task
        )
      );

      setEditingTask(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask(task: Task) {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Couldn't delete task.");
      }

      setTasks((current) =>
        current.filter((item) => item.id !== task.id)
      );

      if (editingTask?.id === task.id) {
        setEditingTask(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function toggleTask(task: Task) {
    const nextStatus = task.status === "done" ? "todo" : "done";

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id ? { ...item, status: nextStatus } : item
      )
    );

    const response = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!response.ok) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, status: task.status } : item
        )
      );

      setError("Couldn't update the task. Please try again.");
    }
  }

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (statusFilter === "open") return task.status !== "done";
        if (statusFilter === "done") return task.status === "done";
        return true;
      })
      .filter(
        (task) =>
          priorityFilter === "all" || task.priority === priorityFilter
      )
      .filter((task) => task.title.toLowerCase().includes(taskSearch.trim().toLowerCase()))
      .sort((a, b) => {
        if (taskSort === "due") {
          if (!a.due_at && !b.due_at) return 0;
          if (!a.due_at) return 1;
          if (!b.due_at) return -1;
          return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
        }
        if (taskSort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        const priorityDiff =
          priorityOrder.indexOf(a.priority) -
          priorityOrder.indexOf(b.priority);

        if (priorityDiff !== 0) return priorityDiff;

        return (
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
        );
      });
  }, [tasks, statusFilter, priorityFilter, taskSearch, taskSort]);

  return (
    <div className="tasks-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">TASK MANAGEMENT</p>
          <h1>Tasks</h1>
          <p className="muted">Capture it now. Get it done later.</p>
        </div>
      </div>

      <form className="task-create-card" onSubmit={createTask}>
        <div className="task-create-title">
          <Plus size={18} />
          <span>Quick add</span>
        </div>

        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What do you need to get done?"
          maxLength={200}
          required
        />

        <div className="task-create-controls">
          <select
            value={priority}
            onChange={(event) =>
              setPriority(event.target.value as Task["priority"])
            }
          >
            <option value="low">Low priority</option>
            <option value="medium">Medium priority</option>
            <option value="high">High priority</option>
            <option value="urgent">Urgent</option>
          </select>
          
          <select
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            aria-label="Assign task to project"
          >
            <option value="">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>

          <input
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            aria-label="Task due date"
          />

          <button type="submit" disabled={saving || !title.trim()}>
            {saving ? <Loader2 size={16} /> : <Plus size={16} />}
            Add task
          </button>
        </div>
      </form>

      {editingTask && (
        <form className="task-create-card" onSubmit={saveTask}>
          <div className="task-create-title">
            <Pencil size={18} />
            <span>Edit task</span>
          </div>

          <input
            value={editTitle}
            onChange={(event) => setEditTitle(event.target.value)}
            maxLength={200}
            required
            autoFocus
          />

          <div className="task-create-controls">
            <select
              value={editPriority}
              onChange={(event) =>
                setEditPriority(event.target.value as Task["priority"])
              }
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
              <option value="urgent">Urgent</option>
            </select>
            
            <select
              value={editProjectId}
              onChange={(event) => setEditProjectId(event.target.value)}
              aria-label="Edit task project"
            >
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            <input
              type="datetime-local"
              value={editDueAt}
              onChange={(event) => setEditDueAt(event.target.value)}
              aria-label="Edit task due date"
            />

            <button type="submit" disabled={saving || !editTitle.trim()}>
              {saving ? <Loader2 size={16} /> : <Check size={16} />}
              Save
            </button>

            <button
              type="button"
              className="task-secondary-button"
              onClick={() => setEditingTask(null)}
              disabled={saving}
            >
              <X size={16} />
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <div className="task-error">{error}</div>}

      <div className="task-list-card">
        <div className="task-list-toolbar">
          <div>
            <h2>Your tasks</h2>
            <span className="muted">
              {tasks.filter((task) => task.status !== "done").length} open
            </span>
          </div>

          <div className="task-filters">
            <input className="task-search" value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)}
              placeholder="Search tasks..." aria-label="Search tasks" />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="open">Open</option>
              <option value="done">Completed</option>
              <option value="all">All tasks</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              aria-label="Filter by priority"
            >
              <option value="all">All priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select value={taskSort} onChange={(event) => setTaskSort(event.target.value as typeof taskSort)}
              aria-label="Sort tasks">
              <option value="priority">Priority</option>
              <option value="due">Due date</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="task-empty">
            <Loader2 size={20} className="spin" />
            Loading tasks...
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="task-empty">
            <Check size={20} />
            <p>No tasks here. Enjoy the breathing room.</p>
          </div>
        ) : (
          <div className="task-list">
            {filteredTasks.map((task) => (
              <div className="task-row" key={task.id}>
                <button
                  type="button"
                  className={`task-check ${task.status === "done" ? "checked" : ""}`}
                  onClick={() => toggleTask(task)}
                  aria-label={
                    task.status === "done"
                      ? "Mark task as open"
                      : "Mark task as complete"
                  }
                >
                  {task.status === "done" ? (
                    <Check size={14} />
                  ) : (
                    <Circle size={16} />
                  )}
                </button>

                <div className="task-row-content">
                  <strong className={task.status === "done" ? "done" : ""}>
                    {task.title}
                  </strong>
                   {task.project_id && (
                    <span
                      className="task-project-tag"
                      style={{
                        borderColor:
                          projects.find((project) => project.id === task.project_id)?.color ??
                          "#6366f1",
                      }}
                    >
                      {projects.find((project) => project.id === task.project_id)?.name ??
                        "Project"}
                    </span>
                  )} 

                  {task.due_at && (
                    <span className="task-due">
                      Due{" "}
                      {new Date(task.due_at).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>

                <span className={`priority priority-${task.priority}`}>
                  {task.priority}
                </span>

                <button
                  type="button"
                  className="task-action-button"
                  onClick={() => startEditing(task)}
                  aria-label={`Edit ${task.title}`}
                  title="Edit task"
                >
                  <Pencil size={15} />
                </button>

                <button
                  type="button"
                  className="task-action-button task-delete-button"
                  onClick={() => deleteTask(task)}
                  aria-label={`Delete ${task.title}`}
                  title="Delete task"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
