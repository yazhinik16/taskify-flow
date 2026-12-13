import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check, Circle, Clock, Plus } from "lucide-react";
import type { Project, Task, TaskStatus } from "../types";

interface KanbanBoardViewProps {
  tasks: Task[];
  projects: Project[];
  activeProjectId: string | "all";
  searchQuery: string;
  onMoveStatus: (taskId: string, nextStatus: TaskStatus) => Promise<void>;
  onCreateTaskInStatus: (title: string, status: TaskStatus, projectId: string) => Promise<void>;
  onSelectTask: (task: Task) => void;
}

const COLUMNS: { id: TaskStatus; title: string }[] = [
  { id: "todo", title: "To Do" },
  { id: "in_progress", title: "In Progress" },
  { id: "done", title: "Done" },
];

const PRIORITY_TEXT: Record<Task["priority"], string> = {
  urgent: "text-red-600 dark:text-red-400 font-semibold",
  high: "text-amber-700 dark:text-amber-400 font-medium",
  medium: "text-[var(--ink)]",
  low: "text-[var(--muted)]",
};

export default function KanbanBoardView({
  tasks,
  projects,
  activeProjectId,
  searchQuery,
  onMoveStatus,
  onCreateTaskInStatus,
  onSelectTask,
}: KanbanBoardViewProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<TaskStatus | null>(null);
  const [addingColumn, setAddingColumn] = useState<TaskStatus | null>(null);
  const [newTitle, setNewTitle] = useState("");

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const defaultProjectId = activeProjectId !== "all" ? activeProjectId : projects[0]?.id || "";
  const today = new Date().toISOString().slice(0, 10);

  const visibleTasks = tasks.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.toLowerCase().includes(q));
  });

  const totalVisible = visibleTasks.length;

  const handleDrop = async (status: TaskStatus) => {
    setDropTarget(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (task && task.status !== status) {
      await onMoveStatus(task.id, status);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent, status: TaskStatus) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    await onCreateTaskInStatus(trimmed, status, defaultProjectId);
    setNewTitle("");
    setAddingColumn(null);
  };

  return (
    <div className="space-y-5">
      {/* Taste-Skill Pipeline Stage Rail (ui-pipe wide node row) */}
      <div className="ts-panel p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          {COLUMNS.map((col, idx) => {
            const count = visibleTasks.filter((t) => t.status === col.id).length;
            const ratio = totalVisible > 0 ? count / totalVisible : 0;
            const isActive = col.id === "in_progress" && count > 0;
            const isDone = col.id === "done" && count > 0;
            return (
              <div
                key={col.id}
                className={`relative rounded-[var(--u-r2)] border p-3 transition-colors ${
                  isActive
                    ? "bg-[var(--bg)] border-[var(--accent)]"
                    : "bg-[var(--surface)] border-[var(--u-line)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-4.5 h-4.5 rounded-full flex items-center justify-center text-[11px] ${
                        isDone
                          ? "bg-[var(--ink)] text-[var(--bg)]"
                          : isActive
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "border border-[var(--u-line-2)] text-[var(--muted)]"
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3" /> : isActive ? <Clock className="w-2.5 h-2.5" /> : <Circle className="w-2.5 h-2.5" />}
                    </span>
                    <span className="text-[13px] font-medium text-[var(--ink)]">
                      {idx + 1}. {col.title}
                    </span>
                  </div>
                  <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
                    {count}
                  </span>
                </div>
                <div className="mt-2.5 h-1 w-full rounded-full bg-[var(--u-line)] overflow-hidden">
                  <div
                    style={{
                      transform: `scaleX(${ratio})`,
                      transformOrigin: "left",
                      transition: "transform 400ms var(--u-ease)",
                    }}
                    className={`h-full w-full ${isActive || isDone ? "bg-[var(--accent)]" : "bg-[var(--ink)]"}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3-Column Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
        {COLUMNS.map((col, colIndex) => {
          const colTasks = visibleTasks.filter((t) => t.status === col.id);
          const isOver = dropTarget === col.id;

          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDropTarget(col.id);
              }}
              onDragLeave={() => setDropTarget((prev) => (prev === col.id ? null : prev))}
              onDrop={() => handleDrop(col.id)}
              className={`rounded-[var(--u-r)] border p-4 space-y-3 transition-colors min-h-[420px] ${
                isOver
                  ? "border-[var(--accent)] bg-[var(--u-tint)]"
                  : "border-[var(--u-line)] bg-[var(--surface)]"
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--u-line)]">
                <div className="flex items-center gap-2">
                  <h3 className="text-[14px] font-semibold text-[var(--ink)]">{col.title}</h3>
                  <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
                    {colTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddingColumn(addingColumn === col.id ? null : col.id);
                    setNewTitle("");
                  }}
                  aria-label={`Add task to ${col.title}`}
                  className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill-2)] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {addingColumn === col.id && (
                <form onSubmit={(e) => handleQuickAdd(e, col.id)} className="space-y-2">
                  <input
                    type="text"
                    autoFocus
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Task title..."
                    className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingColumn(null)}
                      className="px-2.5 py-1 text-[13px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              {/* Cards */}
              <div className="space-y-2.5">
                {colTasks.map((task) => {
                  const project = projectMap.get(task.projectId);
                  const doneSubs = task.subtasks.filter((s) => s.done).length;
                  const isOverdue = Boolean(task.dueDate && !task.completed && task.dueDate < today);

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDropTarget(null);
                      }}
                      className="ts-panel p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-[var(--u-line-2)] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="w-full text-left cursor-pointer"
                      >
                        <p
                          className={`text-[14px] font-medium leading-snug ${
                            task.completed ? "line-through text-[var(--muted)]" : "text-[var(--ink)]"
                          }`}
                        >
                          {task.title}
                        </p>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-[var(--muted)]">
                        <span className={PRIORITY_TEXT[task.priority]}>
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                        </span>
                        {project && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{project.name}</span>
                          </>
                        )}
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                                isOverdue ? "text-red-600 dark:text-red-400 font-medium" : ""
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {task.dueDate}
                            </span>
                          </>
                        )}
                        {task.subtasks.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {doneSubs}/{task.subtasks.length}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--u-line)]">
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          Open
                        </button>
                        <div className="flex items-center gap-1">
                          {colIndex > 0 && (
                            <button
                              type="button"
                              onClick={() => onMoveStatus(task.id, COLUMNS[colIndex - 1].id)}
                              title={`Move to ${COLUMNS[colIndex - 1].title}`}
                              aria-label={`Move to ${COLUMNS[colIndex - 1].title}`}
                              className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {colIndex < COLUMNS.length - 1 && (
                            <button
                              type="button"
                              onClick={() => onMoveStatus(task.id, COLUMNS[colIndex + 1].id)}
                              title={`Move to ${COLUMNS[colIndex + 1].title}`}
                              aria-label={`Move to ${COLUMNS[colIndex + 1].title}`}
                              className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {colTasks.length === 0 && (
                  <div className="py-8 text-center text-[13px] text-[var(--muted)]">
                    Drop tasks here
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
