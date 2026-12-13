import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Columns3,
  Command,
  Home,
  KeyRound,
  ListTodo,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import type { FocusSession, Project, Task, TaskPriority, TaskStatus, User, WorkspaceView } from "../types";
import UserAvatar from "./UserAvatar";
import TaskListView from "./TaskListView";
import KanbanBoardView from "./KanbanBoardView";
import ScheduleView from "./ScheduleView";
import FocusTimerView from "./FocusTimerView";
import AnalyticsView from "./AnalyticsView";
import TaskDetailDrawer from "./TaskDetailDrawer";
import ProfileSettingsModal from "./ProfileSettingsModal";
import CommandSearchModal from "./CommandSearchModal";

interface WorkspaceShellProps {
  user: User;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

const PROJECT_COLORS = ["#e0532f", "#17332a", "#d49b28", "#1b1a16", "#2d5a4a"];

export default function WorkspaceShell({
  user,
  theme,
  onToggleTheme,
  onUserUpdated,
  onLogout,
}: WorkspaceShellProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeView, setActiveView] = useState<WorkspaceView>(user.preferences.defaultView || "list");
  const [activeProjectId, setActiveProjectId] = useState<string | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectColor, setNewProjectColor] = useState(PROJECT_COLORS[0]);

  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
  const [modalTaskTitle, setModalTaskTitle] = useState("");
  const [modalTaskPriority, setModalTaskPriority] = useState<TaskPriority>("medium");
  const [modalTaskProjectId, setModalTaskProjectId] = useState("");
  const [modalTaskDueDate, setModalTaskDueDate] = useState("");

  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    tab: "profile" | "preferences" | "sessions" | "security";
  }>({ open: false, tab: "profile" });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    Promise.all([api.getProjects(), api.getTasks(), api.getFocusSessions()])
      .then(([projData, taskData, sessionData]) => {
        if (!mounted) return;
        setProjects(projData);
        setTasks(taskData);
        setSessions(sessionData);
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : "Failed to load workspace data");
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user.id]);

  // Close account dropdown on outside click
  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [isUserMenuOpen]);

  // Global keyboard shortcuts (Cmd/Ctrl+K for command search, / for filter search, N for new task)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.tagName === "SELECT";
      if (e.key === "Escape") {
        setIsNewTaskModalOpen(false);
        setIsCommandOpen(false);
        setIsUserMenuOpen(false);
        setSelectedTask(null);
        return;
      }
      if (isInput) return;
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (activeView === "list" && quickInputRef.current) {
          quickInputRef.current.focus();
        } else {
          setModalTaskProjectId(activeProjectId !== "all" ? activeProjectId : projects[0]?.id || "");
          setIsNewTaskModalOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeView, activeProjectId, projects]);

  const scopedTasks =
    activeProjectId === "all" ? tasks : tasks.filter((t) => t.projectId === activeProjectId);

  const handleCreateTask = async (payload: {
    title: string;
    priority?: TaskPriority;
    projectId?: string;
    dueDate?: string | null;
    status?: TaskStatus;
  }) => {
    try {
      const created = await api.createTask(payload);
      setTasks((prev) => [created, ...prev]);
      toast.success("Task created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create task");
    }
  };

  const handleUpdateTask = async (id: string, updates: Partial<Task>) => {
    try {
      const updated = await api.updateTask(id, updates);
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setSelectedTask((prev) => (prev?.id === id ? updated : prev));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update task");
    }
  };

  const handleToggleTask = async (task: Task) => {
    const nextCompleted = !task.completed;
    await handleUpdateTask(task.id, {
      completed: nextCompleted,
      status: nextCompleted ? "done" : "todo",
    });
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await api.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast.success("Task deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete task");
    }
  };

  const handleClearCompleted = async () => {
    try {
      const res = await api.clearCompletedTasks();
      setTasks((prev) => prev.filter((t) => !t.completed));
      toast.success(`Cleared ${res.clearedCount} completed tasks`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clear completed tasks");
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    try {
      const created = await api.createProject({ name: trimmed, color: newProjectColor });
      setProjects((prev) => [...prev, created]);
      setNewProjectName("");
      setIsAddingProject(false);
      setActiveProjectId(created.id);
      toast.success(`Project "${created.name}" created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create project");
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await api.deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setTasks((prev) =>
        prev.map((t) => (t.projectId === id ? { ...t, projectId: res.fallbackProjectId } : t))
      );
      if (activeProjectId === id) setActiveProjectId("all");
      toast.success("Project removed; tasks moved to Inbox");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  const handleLogFocusSession = async (payload: {
    taskId: string | null;
    taskTitle: string;
    minutes: number;
  }) => {
    try {
      const created = await api.logFocusSession(payload);
      setSessions((prev) => [created, ...prev]);
      toast.success(`Logged ${payload.minutes}m focus session`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log focus session");
    }
  };

  const handleStartFocusOnTask = (task: Task) => {
    setFocusTaskId(task.id);
    setActiveView("focus");
  };

  const handleModalCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTaskTitle.trim()) return;
    await handleCreateTask({
      title: modalTaskTitle.trim(),
      priority: modalTaskPriority,
      projectId: modalTaskProjectId || projects[0]?.id,
      dueDate: modalTaskDueDate || null,
    });
    setModalTaskTitle("");
    setModalTaskDueDate("");
    setIsNewTaskModalOpen(false);
  };

  const today = new Date().toISOString().slice(0, 10);
  const totalScoped = scopedTasks.length;
  const completedCount = scopedTasks.filter((t) => t.completed).length;
  const activeCount = totalScoped - completedCount;
  const dueAttentionCount = scopedTasks.filter((t) => !t.completed && t.dueDate && t.dueDate <= today).length;
  const completionRate = totalScoped > 0 ? Math.round((completedCount / totalScoped) * 100) : 0;
  const dueAttentionPct = totalScoped > 0 ? Math.round((dueAttentionCount / totalScoped) * 100) : 0;
  const totalFocusMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);

  const completedRatioPct = totalScoped > 0 ? (completedCount / totalScoped) * 100 : 0;
  const overdueRatioPct = totalScoped > 0 ? (dueAttentionCount / totalScoped) * 100 : 0;
  const remainingActivePct = Math.max(0, 100 - completedRatioPct - overdueRatioPct);

  const activeProjectName =
    activeProjectId === "all"
      ? "All Projects"
      : projects.find((p) => p.id === activeProjectId)?.name || "Project";

  const viewTitleMap: Record<WorkspaceView, string> = {
    list: activeProjectName,
    board: "Kanban Board",
    schedule: "Schedule",
    focus: "Focus Timer",
    analytics: "Analytics",
  };

  const viewSubtitleMap: Record<WorkspaceView, string> = {
    list: "Inspect active deliverables, adjust priorities and due dates, and check off completed milestones.",
    board: "Move deliverables smoothly from queue to active execution and verified completion.",
    schedule: "Plan upcoming deadlines across the month grid and triage overdue or due-today tasks.",
    focus: "Run structured deep-work intervals linked directly to active workspace tasks.",
    analytics: "Review 7-day completion velocity, priority distribution, and workload across projects.",
  };

  const navItems: { id: WorkspaceView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "list", label: "Tasks", icon: ListTodo },
    { id: "board", label: "Board", icon: Columns3 },
    { id: "schedule", label: "Schedule", icon: CalendarDays },
    { id: "focus", label: "Focus Timer", icon: Timer },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[var(--card-bg)] border-r border-[var(--u-line)]">
      <div className="p-4 space-y-6 overflow-y-auto">
        {/* Brand */}
        <div className="px-2 py-1 flex items-center justify-between">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <CheckSquare className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <span className="text-[17px] font-bold tracking-tight font-[var(--font-display)] text-[var(--ink)]">
              Taskify Flow
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-[var(--u-r3)] text-[var(--muted)] hover:bg-[var(--u-fill)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Overview Anchor */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setActiveProjectId("all");
              setActiveView("list");
              setIsSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-[var(--u-r3)] text-[14px] transition-colors cursor-pointer ${
              activeView === "list" && activeProjectId === "all"
                ? "bg-[var(--surface)] border border-[var(--u-line-2)] font-medium text-[var(--ink)]"
                : "border border-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)]"
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Home className="w-4 h-4 shrink-0" />
              <span className="truncate">Home</span>
            </span>
            <span className="text-[12px] font-mono tabular-nums text-[var(--muted)]">
              {tasks.filter((t) => !t.completed).length}
            </span>
          </button>
        </div>

        {/* Projects Group */}
        <div className="space-y-1">
          <div className="px-2 pb-1 flex items-center justify-between">
            <p className="text-[12px] font-medium text-[var(--muted)]">Projects</p>
            <button
              type="button"
              onClick={() => setIsAddingProject((prev) => !prev)}
              aria-label="Create new project"
              className="p-1 rounded text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {isAddingProject && (
            <form
              onSubmit={handleCreateProject}
              className="p-2.5 mb-2 rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--surface)] space-y-2"
            >
              <input
                type="text"
                autoFocus
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Project name..."
                className="w-full h-9 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {PROJECT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewProjectColor(color)}
                      aria-label={`Select color ${color}`}
                      style={{ backgroundColor: color }}
                      className={`w-4 h-4 rounded-sm cursor-pointer ${
                        newProjectColor === color ? "ring-2 ring-offset-1 ring-[var(--ink)]" : ""
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {projects.map((project) => {
            const count = tasks.filter((t) => t.projectId === project.id && !t.completed).length;
            const isInbox = project.id.startsWith("proj_inbox_");
            const active = activeProjectId === project.id;
            return (
              <div key={project.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(project.id);
                    if (activeView !== "list" && activeView !== "board" && activeView !== "schedule") {
                      setActiveView("list");
                    }
                    setIsSidebarOpen(false);
                  }}
                  className={`flex-1 min-w-0 flex items-center justify-between px-3 py-2 rounded-[var(--u-r3)] text-[14px] transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--surface)] border border-[var(--u-line-2)] font-medium text-[var(--ink)]"
                      : "border border-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: project.color }}
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                    />
                    <span className="truncate">{project.name}</span>
                  </span>
                  <span className="text-[12px] font-mono tabular-nums text-[var(--muted)]">{count}</span>
                </button>
                {!isInbox && (
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(project.id)}
                    aria-label={`Delete ${project.name}`}
                    className="p-1.5 rounded text-[var(--muted)] hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Workspace Views Group */}
        <div className="space-y-1 pt-2 border-t border-[var(--u-line)]">
          <p className="px-2 pb-1 text-[12px] font-medium text-[var(--muted)]">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setIsSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--u-r3)] text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[var(--u-tint)] text-[var(--accent-text)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar Bottom Anchor */}
      <div className="p-3 border-t border-[var(--u-line)]">
        <button
          type="button"
          onClick={() => {
            setSettingsModal({ open: true, tab: "preferences" });
            setIsSidebarOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--u-r3)] text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Workspace settings</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setIsSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Search + Account Dropdown) */}
        <header className="sticky top-0 z-30 h-16 ts-header border-b border-[var(--u-line)] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[var(--ink)]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="w-full h-9 pl-9 pr-9 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              <kbd className="ts-kbd absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">/</kbd>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              aria-label="Open command search (Cmd+K)"
              title="Quick jump (⌘K)"
              className="w-9 h-9 inline-flex items-center justify-center rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
            >
              <Command className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="w-9 h-9 inline-flex items-center justify-center rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Account Menu Popover */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                className="h-9 pl-1.5 pr-2.5 inline-flex items-center gap-2 rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
              >
                <UserAvatar
                  name={user.name}
                  avatar={user.avatar}
                  sizeClass="w-6 h-6 text-[11px]"
                  shapeClass="rounded-[6px]"
                />
                <span className="hidden sm:inline text-[13px] font-medium text-[var(--ink)] max-w-[120px] truncate">
                  {user.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--muted)]" />
              </button>

              {isUserMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 ts-panel p-1.5 z-50"
                  style={{ boxShadow: "var(--u-shadow)" }}
                >
                  <div className="px-2.5 py-2 flex items-center gap-2.5">
                    <UserAvatar
                      name={user.name}
                      avatar={user.avatar}
                      sizeClass="w-7 h-7 text-[11px]"
                      shapeClass="rounded-[6px]"
                    />
                    <span className="text-[14px] font-semibold text-[var(--ink)] truncate">{user.name}</span>
                  </div>

                  <div className="my-1 border-t border-[var(--u-line)]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setSettingsModal({ open: true, tab: "profile" });
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-[var(--muted)]" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setSettingsModal({ open: true, tab: "preferences" });
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[var(--muted)]" />
                    <span>Preferences & Export</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setSettingsModal({ open: true, tab: "sessions" });
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <Monitor className="w-4 h-4 text-[var(--muted)]" />
                    <span>Active sessions</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setSettingsModal({ open: true, tab: "security" });
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-[var(--muted)]" />
                    <span>Security</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleTheme();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === "dark" ? (
                        <Sun className="w-4 h-4 text-[var(--muted)]" />
                      ) : (
                        <Moon className="w-4 h-4 text-[var(--muted)]" />
                      )}
                      <span>Appearance</span>
                    </span>
                    <span className="text-[12px] text-[var(--muted)] capitalize">{theme}</span>
                  </button>

                  <div className="my-1 border-t border-[var(--u-line)]" />

                  <div className="px-2.5 py-1.5 flex items-center gap-2 text-[12px] text-[var(--muted)]">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--u-r3)] text-[13px] text-[var(--ink)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--u-fill)] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-[var(--muted)]" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {/* Page Header Block matching reference hierarchy */}
          <div className="pb-6 border-b border-[var(--u-line)]">
            <p className="text-[13px] font-medium text-[var(--muted)]">
              {activeView === "list" ? "Workspace" : `${activeProjectName}`}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-tight text-[var(--ink)]">
                {viewTitleMap[activeView]}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setModalTaskProjectId(activeProjectId !== "all" ? activeProjectId : projects[0]?.id || "");
                  setIsNewTaskModalOpen(true);
                }}
                className="h-10 inline-flex items-center gap-1.5 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New task</span>
              </button>
            </div>
            <p className="mt-2 text-[14px] text-[var(--muted)] max-w-2xl leading-relaxed">
              {viewSubtitleMap[activeView]}
            </p>
          </div>

          {isLoading ? (
            <div className="pt-6">
              <div className="ts-panel p-6 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-11 rounded-[var(--u-r3)] bg-[var(--u-fill-2)] animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <div className="pt-6">
              {activeView === "list" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                  {/* Left Primary Column */}
                  <div className="xl:col-span-8 space-y-8 min-w-0">
                    {/* Projects Summary Table (when viewing All Projects) */}
                    {activeProjectId === "all" && projects.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-4">
                          <h2 className="text-[19px] font-semibold text-[var(--ink)]">Projects</h2>
                          <button
                            type="button"
                            onClick={() => setIsAddingProject((prev) => !prev)}
                            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New</span>
                          </button>
                        </div>

                        <div className="ts-panel overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                              <thead>
                                <tr className="border-b border-[var(--u-line)] text-[var(--muted)]">
                                  <th className="px-4 py-2.5 font-medium">Name</th>
                                  <th className="px-4 py-2.5 font-medium text-right">Active</th>
                                  <th className="px-4 py-2.5 font-medium text-right">Completion</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-dashed divide-[var(--u-line-2)]">
                                {projects.map((project) => {
                                  const projTasks = tasks.filter((t) => t.projectId === project.id);
                                  const done = projTasks.filter((t) => t.completed).length;
                                  const active = projTasks.length - done;
                                  const pct =
                                    projTasks.length > 0 ? Math.round((done / projTasks.length) * 100) : 0;
                                  return (
                                    <tr
                                      key={project.id}
                                      onClick={() => setActiveProjectId(project.id)}
                                      className="hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
                                    >
                                      <td className="px-4 py-3 font-medium text-[var(--ink)]">{project.name}</td>
                                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--muted)]">
                                        {active}
                                      </td>
                                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--ink)]">
                                        {pct}%
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Task Checklist & Filter Toolbar */}
                    <TaskListView
                      tasks={scopedTasks}
                      projects={projects}
                      activeProjectId={activeProjectId}
                      searchQuery={searchQuery}
                      onCreateTask={(payload) => handleCreateTask(payload)}
                      onToggleTask={handleToggleTask}
                      onSelectTask={(t) => setSelectedTask(t)}
                      onDeleteTask={handleDeleteTask}
                      onClearCompleted={handleClearCompleted}
                      onStartFocus={handleStartFocusOnTask}
                      quickInputRef={quickInputRef}
                    />
                  </div>

                  {/* Right Performance Rail */}
                  <aside className="xl:col-span-4 space-y-4">
                    <h2 className="text-[19px] font-semibold text-[var(--ink)]">Performance</h2>

                    <div className="ts-panel p-5 space-y-4">
                      <p className="text-[13px] font-medium text-[var(--muted)]">Completion rate</p>
                      <p className="text-[32px] font-mono font-semibold tabular-nums text-[var(--ink)] leading-none">
                        {completionRate}%
                      </p>
                      <div className="h-2 w-full rounded-full bg-[var(--u-fill-2)] overflow-hidden">
                        <div
                          style={{ width: `${completionRate}%` }}
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                        />
                      </div>
                    </div>

                    <div className="ts-panel p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-[var(--muted)]">Task volume</p>
                        <button
                          type="button"
                          onClick={() => setActiveView("analytics")}
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[32px] font-mono font-semibold tabular-nums text-[var(--ink)] leading-none">
                          {totalScoped}
                        </p>
                        <span className="text-[12px] font-mono tabular-nums text-[var(--muted)]">
                          {totalFocusMinutes}m focus
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--u-fill-2)] overflow-hidden flex gap-0.5">
                        {completedRatioPct > 0 && (
                          <div
                            style={{ width: `${completedRatioPct}%` }}
                            className="h-full bg-emerald-600 dark:bg-emerald-400"
                          />
                        )}
                        {remainingActivePct > 0 && (
                          <div
                            style={{ width: `${remainingActivePct}%` }}
                            className="h-full bg-[var(--ink)] opacity-35"
                          />
                        )}
                        {overdueRatioPct > 0 && (
                          <div style={{ width: `${overdueRatioPct}%` }} className="h-full bg-[var(--accent)]" />
                        )}
                      </div>
                    </div>

                    <div className="ts-panel p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-[var(--muted)]">Due today or overdue</p>
                        <button
                          type="button"
                          onClick={() => setActiveView("schedule")}
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[32px] font-mono font-semibold tabular-nums text-[var(--ink)] leading-none">
                        {dueAttentionCount}
                      </p>
                      <div className="h-2 w-full rounded-full bg-[var(--u-fill-2)] overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, dueAttentionPct)}%` }}
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                        />
                      </div>
                    </div>
                  </aside>
                </div>
              )}

              {activeView === "board" && (
                <KanbanBoardView
                  tasks={scopedTasks}
                  projects={projects}
                  activeProjectId={activeProjectId}
                  searchQuery={searchQuery}
                  onMoveStatus={(taskId, status) =>
                    handleUpdateTask(taskId, { status, completed: status === "done" })
                  }
                  onCreateTaskInStatus={(title, status, projectId) =>
                    handleCreateTask({ title, status, projectId })
                  }
                  onSelectTask={(t) => setSelectedTask(t)}
                />
              )}

              {activeView === "schedule" && (
                <ScheduleView
                  tasks={scopedTasks}
                  projects={projects}
                  searchQuery={searchQuery}
                  onToggleTask={handleToggleTask}
                  onReschedule={(taskId, dueDate) => handleUpdateTask(taskId, { dueDate })}
                  onSelectTask={(t) => setSelectedTask(t)}
                />
              )}

              {activeView === "focus" && (
                <FocusTimerView
                  tasks={tasks}
                  sessions={sessions}
                  initialTaskId={focusTaskId}
                  defaultDurationMinutes={user.preferences.focusDurationMinutes || 25}
                  onLogSession={handleLogFocusSession}
                />
              )}

              {activeView === "analytics" && (
                <AnalyticsView tasks={tasks} projects={projects} sessions={sessions} />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Command Search Palette */}
      <CommandSearchModal
        isOpen={isCommandOpen}
        tasks={tasks}
        projects={projects}
        onClose={() => setIsCommandOpen(false)}
        onSelectTask={(t) => setSelectedTask(t)}
        onSelectProject={(projId) => {
          setActiveProjectId(projId);
          setActiveView("list");
        }}
      />

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        projects={projects}
        onClose={() => setSelectedTask(null)}
        onUpdate={handleUpdateTask}
        onDelete={handleDeleteTask}
        onStartFocus={handleStartFocusOnTask}
      />

      {/* Profile & Settings Modal */}
      <ProfileSettingsModal
        isOpen={settingsModal.open}
        initialTab={settingsModal.tab}
        user={user}
        tasks={tasks}
        onClose={() => setSettingsModal((prev) => ({ ...prev, open: false }))}
        onUserUpdated={onUserUpdated}
        onLogout={onLogout}
      />

      {/* New Task Modal */}
      {isNewTaskModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          onClick={() => setIsNewTaskModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleModalCreateTask}
            className="w-full max-w-md ts-panel p-6 space-y-4"
            style={{ boxShadow: "var(--u-shadow)" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">Create task</h2>
              <button
                type="button"
                onClick={() => setIsNewTaskModalOpen(false)}
                className="p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--muted)]">Task title</label>
              <input
                type="text"
                autoFocus
                required
                value={modalTaskTitle}
                onChange={(e) => setModalTaskTitle(e.target.value)}
                placeholder="What needs to be accomplished?"
                className="w-full h-10 px-3 text-[14px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[var(--muted)]">Project</label>
                <select
                  value={modalTaskProjectId || projects[0]?.id || ""}
                  onChange={(e) => setModalTaskProjectId(e.target.value)}
                  className="w-full h-10 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[var(--muted)]">Priority</label>
                <select
                  value={modalTaskPriority}
                  onChange={(e) => setModalTaskPriority(e.target.value as TaskPriority)}
                  className="w-full h-10 px-2.5 text-[13px] rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[var(--muted)]">Due date</label>
                <input
                  type="date"
                  value={modalTaskDueDate}
                  onChange={(e) => setModalTaskDueDate(e.target.value)}
                  className="w-full h-10 px-2.5 text-[13px] font-mono tabular-nums rounded-[var(--u-r3)] border border-[var(--u-line-2)] bg-[var(--bg)] text-[var(--ink)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsNewTaskModalOpen(false)}
                className="h-10 px-4 rounded-[var(--u-r3)] border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-[var(--u-r3)] bg-[var(--accent)] text-[var(--accent-ink)] text-[13px] font-medium cursor-pointer"
              >
                Create task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
