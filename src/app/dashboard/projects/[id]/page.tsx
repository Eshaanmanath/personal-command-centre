
"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Circle,
  Pencil,
  Trash2,
  X,
  Save,
  FolderKanban,
  Loader2,
  Plus,
} from "lucide-react";

type Project = {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
};

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "todo" | "in_progress" | "done" | "cancelled";
  priority: "low" | "medium" | "high" | "urgent";
  due_at: string | null;
  project_id: string | null;
  created_at: string;
};

function toLocalDateTime(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] =
    useState<Task["priority"]>("medium");
  const [editDueAt, setEditDueAt] = useState("");

  const [saving, setSaving] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] =
    useState<Task["priority"]>("medium");
  const [newTaskDueAt, setNewTaskDueAt] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskFilter, setTaskFilter] = useState<"all" | "open" | "done">("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskSort, setTaskSort] = useState<"priority" | "due" | "newest">("priority");

  useEffect(() => {
    async function loadProject() {
      setLoading(true);
      setError("");

      try {
        const [projectsRes, tasksRes] = await Promise.all([
          fetch("/api/projects"),
          fetch("/api/tasks"),
        ]);

        if (!projectsRes.ok || !tasksRes.ok) {
          throw new Error("Failed to load project data.");
        }

        const projectsData = await projectsRes.json();
        const tasksData = await tasksRes.json();

        const projects: Project[] =
          projectsData.projects ?? projectsData;

        const allTasks: Task[] =
          tasksData.tasks ?? tasksData;

        const selectedProject = projects.find(
          (item) => item.id === projectId
        );

        if (!selectedProject) {
          setError("Project not found.");
          return;
        }

        setProject(selectedProject);

        setTasks(
          allTasks.filter(
            (task) => task.project_id === projectId
          )
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProject();
  }, [projectId]);

  function startEditing(task: Task) {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditDueAt(toLocalDateTime(task.due_at));
    setError("");
  }

  function cancelEditing() {
    setEditingTask(null);
    setEditTitle("");
    setEditDueAt("");
    setEditPriority("medium");
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingTask || !editTitle.trim()) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/tasks/${editingTask.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: editTitle.trim(),
            priority: editPriority,
            due_at: editDueAt
              ? new Date(editDueAt).toISOString()
              : null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Couldn't update task."
        );
      }

      setTasks((current) =>
        current.map((task) =>
          task.id === editingTask.id ? result.task : task
        )
      );

      cancelEditing();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (!newTaskTitle.trim() || !project) return;

  setCreatingTask(true);
  setError("");

  try {
    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: newTaskTitle.trim(),
        priority: newTaskPriority,
        due_at: newTaskDueAt
          ? new Date(newTaskDueAt).toISOString()
          : null,
        project_id: project.id,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error ?? "Couldn't create task.");
    }

    setTasks((current) => [result.task, ...current]);

    setNewTaskTitle("");
    setNewTaskPriority("medium");
    setNewTaskDueAt("");
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Something went wrong."
    );
  } finally {
    setCreatingTask(false);
  }
}

  async function toggleTask(task: Task) {
    const nextStatus =
      task.status === "done" ? "todo" : "done";

    setError("");
    setBusyTaskId(task.id);

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, status: nextStatus }
          : item
      )
    );

    try {
      const response = await fetch(
        `/api/tasks/${task.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: nextStatus,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Couldn't update task."
        );
      }

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? result.task : item
        )
      );
    } catch (err) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id
            ? { ...item, status: task.status }
            : item
        )
      );

      setError(
        err instanceof Error
          ? err.message
          : "Couldn't update task."
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  async function deleteTask(task: Task) {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setBusyTaskId(task.id);

    try {
      const response = await fetch(
        `/api/tasks/${task.id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));

        throw new Error(
          result.error ?? "Couldn't delete task."
        );
      }

      setTasks((current) =>
        current.filter((item) => item.id !== task.id)
      );

      if (editingTask?.id === task.id) {
        cancelEditing();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Couldn't delete task."
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  const visibleTasks = useMemo(() => {
    const priorityRank: Record<Task["priority"], number> = {
      urgent: 0, high: 1, medium: 2, low: 3,
    };
    return tasks
      .filter((task) => {
        if (taskFilter === "open") return task.status !== "done";
        if (taskFilter === "done") return task.status === "done";
        return true;
      })
      .filter((task) => task.title.toLowerCase().includes(taskSearch.trim().toLowerCase()))
      .sort((a, b) => {
        if (taskSort === "due") {
          if (!a.due_at && !b.due_at) return 0;
          if (!a.due_at) return 1;
          if (!b.due_at) return -1;
          return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
        }
        if (taskSort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [tasks, taskFilter, taskSearch, taskSort]);

  const completedCount = tasks.filter(
    (task) => task.status === "done"
  ).length;

  const openCount = tasks.length - completedCount;

  if (loading) {
    return (
      <div className="project-detail-page">
        <div className="project-detail-empty">
          <Loader2 size={22} className="spin" />
          <p>Loading project...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="project-detail-page">
        <Link
          href="/dashboard/projects"
          className="project-back-link"
        >
          <ArrowLeft size={16} />
          All Projects
        </Link>

        <div className="project-detail-error">
          {error || "Project not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="project-detail-page">
      <Link
        href="/dashboard/projects"
        className="project-back-link"
      >
        <ArrowLeft size={16} />
        All Projects
      </Link>

      <section className="project-detail-header">
        <div>
          <div className="project-detail-title">
            <div
              className="project-detail-icon"
              style={{
                color: project.color ?? "#d8cbb3",
                backgroundColor: `${project.color ?? "#d8cbb3"}20`,
              }}
            >
              <FolderKanban size={24} />
            </div>

            <h1>{project.name}</h1>
          </div>

          <p className="project-detail-description">
            {project.description || "No project description."}
          </p>

          <div className="project-detail-stats">
            <div className="project-detail-stat">
              <strong>{tasks.length}</strong>
              <span>Total tasks</span>
            </div>

            <div className="project-detail-stat">
              <strong>{openCount}</strong>
              <span>Open</span>
            </div>

            <div className="project-detail-stat">
              <strong>{completedCount}</strong>
              <span>Completed</span>
            </div>
          </div>
        </div>
      </section>

      <section className="project-detail-tasks">
        <div className="project-detail-section-heading">
          <h2>Project tasks <span className="muted">({tasks.length})</span></h2>
          <div className="project-task-tools">
            <input value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)}
              placeholder="Search tasks..." aria-label="Search project tasks" />
            <select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value as typeof taskFilter)}
              aria-label="Filter project tasks">
              <option value="all">All tasks</option><option value="open">Open</option><option value="done">Completed</option>
            </select>
            <select value={taskSort} onChange={(event) => setTaskSort(event.target.value as typeof taskSort)}
              aria-label="Sort project tasks">
              <option value="priority">Priority</option><option value="due">Due date</option><option value="newest">Newest</option>
            </select>
          </div>
        </div>

        <form className="task-create-card" onSubmit={createTask}>
  <div className="task-create-title">
    <Plus size={18} />
    <span>Quick add task</span>
  </div>

  <input
    value={newTaskTitle}
    onChange={(event) => setNewTaskTitle(event.target.value)}
    placeholder="What needs to get done?"
    maxLength={200}
    required
  />

  <div className="task-create-controls">
    <select
      value={newTaskPriority}
      onChange={(event) =>
        setNewTaskPriority(
          event.target.value as Task["priority"]
        )
      }
    >
      <option value="low">Low priority</option>
      <option value="medium">Medium priority</option>
      <option value="high">High priority</option>
      <option value="urgent">Urgent</option>
    </select>

    <input
      type="datetime-local"
      value={newTaskDueAt}
      onChange={(event) => setNewTaskDueAt(event.target.value)}
      aria-label="Task due date"
    />

    <button
      type="submit"
      disabled={creatingTask || !newTaskTitle.trim()}
    >
      {creatingTask ? (
        <Loader2 size={16} className="spin" />
      ) : (
        <Plus size={16} />
      )}
      Add task
    </button>
  </div>
</form>      

        {error && (
          <div className="project-detail-error">
            {error}
          </div>
        )}

        {visibleTasks.length === 0 ? (
          <div className="project-detail-empty">
            <FolderKanban size={24} />
            <h3>No tasks in this project</h3>
            <p>
              {tasks.length === 0
                ? "Add a task above to get this project moving."
                : "No tasks match these filters."}
            </p>
          </div>
        ) : (
          <div className="project-detail-task-list">
            {visibleTasks.map((task) => {
              const isEditing = editingTask?.id === task.id;
              const isBusy = busyTaskId === task.id;

              return (
                <div
                  className="project-detail-task"
                  key={task.id}
                >
                  {isEditing ? (
                    <form
                      className="project-detail-edit-form"
                      onSubmit={saveTask}
                    >
                      <input
                        value={editTitle}
                        onChange={(event) =>
                          setEditTitle(event.target.value)
                        }
                        placeholder="Task title"
                        required
                        autoFocus
                      />

                      <div className="project-detail-edit-controls">
                        <select
                          value={editPriority}
                          onChange={(event) =>
                            setEditPriority(
                              event.target.value as Task["priority"]
                            )
                          }
                        >
                          <option value="low">Low priority</option>
                          <option value="medium">Medium priority</option>
                          <option value="high">High priority</option>
                          <option value="urgent">Urgent</option>
                        </select>

                        <input
                          type="datetime-local"
                          value={editDueAt}
                          onChange={(event) =>
                            setEditDueAt(event.target.value)
                          }
                        />
                      </div>

                      <div className="project-detail-task-actions">
                        <button
                          type="submit"
                          className="project-detail-action-button"
                          disabled={saving || !editTitle.trim()}
                        >
                          <Save size={15} />
                          {saving ? "Saving..." : "Save"}
                        </button>

                        <button
                          type="button"
                          className="project-detail-action-button"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          <X size={15} />
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={`task-check ${
                          task.status === "done" ? "checked" : ""
                        }`}
                        onClick={() => toggleTask(task)}
                        disabled={isBusy}
                        aria-label={
                          task.status === "done"
                            ? "Reopen task"
                            : "Mark task complete"
                        }
                      >
                        {isBusy ? (
                          <Loader2 size={15} className="spin" />
                        ) : task.status === "done" ? (
                          <Check size={14} />
                        ) : (
                          <Circle size={16} />
                        )}
                      </button>

                      <div className="project-detail-task-content">
                        <h3
                          className={
                            task.status === "done"
                              ? "task-completed"
                              : ""
                          }
                        >
                          {task.title}
                        </h3>

                        <p>
                          {task.due_at
                            ? `Due ${new Date(task.due_at).toLocaleString(
                                undefined,
                                {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }
                              )}`
                            : "No due date"}
                        </p>
                      </div>

                      <span
                        className={`priority priority-${task.priority}`}
                      >
                        {task.priority}
                      </span>

                      <span
                        className={`project-detail-status ${
                          task.status === "done" ? "completed" : ""
                        }`}
                      >
                        {task.status === "done"
                          ? "Completed"
                          : task.status === "in_progress"
                          ? "In progress"
                          : "Open"}
                      </span>

                      <div className="project-detail-task-actions">
                        <button
                          type="button"
                          className="project-detail-action-button"
                          onClick={() => startEditing(task)}
                          disabled={isBusy}
                          aria-label={`Edit ${task.title}`}
                          title="Edit task"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          className="project-detail-action-button danger"
                          onClick={() => deleteTask(task)}
                          disabled={isBusy}
                          aria-label={`Delete ${task.title}`}
                          title="Delete task"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
