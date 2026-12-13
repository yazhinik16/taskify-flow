import React, { useState, useEffect } from "react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import type { FocusSession, Task } from "../types";

interface FocusTimerViewProps {
  tasks: Task[];
  sessions: FocusSession[];
  initialTaskId: string | null;
  defaultDurationMinutes: number;
  onLogSession: (payload: { taskId: string | null; taskTitle: string; minutes: number }) => Promise<void>;
}

type TimerMode = "focus" | "short_break" | "long_break";

export default function FocusTimerView({
  tasks,
  sessions,
  initialTaskId,
  defaultDurationMinutes,
  onLogSession,
}: FocusTimerViewProps) {
  const activeTasks = tasks.filter((t) => !t.completed);
  const [mode, setMode] = useState<TimerMode>("focus");
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTaskId || activeTasks[0]?.id || "");
  const [secondsLeft, setSecondsLeft] = useState(defaultDurationMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);

  const getModeMinutes = (m: TimerMode) => {
    if (m === "short_break") return 5;
    if (m === "long_break") return 15;
    return defaultDurationMinutes;
  };

  useEffect(() => {
    if (initialTaskId) {
      setSelectedTaskId(initialTaskId);
    }
  }, [initialTaskId]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setIsRunning(false);
          if (mode === "focus") {
            const linked = tasks.find((t) => t.id === selectedTaskId);
            onLogSession({
              taskId: linked?.id || null,
              taskTitle: linked?.title || "General deep work",
              minutes: defaultDurationMinutes,
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning, mode, selectedTaskId, tasks, defaultDurationMinutes, onLogSession]);

  const handleModeChange = (nextMode: TimerMode) => {
    setIsRunning(false);
    setMode(nextMode);
    setSecondsLeft(getModeMinutes(nextMode) * 60);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(getModeMinutes(mode) * 60);
  };

  const handleCompleteNow = async () => {
    const totalSeconds = getModeMinutes(mode) * 60;
    const elapsedMinutes = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60)) || getModeMinutes(mode);
    const linked = tasks.find((t) => t.id === selectedTaskId);
    setIsRunning(false);
    setSecondsLeft(getModeMinutes(mode) * 60);
    await onLogSession({
      taskId: linked?.id || null,
      taskTitle: linked?.title || "General deep work",
      minutes: elapsedMinutes,
    });
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const totalMinutesLogged = sessions.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Timer Console */}
      <section className="lg:col-span-7 ts-panel p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--u-line)] rounded-[var(--u-r2)]">
            {(
              [
                { id: "focus", label: `Focus (${defaultDurationMinutes}m)` },
                { id: "short_break", label: "Short Break (5m)" },
                { id: "long_break", label: "Long Break (15m)" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleModeChange(item.id)}
                className={`px-3 py-1.5 text-[13px] font-medium rounded-[var(--u-r3)] transition-colors whitespace-nowrap cursor-pointer ${
                  mode === item.id
                    ? "bg-[var(--bg)] text-[var(--ink)] shadow-sm"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
            Total logged: {totalMinutesLogged}m
          </span>
        </div>

        {/* Readout */}
        <div className="py-10 text-center border-y border-[var(--u-line)]">
          <p className="text-6xl sm:text-7xl font-mono font-semibold tabular-nums tracking-tight text-[var(--ink)]">
            {formattedTime}
          </p>
          <p className="text-[14px] text-[var(--muted)] mt-3">
            {mode === "focus"
              ? tasks.find((t) => t.id === selectedTaskId)?.title || "Select a task below to anchor your session"
              : "Step away from the screen and recharge"}
          </p>
        </div>

        {/* Linked Task Selector */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-[var(--muted)]">Linked task</label>
          <select
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="w-full h-11 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="">General deep work (no specific task)</option>
            {activeTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setIsRunning((prev) => !prev)}
            className="h-11 inline-flex items-center gap-2 px-6 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[14px] font-medium transition-colors cursor-pointer"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isRunning ? "Pause" : "Start session"}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="h-11 inline-flex items-center gap-2 px-5 rounded-full border border-[var(--u-line-2)] text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>

          {mode === "focus" && (
            <button
              type="button"
              onClick={handleCompleteNow}
              className="h-11 inline-flex items-center gap-2 px-5 rounded-full border border-[var(--u-line-2)] text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Log session</span>
            </button>
          )}
        </div>
      </section>

      {/* Recent Focus Log */}
      <section className="lg:col-span-5 ts-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--u-line)] flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-[var(--ink)]">Session history</h3>
          <span className="text-[13px] font-mono tabular-nums text-[var(--muted)]">
            {sessions.length} logged
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[var(--muted)]">
            Completed focus blocks will appear here with duration and task context.
          </div>
        ) : (
          <div className="divide-y divide-dashed divide-[var(--u-line-2)] max-h-[420px] overflow-y-auto">
            {sessions.map((session) => (
              <div key={session.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--ink)] truncate">{session.taskTitle}</p>
                  <p className="text-[13px] font-mono tabular-nums text-[var(--muted)] mt-0.5">
                    {new Date(session.completedAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <span className="text-[13px] font-mono tabular-nums font-medium text-[var(--ink)] shrink-0">
                  {session.minutes}m
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
