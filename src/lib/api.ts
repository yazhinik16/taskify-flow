import type { FocusSession, Project, Task, User, UserPreferences, UserSessionInfo } from "../types";

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Requested-With", "TaskifyFlow");

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getProfile: () => request<User>("/api/auth/profile"),
  login: (payload: { email: string; password: string; staySignedIn?: boolean }) =>
    request<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    staySignedIn?: boolean;
    securityQuestion: string;
    securityAnswer: string;
  }) =>
    request<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  startDemo: () =>
    request<{ user: User }>("/api/auth/demo", {
      method: "POST",
    }),
  logout: () =>
    request<{ success: boolean }>("/api/auth/logout", {
      method: "POST",
    }),
  getRecoveryQuestion: (email: string) =>
    request<{ question: string }>("/api/auth/recovery-question", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPasswordWithQuestion: (payload: { email: string; answer: string; newPassword: string }) =>
    request<{ success: boolean }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProfile: (payload: {
    name?: string;
    bio?: string;
    location?: string;
    avatar?: string;
    preferences?: Partial<UserPreferences>;
  }) =>
    request<User>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ success: boolean }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSecurityQuestion: (payload: {
    currentPassword: string;
    securityQuestion: string;
    securityAnswer: string;
  }) =>
    request<{ user: User }>("/api/auth/security-question", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getSessions: () => request<UserSessionInfo[]>("/api/auth/sessions"),
  updateCurrentSessionPersistence: (staySignedIn: boolean) =>
    request<UserSessionInfo>("/api/auth/sessions/current", {
      method: "PATCH",
      body: JSON.stringify({ staySignedIn }),
    }),
  revokeSession: (id: string) =>
    request<{ success: boolean; revokedCurrent: boolean }>(`/api/auth/sessions/${id}`, {
      method: "DELETE",
    }),
  revokeOtherSessions: () =>
    request<{ success: boolean; revokedCount: number }>("/api/auth/sessions/revoke-others", {
      method: "POST",
    }),

  getProjects: () => request<Project[]>("/api/projects"),
  createProject: (payload: { name: string; color: string }) =>
    request<Project>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteProject: (id: string) =>
    request<{ success: boolean; fallbackProjectId: string }>(`/api/projects/${id}`, {
      method: "DELETE",
    }),

  getTasks: () => request<Task[]>("/api/tasks"),
  createTask: (payload: {
    title: string;
    description?: string;
    status?: Task["status"];
    priority?: Task["priority"];
    projectId?: string;
    dueDate?: string | null;
    tags?: string[];
    subtasks?: Task["subtasks"];
    estimatedMinutes?: number;
  }) =>
    request<Task>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (id: string, payload: Partial<Task>) =>
    request<Task>(`/api/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTask: (id: string) =>
    request<{ success: boolean }>(`/api/tasks/${id}`, {
      method: "DELETE",
    }),
  clearCompletedTasks: () =>
    request<{ success: boolean; clearedCount: number }>("/api/tasks/clear-completed", {
      method: "POST",
    }),

  getFocusSessions: () => request<FocusSession[]>("/api/focus-sessions"),
  logFocusSession: (payload: { taskId: string | null; taskTitle: string; minutes: number }) =>
    request<FocusSession>("/api/focus-sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
