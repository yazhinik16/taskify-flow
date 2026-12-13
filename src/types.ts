/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type WorkspaceView = "list" | "board" | "schedule" | "focus" | "analytics";

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: TaskStatus;
  completed: boolean;
  priority: TaskPriority;
  projectId: string;
  dueDate: string | null;
  tags: string[];
  subtasks: Subtask[];
  estimatedMinutes: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface FocusSession {
  id: string;
  userId: string;
  taskId: string | null;
  taskTitle: string;
  minutes: number;
  completedAt: number;
}

export interface UserPreferences {
  theme: "light" | "dark";
  defaultView: "list" | "board" | "schedule";
  focusDurationMinutes: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  bio: string;
  location: string;
  isGuest?: boolean;
  securityQuestion?: string;
  preferences: UserPreferences;
}

export interface UserSessionInfo {
  id: string;
  deviceLabel: string;
  staySignedIn: boolean;
  createdAt: number;
  lastActiveAt: number;
  isCurrent: boolean;
}
