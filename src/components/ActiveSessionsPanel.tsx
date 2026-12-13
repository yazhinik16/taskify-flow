import React, { useEffect, useState } from "react";
import { LogOut, Monitor, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import type { UserSessionInfo } from "../types";

interface ActiveSessionsPanelProps {
  onSignedOutCurrent: () => void;
}

export default function ActiveSessionsPanel({ onSignedOutCurrent }: ActiveSessionsPanelProps) {
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const loadSessions = async () => {
    setIsLoading(true);
    try {
      const list = await api.getSessions();
      setSessions(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load active sessions");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const currentSession = sessions.find((s) => s.isCurrent);
  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  const handleTogglePersistence = async () => {
    if (!currentSession || isUpdating) return;
    const nextValue = !currentSession.staySignedIn;
    setIsUpdating(true);
    try {
      const updated = await api.updateCurrentSessionPersistence(nextValue);
      setSessions((prev) => prev.map((s) => (s.isCurrent ? updated : s)));
      toast.success(
        nextValue
          ? "Session will stay signed in until you log out"
          : "Session limited to this browser visit"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update session preference");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRevokeSession = async (session: UserSessionInfo) => {
    setIsUpdating(true);
    try {
      const res = await api.revokeSession(session.id);
      if (res.revokedCurrent) {
        onSignedOutCurrent();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      toast.success(`Signed out ${session.deviceLabel}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out session");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRevokeOthers = async () => {
    setIsUpdating(true);
    try {
      const res = await api.revokeOtherSessions();
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      toast.success(`Signed out ${res.revokedCount} other session${res.revokedCount === 1 ? "" : "s"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out other sessions");
    } finally {
      setIsUpdating(false);
    }
  };

  const formatTimestamp = (ts: number) =>
    new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="space-y-5">
      {/* Persistent Sign-In Preference */}
      <div className="p-4 rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--bg)] flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <span>Stay signed in until logout</span>
          </div>
          <p className="text-[13px] text-[var(--muted)] leading-relaxed">
            Keep your account signed in across browser restarts and page reloads until you explicitly click Sign out.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={currentSession?.staySignedIn ?? true}
          aria-label="Stay signed in until logout"
          disabled={isLoading || isUpdating || !currentSession}
          onClick={handleTogglePersistence}
          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 cursor-pointer disabled:opacity-50 ${
            currentSession?.staySignedIn ? "bg-[var(--accent)]" : "bg-[var(--u-fill-3)]"
          }`}
        >
          <span
            className={`block w-4 h-4 rounded-full bg-[var(--accent-ink)] transition-transform ${
              currentSession?.staySignedIn ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Active Sessions List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-[13px] font-semibold text-[var(--ink)]">
            Active sessions ({sessions.length})
          </h3>
          {otherSessionsCount > 0 && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={handleRevokeOthers}
              className="text-[13px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer disabled:opacity-50"
            >
              Sign out other devices
            </button>
          )}
        </div>

        <div className="rounded-[var(--u-r2)] border border-[var(--u-line)] bg-[var(--bg)] overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-2.5">
              {[1, 2].map((row) => (
                <div key={row} className="h-10 rounded-[var(--u-r3)] bg-[var(--u-fill-2)] animate-pulse" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px] text-[var(--muted)]">
              No active sessions recorded.
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--u-line-2)]">
              {sessions.map((session) => (
                <div key={session.id} className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <Monitor className="w-4 h-4 text-[var(--muted)] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--ink)] truncate">
                        {session.deviceLabel}
                      </p>
                      <p className="text-[12px] text-[var(--muted)] mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className={session.isCurrent ? "text-[var(--accent-text)] font-medium" : ""}>
                          {session.isCurrent ? "Current browser" : "Signed in"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {session.staySignedIn ? "Persistent until logout" : "Browser visit only"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Active {formatTimestamp(session.lastActiveAt)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleRevokeSession(session)}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[12px] font-medium text-[var(--ink)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--u-fill)] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
