import React, { useState, useEffect, useRef } from "react";
import { Check, Circle, Folder, Search } from "lucide-react";
import type { Project, Task } from "../types";

interface CommandSearchModalProps {
  isOpen: boolean;
  tasks: Task[];
  projects: Project[];
  onClose: () => void;
  onSelectTask: (task: Task) => void;
  onSelectProject: (projectId: string) => void;
}

export default function CommandSearchModal({
  isOpen,
  tasks,
  projects,
  onClose,
  onSelectTask,
  onSelectProject,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const q = query.trim().toLowerCase();
  const matchedTasks = tasks
    .filter((t) =>
      !q
        ? true
        : t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
    )
    .slice(0, 6);

  const matchedProjects = projects
    .filter((p) => (!q ? true : p.name.toLowerCase().includes(q)))
    .slice(0, 3);

  const items: Array<{ kind: "task"; task: Task } | { kind: "project"; project: Project }> = [
    ...matchedTasks.map((task) => ({ kind: "task" as const, task })),
    ...matchedProjects.map((project) => ({ kind: "project" as const, project })),
  ];

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const projectMap = new Map(projects.map((p) => [p.id, p.name]));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      const chosen = items[activeIndex];
      if (chosen.kind === "task") {
        onSelectTask(chosen.task);
      } else {
        onSelectProject(chosen.project.id);
      }
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg ts-panel overflow-hidden"
        style={{ boxShadow: "var(--u-shadow)" }}
      >
        {/* Search Input Row (taste-skill ui-search) */}
        <div className="flex items-center gap-3 h-[52px] px-4 border-b border-[var(--u-line)] text-[var(--muted)]">
          <Search className="w-4 h-4 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a task or project..."
            className="flex-1 min-w-0 text-[15px] bg-transparent text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          <kbd className="ts-kbd">Esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--muted)]">
              No matching tasks or projects.
            </div>
          ) : (
            <>
              {matchedTasks.length > 0 && (
                <div>
                  <div className="px-2 pt-1 pb-1.5 text-[13px] font-medium text-[var(--muted)]">Tasks</div>
                  <ul className="space-y-0.5">
                    {matchedTasks.map((task, idx) => {
                      const isSel = activeIndex === idx;
                      return (
                        <li key={task.id}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              onSelectTask(task);
                              onClose();
                            }}
                            style={isSel ? { boxShadow: "inset 2px 0 0 var(--accent)" } : undefined}
                            className={`w-full flex items-center gap-2.5 h-10 px-2.5 rounded-[var(--u-r3)] text-[13px] text-left transition-colors cursor-pointer ${
                              isSel ? "bg-[var(--u-fill-2)] text-[var(--ink)]" : "text-[var(--ink)] hover:bg-[var(--u-fill)]"
                            }`}
                          >
                            <span className="w-7 h-7 rounded-[7px] bg-[var(--bg)] border border-[var(--u-line)] flex items-center justify-center shrink-0 text-[var(--muted)]">
                              {task.completed ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                            </span>
                            <span className={`flex-1 truncate font-medium ${task.completed ? "line-through text-[var(--muted)]" : ""}`}>
                              {task.title}
                            </span>
                            <span className="text-[13px] text-[var(--muted)] shrink-0">
                              {projectMap.get(task.projectId) || "Inbox"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {matchedProjects.length > 0 && (
                <div>
                  <div className="px-2 pt-1 pb-1.5 text-[13px] font-medium text-[var(--muted)]">Projects</div>
                  <ul className="space-y-0.5">
                    {matchedProjects.map((project, pIdx) => {
                      const idx = matchedTasks.length + pIdx;
                      const isSel = activeIndex === idx;
                      return (
                        <li key={project.id}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              onSelectProject(project.id);
                              onClose();
                            }}
                            style={isSel ? { boxShadow: "inset 2px 0 0 var(--accent)" } : undefined}
                            className={`w-full flex items-center gap-2.5 h-10 px-2.5 rounded-[var(--u-r3)] text-[13px] text-left transition-colors cursor-pointer ${
                              isSel ? "bg-[var(--u-fill-2)] text-[var(--ink)]" : "text-[var(--ink)] hover:bg-[var(--u-fill)]"
                            }`}
                          >
                            <span className="w-7 h-7 rounded-[7px] bg-[var(--bg)] border border-[var(--u-line)] flex items-center justify-center shrink-0 text-[var(--muted)]">
                              <Folder className="w-3.5 h-3.5" />
                            </span>
                            <span className="flex-1 truncate font-medium">{project.name}</span>
                            <span className="text-[13px] text-[var(--muted)] shrink-0">Project</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer hints */}
        <div className="h-9 px-4 border-t border-[var(--u-line)] flex items-center gap-4 text-[13px] text-[var(--muted)] bg-[var(--u-fill)]">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="ts-kbd">↑</kbd>
            <kbd className="ts-kbd">↓</kbd>
            <span>to move</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="ts-kbd">Enter</kbd>
            <span>to open</span>
          </span>
        </div>
      </div>
    </div>
  );
}
