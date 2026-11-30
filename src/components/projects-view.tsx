"use client";

import { useEffect, useState } from "react";
import { Plus, FolderKanban, Loader2, Pencil, Trash2, X, Save } from "lucide-react";
import Link from "next/link";

type Project = {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string | null;
};

const projectColors = ["#6366f1", "#14b8a6", "#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6"];

export default function ProjectsView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(projectColors[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editColor, setEditColor] = useState(projectColors[0]);

  async function loadProjects() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/projects");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't load projects.");
      setProjects(result.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadProjects(); }, []);

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description: description.trim() || null, color }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't create project.");
      setProjects((current) => [result.project, ...current]);
      setName(""); setDescription(""); setColor(projectColors[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(project: Project) {
    setEditingId(project.id);
    setEditName(project.name);
    setEditDescription(project.description ?? "");
    setEditColor(project.color ?? projectColors[0]);
    setError("");
  }

  async function saveProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId || !editName.trim()) return;
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/projects/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim(), description: editDescription.trim() || null, color: editColor }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't update project.");
      setProjects((current) => current.map((item) => item.id === editingId ? result.project : item));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(project: Project) {
    if (!window.confirm(`Delete project "${project.name}"? Its tasks will be kept and unassigned.`)) return;
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't delete project.");
      setProjects((current) => current.filter((item) => item.id !== project.id));
      if (editingId === project.id) setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  function colorPicker(value: string, onChange: (value: string) => void) {
    return <div className="project-color-picker"><span className="muted">Color</span>
      {projectColors.map((projectColor) => <button key={projectColor} type="button"
        className={`project-color-swatch ${value === projectColor ? "selected" : ""}`}
        style={{ backgroundColor: projectColor }} onClick={() => onChange(projectColor)}
        aria-label={`Choose color ${projectColor}`} title={projectColor} />)}
    </div>;
  }

  return (
    <div className="projects-page">
      <div className="page-heading"><div><p className="eyebrow">WORKSPACE</p><h1>Projects</h1>
        <p className="muted">Keep related tasks and ideas together.</p></div></div>

      <form className="task-create-card" onSubmit={createProject}>
        <div className="task-create-title"><Plus size={18} /><span>New project</span></div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" maxLength={100} required />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description (optional)" maxLength={500} />
        {colorPicker(color, setColor)}
        <div className="task-create-controls"><button type="submit" disabled={saving || !name.trim()}>
          {saving ? <Loader2 size={16} className="spin" /> : <Plus size={16} />} Create project</button></div>
      </form>

      {error && <div className="task-error">{error}</div>}
      {loading ? <div className="task-empty"><Loader2 size={20} className="spin" /> Loading projects...</div>
      : projects.length === 0 ? <div className="task-empty"><FolderKanban size={22} /><p>No projects yet. Create your first one above.</p></div>
      : <div className="projects-grid">{projects.map((project) => (
        <article className="project-card" key={project.id}>
          <div className="project-card-accent" style={{ backgroundColor: project.color ?? "#6366f1" }} />
          {editingId === project.id ? <form className="project-card-content project-edit-form" onSubmit={saveProject}>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={100} required aria-label="Project name" />
            <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} maxLength={500} placeholder="Description" aria-label="Project description" />
            {colorPicker(editColor, setEditColor)}
            <div className="project-card-actions">
              <button type="submit" className="project-card-action" disabled={saving || !editName.trim()}><Save size={15} /> Save</button>
              <button type="button" className="project-card-action" onClick={() => setEditingId(null)} disabled={saving}><X size={15} /> Cancel</button>
            </div>
          </form> : <>
            <Link href={`/dashboard/projects/${project.id}`} className="project-card-link">
              <div className="project-card-content">
                <div className="project-icon" style={{ color: project.color ?? "#6366f1", backgroundColor: `${project.color ?? "#6366f1"}20` }}><FolderKanban size={20} /></div>
                <h2>{project.name}</h2>
                <p className="muted">{project.description || "No description"}</p>
              </div>
            </Link>
            <div className="project-card-actions">
              <button type="button" className="project-card-action" onClick={() => beginEdit(project)} disabled={saving}><Pencil size={15} /> Edit</button>
              <button type="button" className="project-card-action danger" onClick={() => deleteProject(project)} disabled={saving}><Trash2 size={15} /> Delete</button>
            </div>
          </>}
        </article>
      ))}</div>}
    </div>
  );
}
