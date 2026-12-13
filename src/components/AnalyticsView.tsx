import React from "react";
import type { FocusSession, Project, Task, TaskPriority } from "../types";

interface AnalyticsViewProps {
  tasks: Task[];
  projects: Project[];
  sessions: FocusSession[];
}

const PRIORITY_ITEMS: { key: TaskPriority; label: string; barClass: string }[] = [
  { key: "urgent", label: "Urgent", barClass: "bg-[var(--accent)]" },
  { key: "high", label: "High", barClass: "bg-[var(--butter)]" },
  { key: "medium", label: "Medium", barClass: "bg-[var(--ink)]" },
  { key: "low", label: "Low", barClass: "bg-[var(--muted)] opacity-50" },
];

export default function AnalyticsView({ tasks, projects, sessions }: AnalyticsViewProps) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress").length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const totalFocusMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: "short" });
    const doneCount = tasks.filter(
      (t) => t.completedAt && new Date(t.completedAt).toISOString().slice(0, 10) === iso
    ).length;
    return { iso, label, doneCount };
  });

  const maxDayCount = Math.max(1, ...days.map((d) => d.doneCount));
  const svgW = 400;
  const svgH = 120;
  const barGap = 14;
  const barW = (svgW - barGap * (days.length - 1)) / days.length;

  return (
    <div className="space-y-6">
      {/* Top 4-Card Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ts-panel p-5">
          <p className="text-[13px] font-medium text-[var(--muted)]">Completion rate</p>
          <p className="text-[28px] font-mono font-semibold tabular-nums text-[var(--ink)] mt-2 leading-none">
            {completionRate}%
          </p>
          <p className="text-[13px] text-[var(--muted)] mt-2 font-mono tabular-nums">
            {completedTasks} of {totalTasks} tasks
          </p>
        </div>

        <div className="ts-panel p-5">
          <p className="text-[13px] font-medium text-[var(--muted)]">In progress</p>
          <p className="text-[28px] font-mono font-semibold tabular-nums text-[var(--ink)] mt-2 leading-none">
            {inProgressTasks}
          </p>
          <p className="text-[13px] text-[var(--muted)] mt-2">Active workflow items</p>
        </div>

        <div className="ts-panel p-5">
          <p className="text-[13px] font-medium text-[var(--muted)]">Focus logged</p>
          <p className="text-[28px] font-mono font-semibold tabular-nums text-[var(--ink)] mt-2 leading-none">
            {totalFocusMinutes}m
          </p>
          <p className="text-[13px] text-[var(--muted)] mt-2 font-mono tabular-nums">
            {sessions.length} completed sessions
          </p>
        </div>

        <div className="ts-panel p-5">
          <p className="text-[13px] font-medium text-[var(--muted)]">Projects</p>
          <p className="text-[28px] font-mono font-semibold tabular-nums text-[var(--ink)] mt-2 leading-none">
            {projects.length}
          </p>
          <p className="text-[13px] text-[var(--muted)] mt-2">Active lists</p>
        </div>
      </div>

      {/* Taste-Skill Stat Card + Priority Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Taste-Skill ui-stat SVG bar chart */}
        <section className="lg:col-span-7 ts-panel overflow-hidden">
          <div className="p-5 pb-2">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[13px] font-medium text-[var(--ink)]">Weekly task completions</span>
              <span className="text-[13px] text-[var(--muted)] border border-[var(--u-line-2)] rounded-[7px] px-2.5 py-0.5">
                Last 7 days
              </span>
            </div>
            <div className="flex items-baseline gap-3 mt-2.5">
              <span className="text-[36px] leading-[40px] font-semibold font-mono tabular-nums tracking-[-0.035em] text-[var(--ink)]">
                {days.reduce((sum, d) => sum + d.doneCount, 0)}
              </span>
              <span className="text-[13px] text-[var(--muted)]">tasks completed across 7 days</span>
            </div>
          </div>

          <div className="px-5 pt-3 pb-4">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[132px] overflow-visible" role="img" aria-label="7-day task completion bar chart">
              <g fill="none" stroke="var(--u-line)" strokeWidth="1" strokeDasharray="2 4">
                <line x1="0" y1="20" x2={svgW} y2="20" />
                <line x1="0" y1="53" x2={svgW} y2="53" />
                <line x1="0" y1="86" x2={svgW} y2="86" />
                <line x1="0" y1="119" x2={svgW} y2="119" />
              </g>
              <g>
                {days.map((day, idx) => {
                  const isToday = idx === days.length - 1;
                  const h = day.doneCount > 0 ? Math.max(12, Math.round((day.doneCount / maxDayCount) * 100)) : 4;
                  const x = idx * (barW + barGap);
                  const y = svgH - h;
                  return (
                    <rect
                      key={day.iso}
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx="3"
                      fill={isToday ? "var(--accent)" : "var(--u-fill-3)"}
                    />
                  );
                })}
              </g>
            </svg>
            <div className="flex justify-between mt-2 text-[13px] text-[var(--muted)]">
              {days.map((day) => (
                <span key={day.iso} className="font-mono tabular-nums">
                  {day.label} ({day.doneCount})
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Priority Distribution */}
        <section className="lg:col-span-5 ts-panel p-5 space-y-5">
          <h3 className="text-[14px] font-semibold text-[var(--ink)]">Tasks by priority</h3>
          <div className="space-y-4">
            {PRIORITY_ITEMS.map((item) => {
              const count = tasks.filter((t) => t.priority === item.key).length;
              const pct = totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[var(--ink)]">{item.label}</span>
                    <span className="font-mono tabular-nums text-[var(--muted)]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[var(--u-fill-2)] rounded-full overflow-hidden">
                    <div style={{ width: `${pct}%` }} className={`h-full ${item.barClass}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Project Workload Table */}
      <section className="ts-panel overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--u-line)]">
          <h3 className="text-[14px] font-semibold text-[var(--ink)]">Workload by project</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--u-line)] text-[13px] text-[var(--muted)]">
                <th className="px-6 py-3 font-medium">Project</th>
                <th className="px-6 py-3 font-medium text-right">Active</th>
                <th className="px-6 py-3 font-medium text-right">Completed</th>
                <th className="px-6 py-3 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[var(--u-line-2)]">
              {projects.map((project) => {
                const projectTasks = tasks.filter((t) => t.projectId === project.id);
                const done = projectTasks.filter((t) => t.completed).length;
                const active = projectTasks.length - done;
                return (
                  <tr key={project.id} className="hover:bg-[var(--u-fill)]">
                    <td className="px-6 py-3 font-medium text-[var(--ink)]">{project.name}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-[var(--muted)]">{active}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-[var(--muted)]">{done}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums font-medium text-[var(--ink)]">
                      {projectTasks.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
