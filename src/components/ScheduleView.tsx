import React, { useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import type { Project, Task } from "../types";

interface ScheduleViewProps {
  tasks: Task[];
  projects: Project[];
  searchQuery: string;
  onToggleTask: (task: Task) => Promise<void>;
  onReschedule: (taskId: string, dueDate: string | null) => Promise<void>;
  onSelectTask: (task: Task) => void;
}

export default function ScheduleView({
  tasks,
  projects,
  searchQuery,
  onToggleTask,
  onReschedule,
  onSelectTask,
}: ScheduleViewProps) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const nextWeek = new Date(now + 7 * 86400000).toISOString().slice(0, 10);
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const initialDate = new Date(now);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const activeTasks = tasks
    .filter((t) => !t.completed)
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      return t.title.toLowerCase().includes(searchQuery.toLowerCase());
    });

  // Build month grid (Monday start, matching taste-skill ui-calendar)
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const calendarCells: Array<{ day: number; iso: string | null; isOut: boolean }> = [];
  for (let i = startOffset - 1; i >= 0; i--) {
    calendarCells.push({ day: prevMonthDays - i, iso: null, isOut: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    calendarCells.push({ day: d, iso, isOut: false });
  }
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push({ day: calendarCells.length - (startOffset + daysInMonth) + 1, iso: null, isOut: true });
  }

  const dueDateSet = new Set(activeTasks.map((t) => t.dueDate).filter(Boolean));
  const monthLabel = firstOfMonth.toLocaleDateString(undefined, { month: "long" });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const overdue = activeTasks.filter((t) => t.dueDate && t.dueDate < today);
  const dueToday = activeTasks.filter((t) => t.dueDate === today);
  const upcoming = activeTasks
    .filter((t) => t.dueDate && t.dueDate > today)
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
  const unscheduled = activeTasks.filter((t) => !t.dueDate);

  const selectedDayTasks = selectedDate ? activeTasks.filter((t) => t.dueDate === selectedDate) : [];

  const sections = selectedDate
    ? [{ id: "selected", title: `Scheduled for ${selectedDate}`, items: selectedDayTasks, tone: "text-[var(--accent-text)]" }]
    : [
        { id: "overdue", title: "Overdue", items: overdue, tone: "text-red-600 dark:text-red-400" },
        { id: "today", title: "Due Today", items: dueToday, tone: "text-[var(--accent-text)]" },
        { id: "upcoming", title: "Upcoming", items: upcoming, tone: "text-[var(--ink)]" },
        { id: "unscheduled", title: "Unscheduled", items: unscheduled, tone: "text-[var(--muted)]" },
      ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Taste-Skill Month Calendar Widget */}
      <aside className="lg:col-span-5 ts-panel overflow-hidden">
        <div className="h-[52px] px-5 flex items-center justify-between gap-2">
          <div className="text-[14px] font-medium text-[var(--ink)]">
            {monthLabel} <span className="text-[var(--muted)] font-normal">{viewYear}</span>
          </div>
          <div className="flex items-center gap-1">
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="px-2.5 py-1 text-[13px] font-medium rounded-[var(--u-r3)] text-[var(--accent-text)] hover:bg-[var(--u-fill)] cursor-pointer mr-1"
              >
                All dates
              </button>
            )}
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-7 h-7 grid place-items-center rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-7 h-7 grid place-items-center rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Day of Week Header */}
        <div className="grid grid-cols-7 px-4 text-center">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <span key={d} className="h-6 text-[13px] font-medium leading-6 text-[var(--muted)]">
              {d}
            </span>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-y-1 px-4 pb-4 pt-1">
          {calendarCells.map((cell, idx) => {
            if (cell.isOut || !cell.iso) {
              return (
                <div key={`out-${idx}`} className="h-9 grid place-items-center text-[13px] text-[var(--u-soft)]">
                  {cell.day}
                </div>
              );
            }
            const isToday = cell.iso === today;
            const isSelected = cell.iso === selectedDate;
            const hasDue = dueDateSet.has(cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(isSelected ? null : cell.iso)}
                className="h-9 grid place-items-center cursor-pointer"
              >
                <span
                  className={`relative w-8 h-8 rounded-full grid place-items-center text-[13px] font-mono tabular-nums transition-colors ${
                    isSelected
                      ? "bg-[var(--ink)] text-[var(--bg)] font-semibold"
                      : hasDue
                      ? "ring-1 ring-inset ring-[var(--accent)] text-[var(--accent-text)] font-semibold hover:bg-[var(--u-fill)]"
                      : "text-[var(--ink)] hover:bg-[var(--u-fill)]"
                  }`}
                >
                  {cell.day}
                  {isToday && (
                    <span
                      className={`absolute bottom-1 w-1 h-1 rounded-full ${
                        isSelected ? "bg-[var(--bg)]" : "bg-[var(--muted)]"
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Upcoming Dated Events Strip (ui-cal__events) */}
        <div className="border-t border-[var(--u-line)] bg-[var(--u-fill)] p-2 space-y-1">
          {upcoming.slice(0, 3).map((task) => {
            const dt = task.dueDate ? new Date(`${task.dueDate}T00:00:00`) : null;
            const dayNum = dt ? dt.getDate() : "--";
            const monShort = dt ? dt.toLocaleDateString(undefined, { month: "short" }) : "";
            const project = projectMap.get(task.projectId);
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelectTask(task)}
                className="w-full flex items-center gap-3 p-2 rounded-[var(--u-r2)] hover:bg-[var(--bg)] transition-colors text-left cursor-pointer"
              >
                <span className="w-10 h-10 rounded-[var(--u-r3)] bg-[var(--bg)] border border-[var(--u-line)] grid place-items-center shrink-0 leading-none">
                  <span className="text-[14px] font-semibold font-mono tabular-nums text-[var(--ink)]">{dayNum}</span>
                  <span className="text-[11px] font-medium text-[var(--muted)] -mt-1">{monShort}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--ink)] truncate">{task.title}</span>
                  <span className="block text-[13px] text-[var(--muted)] truncate">
                    {project?.name || "Inbox"}
                  </span>
                </span>
              </button>
            );
          })}
          {upcoming.length === 0 && (
            <p className="px-3 py-2 text-[13px] text-[var(--muted)]">No upcoming dated milestones.</p>
          )}
        </div>
      </aside>

      {/* Right: Agenda Sections */}
      <div className="lg:col-span-7 space-y-5">
        {sections.map((section) => (
          <section key={section.id} className="ts-panel overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--u-line)] flex items-center justify-between">
              <h3 className={`text-[14px] font-semibold ${section.tone}`}>{section.title}</h3>
              <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
                {section.items.length}
              </span>
            </div>

            {section.items.length === 0 ? (
              <div className="px-5 py-6 text-[13px] text-[var(--muted)]">
                No tasks in {section.title.toLowerCase()}.
              </div>
            ) : (
              <div className="divide-y divide-dashed divide-[var(--u-line-2)]">
                {section.items.map((task) => {
                  const project = projectMap.get(task.projectId);
                  return (
                    <div
                      key={task.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--u-fill)] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task)}
                          aria-label="Mark completed"
                          className={`ts-check-box mt-0.5 w-[22px] h-[22px] flex items-center justify-center shrink-0 cursor-pointer ${
                            task.completed
                              ? "is-done bg-[var(--accent)] text-[var(--accent-ink)]"
                              : "border-[1.5px] border-[var(--ink)] text-transparent hover:border-[var(--accent)]"
                          }`}
                        >
                          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="text-left min-w-0 cursor-pointer"
                        >
                          <p className="text-[14px] font-medium text-[var(--ink)] truncate">{task.title}</p>
                          <p className="text-[13px] text-[var(--muted)] mt-0.5">
                            <span>{task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
                            {project && <span> · {project.name}</span>}
                            {task.dueDate && (
                              <span className="font-mono tabular-nums">
                                {" · "}
                                <Calendar className="w-3 h-3 inline mr-1" />
                                {task.dueDate}
                              </span>
                            )}
                          </p>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                        {task.dueDate !== today && (
                          <button
                            type="button"
                            onClick={() => onReschedule(task.id, today)}
                            className="px-2.5 py-1 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill-2)] cursor-pointer"
                          >
                            Today
                          </button>
                        )}
                        {task.dueDate !== tomorrow && (
                          <button
                            type="button"
                            onClick={() => onReschedule(task.id, tomorrow)}
                            className="px-2.5 py-1 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill-2)] cursor-pointer"
                          >
                            Tomorrow
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onReschedule(task.id, nextWeek)}
                          className="px-2.5 py-1 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill-2)] cursor-pointer"
                        >
                          +7d
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
