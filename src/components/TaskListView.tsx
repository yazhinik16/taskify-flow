import React, { useState } from "react";
import { ArrowUpDown, Calendar, CheckSquare, Play, Plus, Trash2 } from "lucide-react";
import type { Project, Task, TaskPriority, TaskStatus } from "../types";

interface TaskListViewProps {
  tasks: Task[];
  projects: Project[];
  activeProjectId: string | "all";
  searchQuery: string;
  onCreateTask: (payload: {
    title: string;
    priority: TaskPriority;
    projectId: string;
    dueDate: string | null;
  }) => Promise<void>;
  onToggleTask: (task: Task) => Promise<void>;
  onSelectTask: (task: Task) => void;
  onDeleteTask: (id: string) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  onStartFocus: (task: Task) => void;
  quickInputRef: React.RefObject<HTMLInputElement | null>;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  urgent: "text-red-600 dark:text-red-400 font-semibold",
  high: "text-amber-700 dark:text-amber-400 font-medium",
  medium: "text-[var(--ink)]",
  low: "text-[var(--muted)]",
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

export default function TaskListView({
  tasks,
  projects,
  activeProjectId,
  searchQuery,
  onCreateTask,
  onToggleTask,
  onSelectTask,
  onDeleteTask,
  onClearCompleted,
  onStartFocus,
  quickInputRef,
}: TaskListViewProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "in_progress" | "done">("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>("all");
  const [sortBy, setSortBy] = useState<"newest" | "priority" | "dueDate">("newest");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState<TaskPriority>("medium");
  const [quickDueDate, setQuickDueDate] = useState("");
  const [quickProjectId, setQuickProjectId] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const defaultProjectId = activeProjectId !== "all" ? activeProjectId : projects[0]?.id || "";

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    await onCreateTask({
      title: trimmed,
      priority: quickPriority,
      projectId: quickProjectId || defaultProjectId,
      dueDate: quickDueDate || null,
    });
    setQuickTitle("");
    setQuickDueDate("");
  };

  const filtered = tasks
    .filter((t) => {
      if (statusFilter === "active") return !t.completed;
      if (statusFilter === "in_progress") return t.status === "in_progress";
      if (statusFilter === "done") return t.completed;
      return true;
    })
    .filter((t) => {
      if (priorityFilter === "all") return true;
      return t.priority === priorityFilter;
    })
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortBy === "priority") {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (diff !== 0) return diff;
      }
      if (sortBy === "dueDate") {
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
      }
      return b.createdAt - a.createdAt;
    });

  const completedCount = tasks.filter((t) => t.completed).length;
  const completionRatio = tasks.length > 0 ? completedCount / tasks.length : 0;

  return (
    <section className="space-y-4">
      {/* Section Heading + Quick Actions */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[19px] font-semibold text-[var(--ink)]">Tasks</h2>
        {completedCount > 0 && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="text-[13px] font-medium text-[var(--muted)] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            Clear completed ({completedCount})
          </button>
        )}
      </div>

      {/* Quick Add Bar */}
      <form
        onSubmit={handleQuickSubmit}
        className="ts-panel p-2 flex flex-col md:flex-row items-stretch md:items-center gap-2"
      >
        <input
          ref={quickInputRef}
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Add a task... (Enter to save, N to focus)"
          className="flex-1 px-3 py-1.5 text-[14px] bg-transparent text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Project"
            value={quickProjectId || defaultProjectId}
            onChange={(e) => setQuickProjectId(e.target.value)}
            className="h-9 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Priority"
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
            className="h-9 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <input
            type="date"
            aria-label="Due date"
            value={quickDueDate}
            onChange={(e) => setQuickDueDate(e.target.value)}
            className="h-9 px-2.5 text-[13px] font-mono tabular-nums rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none"
          />

          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Filter & Sort Toolbar (mirrors clean inline control row) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--u-line)] rounded-[var(--u-r2)]">
          {(
            [
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "in_progress", label: "In Progress" },
              { id: "done", label: "Completed" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-[13px] font-medium rounded-[var(--u-r3)] transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[var(--card-bg)] text-[var(--ink)] shadow-sm"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "all" | TaskPriority)}
            className="h-9 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] focus:outline-none cursor-pointer"
          >
            <option value="all">Priority: All</option>
            <option value="urgent">Priority: Urgent</option>
            <option value="high">Priority: High</option>
            <option value="medium">Priority: Medium</option>
            <option value="low">Priority: Low</option>
          </select>

          <div className="flex items-center gap-1.5 h-9 px-2.5 rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[13px] text-[var(--muted)]">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <select
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "priority" | "dueDate")}
              className="bg-transparent text-[13px] font-medium text-[var(--ink)] focus:outline-none cursor-pointer"
            >
              <option value="newest" className="bg-[var(--card-bg)]">Newest first</option>
              <option value="priority" className="bg-[var(--card-bg)]">Priority</option>
              <option value="dueDate" className="bg-[var(--card-bg)]">Due date</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabular Checklist Container */}
      <div className="ts-panel overflow-hidden">
        {/* Progress Rail */}
        <div className="h-[3px] w-full bg-[var(--u-line)] overflow-hidden">
          <div
            style={{
              transform: `scaleX(${completionRatio})`,
              transformOrigin: "left",
              transition: "transform 450ms var(--u-ease)",
            }}
            className="h-full w-full bg-[var(--accent)]"
          />
        </div>

        {/* Desktop Column Headers */}
        <div className="hidden md:grid grid-cols-[36px_minmax(0,1fr)_110px_84px_108px_68px] gap-3 px-4 py-2.5 border-b border-[var(--u-line)] text-[12px] font-medium text-[var(--muted)]">
          <span aria-hidden="true" />
          <span>Task</span>
          <span>Project</span>
          <span>Priority</span>
          <span>Due</span>
          <span className="text-right">Actions</span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <CheckSquare className="w-8 h-8 text-[var(--muted)] opacity-50 mx-auto" />
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--ink)]">No matching tasks</h3>
              <p className="text-[13px] text-[var(--muted)] mt-1">
                {searchQuery
                  ? "Adjust your search query or clear filters to see more tasks."
                  : "Type a task in the quick-add bar above and press Enter to get started."}
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-dashed divide-[var(--u-line-2)]">
            {filtered.map((task) => {
              const project = projectMap.get(task.projectId);
              const isOverdue = Boolean(task.dueDate && !task.completed && task.dueDate < today);
              const doneSubtasks = task.subtasks.filter((s) => s.done).length;

              return (
                <div
                  key={task.id}
                  className="group px-4 py-3 flex items-center justify-between md:grid md:grid-cols-[36px_minmax(0,1fr)_110px_84px_108px_68px] gap-3 hover:bg-[var(--u-fill)] transition-colors"
                >
                  {/* Hearthwell 7px-rounded tomato-fill checkbox */}
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      aria-label={task.completed ? "Mark active" : "Mark completed"}
                      className={`ts-check-box w-[22px] h-[22px] flex items-center justify-center shrink-0 cursor-pointer ${
                        task.completed
                          ? "is-done bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "border-[1.5px] border-[var(--ink)] text-transparent hover:border-[var(--accent)]"
                      }`}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="w-3.5 h-3.5 fill-none stroke-current"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                      </svg>
                    </button>
                  </div>

                  {/* Task Title & Sub-meta */}
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p
                      className={`ts-check-label text-[14px] font-medium truncate ${
                        task.completed ? "line-through text-[var(--muted)] opacity-60" : "text-[var(--ink)]"
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[12px] text-[var(--muted)]">
                      <span>{STATUS_LABEL[task.status]}</span>
                      {task.subtasks.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {doneSubtasks}/{task.subtasks.length} subtasks
                          </span>
                        </>
                      )}
                      {task.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{task.tags.join(", ")}</span>
                        </>
                      )}
                      {/* Mobile-only inline project/priority/due */}
                      <span className="md:hidden">
                        {project ? ` · ${project.name}` : ""}
                        {` · ${PRIORITY_LABEL[task.priority]}`}
                        {task.dueDate ? ` · ${task.dueDate}` : ""}
                      </span>
                    </div>
                  </button>

                  {/* Project Column */}
                  <span className="hidden md:block text-[13px] text-[var(--muted)] truncate">
                    {project?.name || "Inbox"}
                  </span>

                  {/* Priority Column */}
                  <span className={`hidden md:block text-[13px] ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                    {PRIORITY_LABEL[task.priority]}
                  </span>

                  {/* Due Date Column */}
                  <span
                    className={`hidden md:inline-flex items-center gap-1 text-[12px] font-mono tabular-nums ${
                      isOverdue ? "text-red-600 dark:text-red-400 font-medium" : "text-[var(--muted)]"
                    }`}
                  >
                    {task.dueDate ? (
                      <>
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span>{task.dueDate}</span>
                      </>
                    ) : (
                      <span>—</span>
                    )}
                  </span>

                  {/* Row Actions */}
                  <div className="flex items-center justify-end gap-1 shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => onStartFocus(task)}
                        title="Start focus session"
                        aria-label="Start focus session"
                        className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--accent-text)] hover:bg-[var(--u-fill-2)] transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      title="Delete task"
                      aria-label="Delete task"
                      className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--u-fill-2)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
