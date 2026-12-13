import React, { useState, useEffect } from "react";
import { Calendar, Clock, Play, Plus, Trash2, X } from "lucide-react";
import type { Project, Subtask, Task, TaskPriority, TaskStatus } from "../types";

interface TaskDetailDrawerProps {
  task: Task | null;
  projects: Project[];
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Task>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onStartFocus: (task: Task) => void;
}

export default function TaskDetailDrawer({
  task,
  projects,
  onClose,
  onUpdate,
  onDelete,
  onStartFocus,
}: TaskDetailDrawerProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [projectId, setProjectId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState(25);
  const [tagsInput, setTagsInput] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description || "");
    setStatus(task.status);
    setPriority(task.priority);
    setProjectId(task.projectId);
    setDueDate(task.dueDate || "");
    setEstimatedMinutes(task.estimatedMinutes || 25);
    setTagsInput(task.tags.join(", "));
    setSubtasks(task.subtasks || []);
    setNewSubtask("");
  }, [task]);

  if (!task) return null;

  const handleSave = async () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setIsSaving(true);
    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    await onUpdate(task.id, {
      title: trimmed,
      description: description.trim(),
      status,
      completed: status === "done",
      priority,
      projectId,
      dueDate: dueDate || null,
      estimatedMinutes: Math.max(5, Math.min(480, Number(estimatedMinutes) || 25)),
      tags: parsedTags,
      subtasks,
    });
    setIsSaving(false);
    onClose();
  };

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    const updated = [...subtasks, { id: `sub_${Date.now()}`, title: trimmed, done: false }];
    setSubtasks(updated);
    setNewSubtask("");
    onUpdate(task.id, { subtasks: updated });
  };

  const handleToggleSubtask = (subId: string) => {
    const updated = subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    setSubtasks(updated);
    onUpdate(task.id, { subtasks: updated });
  };

  const handleDeleteSubtask = (subId: string) => {
    const updated = subtasks.filter((s) => s.id !== subId);
    setSubtasks(updated);
    onUpdate(task.id, { subtasks: updated });
  };

  const doneSubtasks = subtasks.filter((s) => s.done).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[var(--bg)] border-l border-[var(--u-border)] flex flex-col justify-between overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--u-line)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[13px] font-medium text-[var(--muted)]">Task details</span>
            <span className="text-[var(--u-soft)]">·</span>
            <span className="text-[13px] font-mono tabular-nums text-[var(--muted)] truncate">
              {new Date(task.createdAt).toLocaleDateString()}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onStartFocus(task);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Focus</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-2 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-medium text-[var(--muted)]">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-11 px-3 text-[15px] font-semibold rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)]">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)]">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Due date</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 text-[13px] font-mono tabular-nums rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Estimate (minutes)</span>
              </label>
              <input
                type="number"
                min={5}
                max={480}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full h-10 px-3 text-[13px] font-mono tabular-nums rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)]">Tags (comma separated)</label>
              <input
                type="text"
                placeholder="design, release, docs"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-medium text-[var(--muted)]">Notes</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance criteria, links, or context..."
              className="w-full px-3 py-2.5 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] resize-y"
            />
          </div>

          {/* Subtasks Section (taste-skill animated checklist) */}
          <div className="pt-4 border-t border-[var(--u-line)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[var(--ink)]">Subtasks</h3>
              <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
                {doneSubtasks}/{subtasks.length} completed
              </span>
            </div>

            <div className="space-y-2">
              {subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 py-2 px-3 rounded-[var(--u-r3)] border border-[var(--u-line)] bg-[var(--surface)]"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSubtask(sub.id)}
                    className="flex items-center gap-2.5 flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <span
                      className={`ts-check-box w-5 h-5 flex items-center justify-center shrink-0 ${
                        sub.done
                          ? "is-done bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "border-[1.5px] border-[var(--ink)] text-transparent"
                      }`}
                    >
                      <svg viewBox="0 0 16 16" className="w-3 h-3 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                      </svg>
                    </span>
                    <span
                      className={`text-[13px] truncate ${
                        sub.done ? "line-through text-[var(--muted)]" : "text-[var(--ink)]"
                      }`}
                    >
                      {sub.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(sub.id)}
                    aria-label="Remove subtask"
                    className="p-1 text-[var(--muted)] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSubtask} className="flex items-center gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add checklist item..."
                className="flex-1 h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="h-10 inline-flex items-center gap-1 px-3 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--u-line)] bg-[var(--surface)] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={async () => {
              await onDelete(task.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--u-r3)] text-[13px] font-medium text-red-600 dark:text-red-400 hover:bg-[var(--u-fill-2)] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete task</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !title.trim()}
              className="h-10 px-4 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
