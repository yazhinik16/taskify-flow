import React, { useState, useEffect } from "react";
import { Download, KeyRound, Monitor, Settings, User as UserIcon, X } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { CUSTOM_QUESTION_VALUE, DEFAULT_SECURITY_QUESTIONS } from "../constants/securityQuestions";
import type { Task, User, UserPreferences } from "../types";
import ActiveSessionsPanel from "./ActiveSessionsPanel";
import UserAvatar from "./UserAvatar";

interface ProfileSettingsModalProps {
  isOpen: boolean;
  initialTab: "profile" | "preferences" | "sessions" | "security";
  user: User;
  tasks: Task[];
  onClose: () => void;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

export default function ProfileSettingsModal({
  isOpen,
  initialTab,
  user,
  tasks,
  onClose,
  onUserUpdated,
  onLogout,
}: ProfileSettingsModalProps) {
  const [tab, setTab] = useState<"profile" | "preferences" | "sessions" | "security">(initialTab);
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [location, setLocation] = useState(user.location);
  const [avatar, setAvatar] = useState(user.avatar);

  const [themePref, setThemePref] = useState<UserPreferences["theme"]>(user.preferences.theme);
  const [defaultView, setDefaultView] = useState<UserPreferences["defaultView"]>(user.preferences.defaultView);
  const [focusDuration, setFocusDuration] = useState(user.preferences.focusDurationMinutes);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [questionChoice, setQuestionChoice] = useState<string>(DEFAULT_SECURITY_QUESTIONS[0]);
  const [customQuestion, setCustomQuestion] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [recoveryAuthPassword, setRecoveryAuthPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setName(user.name);
    setBio(user.bio);
    setLocation(user.location);
    setAvatar(user.avatar);
    setThemePref(user.preferences.theme);
    setDefaultView(user.preferences.defaultView);
    setFocusDuration(user.preferences.focusDurationMinutes);
    if (user.securityQuestion) {
      const isDefault = (DEFAULT_SECURITY_QUESTIONS as readonly string[]).includes(user.securityQuestion);
      if (isDefault) {
        setQuestionChoice(user.securityQuestion);
        setCustomQuestion("");
      } else {
        setQuestionChoice(CUSTOM_QUESTION_VALUE);
        setCustomQuestion(user.securityQuestion);
      }
    } else {
      setQuestionChoice(DEFAULT_SECURITY_QUESTIONS[0]);
      setCustomQuestion("");
    }
    setSecurityAnswer("");
    setRecoveryAuthPassword("");
  }, [user, isOpen]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      const updated = await api.updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        location: location.trim(),
        avatar: avatar.trim(),
      });
      onUserUpdated(updated);
      toast.success("Profile saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updated = await api.updateProfile({
        preferences: {
          theme: themePref,
          defaultView,
          focusDurationMinutes: focusDuration,
        },
      });
      onUserUpdated(updated);
      toast.success("Preferences updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save preferences");
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Password change failed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSecurityQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedQuestion =
      questionChoice === CUSTOM_QUESTION_VALUE ? customQuestion.trim() : questionChoice;
    if (resolvedQuestion.length < 5) {
      toast.error("Recovery question must be at least 5 characters");
      return;
    }
    if (securityAnswer.trim().length < 2) {
      toast.error("Recovery answer must be at least 2 characters");
      return;
    }
    setIsSaving(true);
    try {
      const { user: updated } = await api.updateSecurityQuestion({
        currentPassword: recoveryAuthPassword,
        securityQuestion: resolvedQuestion,
        securityAnswer: securityAnswer.trim(),
      });
      onUserUpdated(updated);
      setSecurityAnswer("");
      setRecoveryAuthPassword("");
      toast.success("Recovery question saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save recovery question");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taskify-flow-tasks-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Exported tasks as JSON");
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = ["Title", "Status", "Priority", "Due Date", "Tags", "Subtasks"];
    const rows = tasks.map((t) => [
      escapeCsv(t.title),
      escapeCsv(t.status),
      escapeCsv(t.priority),
      escapeCsv(t.dueDate || ""),
      escapeCsv(t.tags.join("; ")),
      escapeCsv(`${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}`),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `taskify-flow-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Exported tasks as CSV");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl ts-panel overflow-hidden"
        style={{ boxShadow: "var(--u-shadow)" }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--u-line)] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[var(--ink)]">Account & workspace settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 border-b border-[var(--u-line)] flex items-center gap-6">
          {(
            [
              { id: "profile", label: "Profile", icon: UserIcon },
              { id: "preferences", label: "Preferences & Export", icon: Settings },
              { id: "sessions", label: "Sessions", icon: Monitor },
              { id: "security", label: "Security", icon: KeyRound },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`pb-3 text-[13px] font-medium flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "border-[var(--accent)] text-[var(--ink)]"
                    : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {tab === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <UserAvatar name={name || user.name} avatar={avatar} sizeClass="w-14 h-14 text-[16px]" />
                <div className="flex-1 space-y-1">
                  <label className="block text-[13px] font-medium text-[var(--muted)]">
                    Avatar image URL (optional)
                  </label>
                  <input
                    type="url"
                    value={avatar}
                    onChange={(e) => setAvatar(e.target.value)}
                    placeholder="https://example.com/avatar.jpg (leave blank for initials)"
                    className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[var(--muted)]">Full name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[var(--muted)]">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City or timezone"
                    className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[var(--muted)]">Email</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line)] bg-[var(--surface)] text-[var(--muted)] cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[var(--muted)]">Bio</label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-10 px-4 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save profile"}
                </button>
              </div>
            </form>
          )}

          {tab === "preferences" && (
            <div className="space-y-6">
              <form onSubmit={handleSavePreferences} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-medium text-[var(--muted)]">Theme</label>
                    <select
                      value={themePref}
                      onChange={(e) => setThemePref(e.target.value as "light" | "dark")}
                      className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-medium text-[var(--muted)]">Default view</label>
                    <select
                      value={defaultView}
                      onChange={(e) => setDefaultView(e.target.value as UserPreferences["defaultView"])}
                      className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                    >
                      <option value="list">List</option>
                      <option value="board">Kanban Board</option>
                      <option value="schedule">Schedule</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-medium text-[var(--muted)]">Focus timer (min)</label>
                    <input
                      type="number"
                      min={5}
                      max={90}
                      step={5}
                      value={focusDuration}
                      onChange={(e) => setFocusDuration(Number(e.target.value))}
                      className="w-full h-10 px-3 text-[13px] font-mono tabular-nums rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="h-10 px-4 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "Saving..." : "Save preferences"}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-[var(--u-line)] space-y-3">
                <h3 className="text-[13px] font-semibold text-[var(--ink)]">Export workspace data</h3>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "sessions" && (
            <ActiveSessionsPanel
              onSignedOutCurrent={() => {
                onClose();
                onLogout();
              }}
            />
          )}

          {tab === "security" && (
            <div className="space-y-6">
              {user.isGuest ? (
                <p className="text-[13px] text-[var(--muted)]">
                  You are signed into a temporary demo workspace. Sign out and create a personal account to set a permanent password and recovery question.
                </p>
              ) : (
                <>
                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <h3 className="text-[14px] font-semibold text-[var(--ink)]">Change password</h3>
                    <div className="space-y-1.5">
                      <label className="block text-[13px] font-medium text-[var(--muted)]">Current password</label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[13px] font-medium text-[var(--muted)]">New password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="h-10 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? "Updating..." : "Update password"}
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleSaveSecurityQuestion}
                    className="pt-5 border-t border-dashed border-[var(--u-line-2)] space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="text-[14px] font-semibold text-[var(--ink)]">
                        Recovery question (Forgot password)
                      </h3>
                      <p className="text-[12px] text-[var(--muted)]">
                        {user.securityQuestion
                          ? `Active question: "${user.securityQuestion}"`
                          : "Choose a system tricky question or write your own to reset a forgotten password."}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[13px] font-medium text-[var(--muted)]">Question</label>
                      <select
                        value={questionChoice}
                        onChange={(e) => setQuestionChoice(e.target.value)}
                        className="w-full h-10 px-3 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                      >
                        {DEFAULT_SECURITY_QUESTIONS.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                        <option value={CUSTOM_QUESTION_VALUE}>Write my own custom tricky question...</option>
                      </select>
                    </div>

                    {questionChoice === CUSTOM_QUESTION_VALUE && (
                      <div className="space-y-1.5">
                        <label className="block text-[13px] font-medium text-[var(--muted)]">
                          Custom tricky question
                        </label>
                        <input
                          type="text"
                          required
                          minLength={5}
                          maxLength={200}
                          value={customQuestion}
                          onChange={(e) => setCustomQuestion(e.target.value)}
                          placeholder="Write your own tricky question..."
                          className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-[13px] font-medium text-[var(--muted)]">Secret answer</label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={securityAnswer}
                          onChange={(e) => setSecurityAnswer(e.target.value)}
                          placeholder="Your secret answer"
                          className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[13px] font-medium text-[var(--muted)]">Current password</label>
                        <input
                          type="password"
                          required
                          value={recoveryAuthPassword}
                          onChange={(e) => setRecoveryAuthPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="h-10 px-4 rounded-full border border-[var(--u-line-2)] text-[var(--ink)] hover:bg-[var(--u-fill)] text-[13px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? "Saving..." : "Save recovery question"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
