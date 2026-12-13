import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import { z } from "zod";
import { createServer as createViteServer } from "vite";
import type { Task, Project, FocusSession, UserPreferences } from "./src/types.ts";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = "taskify_session";
const PERSISTENT_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60; // 400 days (browser cap, slidingly renewed)

const DATA_DIR = path.resolve(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");
const TASKS_FILE = path.join(DATA_DIR, "tasks.json");
const PROJECTS_FILE = path.join(DATA_DIR, "projects.json");
const FOCUS_FILE = path.join(DATA_DIR, "focus_sessions.json");

interface StoredUser {
  id: string;
  name: string;
  email: string;
  password: string;
  avatar: string;
  bio: string;
  location: string;
  isGuest?: boolean;
  securityQuestion?: string;
  securityAnswerHash?: string;
  preferences: UserPreferences;
  createdAt: number;
}

interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  staySignedIn: boolean;
  deviceLabel: string;
  createdAt: number;
  lastActiveAt: number;
}

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
  sessionId?: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonArray<T>(filePath: string): T[] {
  ensureDataDir();
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "[]", "utf-8");
    return [];
  }
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(filePath: string, data: T[]): void {
  ensureDataDir();
  const tempPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tempPath, filePath);
}

function sanitizeUser(user: StoredUser) {
  const { password: _password, securityAnswerHash: _answerHash, ...safeUser } = user;
  return safeUser;
}

function normalizeSecurityAnswer(answer: string): string {
  return answer.trim().toLowerCase().replace(/\s+/g, " ");
}

const recoveryAttempts = new Map<string, { count: number; windowStart: number }>();
const RECOVERY_WINDOW_MS = 15 * 60 * 1000;
const RECOVERY_MAX_ATTEMPTS = 5;

function isRecoveryRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = recoveryAttempts.get(key);
  if (!entry) return false;
  if (now - entry.windowStart > RECOVERY_WINDOW_MS) {
    recoveryAttempts.delete(key);
    return false;
  }
  return entry.count >= RECOVERY_MAX_ATTEMPTS;
}

function recordFailedRecoveryAttempt(key: string): void {
  const now = Date.now();
  const entry = recoveryAttempts.get(key);
  if (!entry || now - entry.windowStart > RECOVERY_WINDOW_MS) {
    recoveryAttempts.set(key, { count: 1, windowStart: now });
  } else {
    recoveryAttempts.set(key, { count: entry.count + 1, windowStart: entry.windowStart });
  }
}

function isSafeUrlOrEmpty(val: string): boolean {
  if (!val) return true;
  if (val.startsWith("/") && !val.startsWith("//")) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function parseDeviceLabel(userAgentHeader: string | undefined): string {
  const ua = (userAgentHeader || "").toLowerCase();
  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("firefox/")
    ? "Firefox"
    : ua.includes("chrome/") || ua.includes("chromium/")
    ? "Chrome"
    : ua.includes("safari/")
    ? "Safari"
    : "Web browser";
  const os = ua.includes("iphone") || ua.includes("ipad")
    ? "iOS"
    : ua.includes("android")
    ? "Android"
    : ua.includes("mac os") || ua.includes("macintosh")
    ? "macOS"
    : ua.includes("windows")
    ? "Windows"
    : ua.includes("linux")
    ? "Linux"
    : "Desktop";
  return `${browser} · ${os}`;
}

function setSessionCookie(req: Request, res: Response, token: string, staySignedIn = true): void {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [`${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`, "Path=/", "HttpOnly"];
  if (staySignedIn) {
    parts.push(`Max-Age=${PERSISTENT_COOKIE_MAX_AGE_SECONDS}`);
  }
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

function createPersistentSession(req: Request, res: Response, userId: string, staySignedIn = true): StoredSession {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const session: StoredSession = {
    id: `sess_${now}_${crypto.randomBytes(4).toString("hex")}`,
    userId,
    tokenHash: hashSessionToken(rawToken),
    staySignedIn,
    deviceLabel: parseDeviceLabel(req.headers["user-agent"]),
    createdAt: now,
    lastActiveAt: now,
  };
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  sessions.push(session);
  writeJsonArray(SESSIONS_FILE, sessions);
  setSessionCookie(req, res, rawToken, staySignedIn);
  return session;
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
  ];
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

function seedStarterWorkspace(userId: string): { projects: Project[]; tasks: Task[]; focusSessions: FocusSession[] } {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const inThreeDays = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
  const yesterday = new Date(now - 86400000).toISOString().slice(0, 10);

  const projects: Project[] = [
    { id: `proj_inbox_${userId}`, userId, name: "Inbox", color: "#5c574d", createdAt: now },
    { id: `proj_product_${userId}`, userId, name: "Product Launch", color: "#e0532f", createdAt: now },
    { id: `proj_design_${userId}`, userId, name: "Design System", color: "#17332a", createdAt: now },
    { id: `proj_personal_${userId}`, userId, name: "Personal", color: "#2d5a4a", createdAt: now },
  ];

  const tasks: Task[] = [
    {
      id: `task_${now}_1`,
      userId,
      title: "Finalize Q4 release checklist and QA sign-off",
      description: "Verify authentication edge cases, keyboard shortcuts, and mobile navigation drawer before shipping.",
      status: "in_progress",
      completed: false,
      priority: "urgent",
      projectId: projects[1].id,
      dueDate: today,
      tags: ["release", "qa"],
      subtasks: [
        { id: "sub_1", title: "Audit keyboard focus rings", done: true },
        { id: "sub_2", title: "Verify dark mode contrast across cards", done: false },
        { id: "sub_3", title: "Export release notes summary", done: false },
      ],
      estimatedMinutes: 50,
      createdAt: now - 7200000,
      updatedAt: now - 1800000,
      completedAt: null,
    },
    {
      id: `task_${now}_2`,
      userId,
      title: "Refine typography scale and tabular metric alignment",
      description: "Ensure all dashboard counters and focus timer displays use JetBrains Mono with tabular numerals.",
      status: "todo",
      completed: false,
      priority: "high",
      projectId: projects[2].id,
      dueDate: tomorrow,
      tags: ["typography", "ui"],
      subtasks: [
        { id: "sub_4", title: "Check table column alignment", done: false },
        { id: "sub_5", title: "Verify light/dark token pairs", done: false },
      ],
      estimatedMinutes: 30,
      createdAt: now - 5400000,
      updatedAt: now - 5400000,
      completedAt: null,
    },
    {
      id: `task_${now}_3`,
      userId,
      title: "Draft sprint retro notes for engineering sync",
      description: "Summarize velocity wins, blockers cleared, and focus hours logged this week.",
      status: "todo",
      completed: false,
      priority: "medium",
      projectId: projects[1].id,
      dueDate: inThreeDays,
      tags: ["team", "planning"],
      subtasks: [],
      estimatedMinutes: 25,
      createdAt: now - 3600000,
      updatedAt: now - 3600000,
      completedAt: null,
    },
    {
      id: `task_${now}_4`,
      userId,
      title: "Book annual health checkup and renew gym pass",
      description: "Morning slot preferred before 9:30 AM.",
      status: "todo",
      completed: false,
      priority: "low",
      projectId: projects[3].id,
      dueDate: yesterday,
      tags: ["errands"],
      subtasks: [],
      estimatedMinutes: 15,
      createdAt: now - 90000000,
      updatedAt: now - 90000000,
      completedAt: null,
    },
    {
      id: `task_${now}_5`,
      userId,
      title: "Configure workspace keyboard shortcuts and quick-add",
      description: "Press N to create a task or / to search instantly from anywhere in the workspace.",
      status: "done",
      completed: true,
      priority: "medium",
      projectId: projects[0].id,
      dueDate: today,
      tags: ["onboarding"],
      subtasks: [
        { id: "sub_6", title: "Try switching between List and Board views", done: true },
      ],
      estimatedMinutes: 15,
      createdAt: now - 14400000,
      updatedAt: now - 3600000,
      completedAt: now - 3600000,
    },
  ];

  const focusSessions: FocusSession[] = [
    {
      id: `focus_${now}_1`,
      userId,
      taskId: tasks[0].id,
      taskTitle: tasks[0].title,
      minutes: 25,
      completedAt: now - 3600000,
    },
    {
      id: `focus_${now}_2`,
      userId,
      taskId: tasks[4].id,
      taskTitle: tasks[4].title,
      minutes: 25,
      completedAt: now - 86400000,
    },
  ];

  return { projects, tasks, focusSessions };
}

app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

function verifyCsrfOnMutations(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }
  if (req.path.startsWith("/api/")) {
    const requestedWith = req.headers["x-requested-with"];
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    let sameOrigin = false;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        sameOrigin = originHost === host;
      } catch {
        sameOrigin = false;
      }
    }
    if (requestedWith !== "TaskifyFlow" && !sameOrigin) {
      res.status(403).json({ error: "Invalid request origin" });
      return;
    }
  }
  next();
}

app.use(verifyCsrfOnMutations);

function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const tokenHash = hashSessionToken(token);
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const sessionIdx = sessions.findIndex((s) => s.tokenHash === tokenHash);
  if (sessionIdx === -1) {
    res.status(401).json({ error: "Session signed out or invalid" });
    return;
  }

  const session = sessions[sessionIdx];
  const users = readJsonArray<StoredUser>(USERS_FILE);
  const user = users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: "Account not found" });
    return;
  }

  const now = Date.now();
  if (now - session.lastActiveAt > 60_000) {
    sessions[sessionIdx] = { ...session, lastActiveAt: now };
    writeJsonArray(SESSIONS_FILE, sessions);
    if (session.staySignedIn && cookieToken) {
      setSessionCookie(req, res, cookieToken, true);
    }
  }

  req.user = { id: user.id, email: user.email };
  req.sessionId = session.id;
  next();
}

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Invalid email address").max(160),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  staySignedIn: z.boolean().optional().default(true),
  securityQuestion: z.string().trim().min(5, "Recovery question must be at least 5 characters").max(200),
  securityAnswer: z.string().trim().min(2, "Recovery answer must be at least 2 characters").max(120),
});

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  staySignedIn: z.boolean().optional().default(true),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(160).optional(),
  location: z.string().trim().max(80).optional(),
  avatar: z.string().trim().max(500).refine(isSafeUrlOrEmpty, "Invalid avatar URL").optional(),
  preferences: z
    .object({
      theme: z.enum(["light", "dark"]).optional(),
      defaultView: z.enum(["list", "board", "schedule"]).optional(),
      focusDurationMinutes: z.number().int().min(5).max(90).optional(),
    })
    .optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(128),
});

const subtaskSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
});

const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(240),
  description: z.string().trim().max(2000).optional().default(""),
  status: z.enum(["todo", "in_progress", "done"]).optional().default("todo"),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
  projectId: z.string().trim().min(1).max(100).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
  subtasks: z.array(subtaskSchema).max(30).optional().default([]),
  estimatedMinutes: z.number().int().min(5).max(480).optional().default(25),
});

const taskUpdateSchema = taskCreateSchema.partial().extend({
  completed: z.boolean().optional(),
});

const projectCreateSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#e11d48"),
});

const focusSessionSchema = z.object({
  taskId: z.string().nullable().optional().default(null),
  taskTitle: z.string().trim().min(1).max(240),
  minutes: z.number().int().min(1).max(180),
});

// --- API Routes ---

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
    return;
  }

  const { name, email, password, staySignedIn, securityQuestion, securityAnswer } = parsed.data;
  const emailLower = email.toLowerCase();
  const users = readJsonArray<StoredUser>(USERS_FILE);

  if (users.some((u) => u.email === emailLower)) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const securityAnswerHash = await bcrypt.hash(normalizeSecurityAnswer(securityAnswer), 10);
  const userId = `user_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const newUser: StoredUser = {
    id: userId,
    name,
    email: emailLower,
    password: hashedPassword,
    avatar: "",
    bio: "",
    location: "",
    securityQuestion: securityQuestion.trim(),
    securityAnswerHash,
    preferences: {
      theme: "light",
      defaultView: "list",
      focusDurationMinutes: 25,
    },
    createdAt: Date.now(),
  };

  users.push(newUser);
  writeJsonArray(USERS_FILE, users);

  const inboxProject: Project = {
    id: `proj_inbox_${userId}`,
    userId,
    name: "Inbox",
    color: "#5c574d",
    createdAt: Date.now(),
  };
  const allProjects = readJsonArray<Project>(PROJECTS_FILE);
  writeJsonArray(PROJECTS_FILE, [...allProjects, inboxProject]);

  createPersistentSession(req, res, newUser.id, staySignedIn);
  res.status(201).json({ user: sanitizeUser(newUser) });
});

app.post("/api/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials" });
    return;
  }

  const emailLower = parsed.data.email.toLowerCase();
  const users = readJsonArray<StoredUser>(USERS_FILE);
  const user = users.find((u) => u.email === emailLower);

  if (!user) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.password);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  createPersistentSession(req, res, user.id, parsed.data.staySignedIn);
  res.json({ user: sanitizeUser(user) });
});

app.post("/api/auth/demo", async (req, res) => {
  const userId = `guest_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const randomPass = crypto.randomBytes(24).toString("hex");
  const hashedPassword = await bcrypt.hash(randomPass, 10);

  const guestUser: StoredUser = {
    id: userId,
    name: "Alex Morgan",
    email: `workspace-${userId.slice(-6)}@taskifyflow.local`,
    password: hashedPassword,
    avatar: "",
    bio: "Exploring Taskify Flow productivity workspace.",
    location: "San Francisco",
    isGuest: true,
    preferences: {
      theme: "light",
      defaultView: "list",
      focusDurationMinutes: 25,
    },
    createdAt: Date.now(),
  };

  const users = readJsonArray<StoredUser>(USERS_FILE);
  users.push(guestUser);
  writeJsonArray(USERS_FILE, users);

  const seeded = seedStarterWorkspace(userId);
  const allProjects = readJsonArray<Project>(PROJECTS_FILE);
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const allFocus = readJsonArray<FocusSession>(FOCUS_FILE);
  writeJsonArray(PROJECTS_FILE, [...allProjects, ...seeded.projects]);
  writeJsonArray(TASKS_FILE, [...allTasks, ...seeded.tasks]);
  writeJsonArray(FOCUS_FILE, [...allFocus, ...seeded.focusSessions]);

  createPersistentSession(req, res, guestUser.id, true);
  res.status(201).json({ user: sanitizeUser(guestUser) });
});

app.post("/api/auth/logout", (req, res) => {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken) {
    const tokenHash = hashSessionToken(cookieToken);
    const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
    const remaining = sessions.filter((s) => s.tokenHash !== tokenHash);
    if (remaining.length !== sessions.length) {
      writeJsonArray(SESSIONS_FILE, remaining);
    }
  }
  clearSessionCookie(req, res);
  res.json({ success: true });
});

app.get("/api/auth/sessions", authenticateToken, (req: AuthenticatedRequest, res) => {
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const mine = sessions
    .filter((s) => s.userId === req.user!.id)
    .map((s) => ({
      id: s.id,
      deviceLabel: s.deviceLabel,
      staySignedIn: s.staySignedIn,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      isCurrent: s.id === req.sessionId,
    }))
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.lastActiveAt - a.lastActiveAt);

  res.json(mine);
});

app.patch("/api/auth/sessions/current", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = z.object({ staySignedIn: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid session setting" });
    return;
  }

  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const idx = sessions.findIndex((s) => s.id === req.sessionId && s.userId === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  sessions[idx] = {
    ...sessions[idx],
    staySignedIn: parsed.data.staySignedIn,
    lastActiveAt: Date.now(),
  };
  writeJsonArray(SESSIONS_FILE, sessions);

  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken) {
    setSessionCookie(req, res, cookieToken, parsed.data.staySignedIn);
  }

  const updated = sessions[idx];
  res.json({
    id: updated.id,
    deviceLabel: updated.deviceLabel,
    staySignedIn: updated.staySignedIn,
    createdAt: updated.createdAt,
    lastActiveAt: updated.lastActiveAt,
    isCurrent: true,
  });
});

app.post("/api/auth/sessions/revoke-others", authenticateToken, (req: AuthenticatedRequest, res) => {
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const remaining = sessions.filter((s) => s.userId !== req.user!.id || s.id === req.sessionId);
  const revokedCount = sessions.length - remaining.length;
  writeJsonArray(SESSIONS_FILE, remaining);
  res.json({ success: true, revokedCount });
});

app.delete("/api/auth/sessions/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  const targetId = String(req.params.id || "");
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const target = sessions.find((s) => s.id === targetId && s.userId === req.user!.id);
  if (!target) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const remaining = sessions.filter((s) => s.id !== targetId);
  writeJsonArray(SESSIONS_FILE, remaining);
  const revokedCurrent = target.id === req.sessionId;
  if (revokedCurrent) {
    clearSessionCookie(req, res);
  }
  res.json({ success: true, revokedCurrent });
});

app.post("/api/auth/recovery-question", (req, res) => {
  const parsed = z.object({ email: z.string().trim().email("Please enter a valid email address") }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Please enter a valid email address" });
    return;
  }

  const emailLower = parsed.data.email.toLowerCase();
  if (isRecoveryRateLimited(emailLower)) {
    res.status(429).json({ error: "Too many failed recovery attempts. Please wait 15 minutes and try again." });
    return;
  }

  const users = readJsonArray<StoredUser>(USERS_FILE);
  const user = users.find((u) => u.email === emailLower && !u.isGuest);
  if (!user || !user.securityQuestion || !user.securityAnswerHash) {
    res.status(404).json({
      error: "No recovery question is configured for this email address. Sign in and add one under Security settings.",
    });
    return;
  }

  res.json({ question: user.securityQuestion });
});

app.post("/api/auth/reset-password", async (req, res) => {
  const schema = z.object({
    email: z.string().trim().email("Invalid email address"),
    answer: z.string().trim().min(1, "Please enter your recovery answer").max(120),
    newPassword: z.string().min(6, "New password must be at least 6 characters").max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid recovery input" });
    return;
  }

  const emailLower = parsed.data.email.toLowerCase();
  if (isRecoveryRateLimited(emailLower)) {
    res.status(429).json({ error: "Too many failed recovery attempts. Please wait 15 minutes and try again." });
    return;
  }

  const users = readJsonArray<StoredUser>(USERS_FILE);
  const idx = users.findIndex((u) => u.email === emailLower && !u.isGuest);
  if (idx === -1 || !users[idx].securityAnswerHash) {
    recordFailedRecoveryAttempt(emailLower);
    res.status(401).json({ error: "Unable to verify recovery answer" });
    return;
  }

  const isAnswerValid = await bcrypt.compare(
    normalizeSecurityAnswer(parsed.data.answer),
    users[idx].securityAnswerHash!
  );
  if (!isAnswerValid) {
    recordFailedRecoveryAttempt(emailLower);
    res.status(401).json({ error: "Incorrect answer to your recovery question" });
    return;
  }

  recoveryAttempts.delete(emailLower);
  users[idx].password = await bcrypt.hash(parsed.data.newPassword, 10);
  writeJsonArray(USERS_FILE, users);

  // Revoke any older sessions when password is reset
  const sessions = readJsonArray<StoredSession>(SESSIONS_FILE);
  const remainingSessions = sessions.filter((s) => s.userId !== users[idx].id);
  if (remainingSessions.length !== sessions.length) {
    writeJsonArray(SESSIONS_FILE, remainingSessions);
  }

  res.json({ success: true });
});

app.put("/api/auth/security-question", authenticateToken, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    securityQuestion: z.string().trim().min(5, "Recovery question must be at least 5 characters").max(200),
    securityAnswer: z.string().trim().min(2, "Recovery answer must be at least 2 characters").max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid recovery question input" });
    return;
  }

  const users = readJsonArray<StoredUser>(USERS_FILE);
  const idx = users.findIndex((u) => u.id === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  if (users[idx].isGuest) {
    res.status(400).json({ error: "Demo accounts cannot configure recovery questions. Create a personal account instead." });
    return;
  }

  const match = await bcrypt.compare(parsed.data.currentPassword, users[idx].password);
  if (!match) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  users[idx] = {
    ...users[idx],
    securityQuestion: parsed.data.securityQuestion.trim(),
    securityAnswerHash: await bcrypt.hash(normalizeSecurityAnswer(parsed.data.securityAnswer), 10),
  };
  writeJsonArray(USERS_FILE, users);
  res.json({ user: sanitizeUser(users[idx]) });
});

app.get("/api/auth/profile", authenticateToken, (req: AuthenticatedRequest, res) => {
  const users = readJsonArray<StoredUser>(USERS_FILE);
  const user = users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: "Account not found" });
    return;
  }
  res.json(sanitizeUser(user));
});

app.put("/api/auth/profile", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile update" });
    return;
  }

  const users = readJsonArray<StoredUser>(USERS_FILE);
  const idx = users.findIndex((u) => u.id === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  const current = users[idx];
  const updated: StoredUser = {
    ...current,
    name: parsed.data.name ?? current.name,
    bio: parsed.data.bio ?? current.bio,
    location: parsed.data.location ?? current.location,
    avatar: parsed.data.avatar ?? current.avatar,
    preferences: {
      ...current.preferences,
      ...(parsed.data.preferences || {}),
    },
  };

  users[idx] = updated;
  writeJsonArray(USERS_FILE, users);
  res.json(sanitizeUser(updated));
});

app.post("/api/auth/change-password", authenticateToken, async (req: AuthenticatedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password input" });
    return;
  }

  const users = readJsonArray<StoredUser>(USERS_FILE);
  const idx = users.findIndex((u) => u.id === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  if (users[idx].isGuest) {
    res.status(400).json({ error: "Guest workspace accounts cannot change passwords. Register a personal account instead." });
    return;
  }

  const match = await bcrypt.compare(parsed.data.currentPassword, users[idx].password);
  if (!match) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  users[idx].password = await bcrypt.hash(parsed.data.newPassword, 10);
  writeJsonArray(USERS_FILE, users);
  res.json({ success: true });
});

// --- Projects Routes ---

app.get("/api/projects", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const allProjects = readJsonArray<Project>(PROJECTS_FILE);
  let userProjects = allProjects.filter((p) => p.userId === userId);
  if (userProjects.length === 0) {
    const inbox: Project = {
      id: `proj_inbox_${userId}`,
      userId,
      name: "Inbox",
      color: "#5c574d",
      createdAt: Date.now(),
    };
    writeJsonArray(PROJECTS_FILE, [...allProjects, inbox]);
    userProjects = [inbox];
  }
  res.json(userProjects);
});

app.post("/api/projects", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = projectCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid project data" });
    return;
  }

  const userId = req.user!.id;
  const allProjects = readJsonArray<Project>(PROJECTS_FILE);
  const newProject: Project = {
    id: `proj_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    userId,
    name: parsed.data.name,
    color: parsed.data.color,
    createdAt: Date.now(),
  };

  allProjects.push(newProject);
  writeJsonArray(PROJECTS_FILE, allProjects);
  res.status(201).json(newProject);
});

app.delete("/api/projects/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const projectId = req.params.id;
  const allProjects = readJsonArray<Project>(PROJECTS_FILE);
  const target = allProjects.find((p) => p.id === projectId && p.userId === userId);

  if (!target) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  if (target.id.startsWith("proj_inbox_")) {
    res.status(400).json({ error: "The default Inbox project cannot be deleted" });
    return;
  }

  const remainingProjects = allProjects.filter((p) => !(p.id === projectId && p.userId === userId));
  writeJsonArray(PROJECTS_FILE, remainingProjects);

  const inboxId = `proj_inbox_${userId}`;
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const updatedTasks = allTasks.map((t) =>
    t.userId === userId && t.projectId === projectId ? { ...t, projectId: inboxId, updatedAt: Date.now() } : t
  );
  writeJsonArray(TASKS_FILE, updatedTasks);

  res.json({ success: true, fallbackProjectId: inboxId });
});

// --- Tasks Routes ---

app.get("/api/tasks", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const userTasks = allTasks.filter((t) => t.userId === userId);
  res.json(userTasks);
});

app.post("/api/tasks", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = taskCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid task data" });
    return;
  }

  const userId = req.user!.id;
  const now = Date.now();
  const status = parsed.data.status;
  const isDone = status === "done";

  const newTask: Task = {
    id: `task_${now}_${crypto.randomBytes(4).toString("hex")}`,
    userId,
    title: parsed.data.title,
    description: parsed.data.description,
    status,
    completed: isDone,
    priority: parsed.data.priority,
    projectId: parsed.data.projectId || `proj_inbox_${userId}`,
    dueDate: parsed.data.dueDate,
    tags: parsed.data.tags,
    subtasks: parsed.data.subtasks,
    estimatedMinutes: parsed.data.estimatedMinutes,
    createdAt: now,
    updatedAt: now,
    completedAt: isDone ? now : null,
  };

  const allTasks = readJsonArray<Task>(TASKS_FILE);
  writeJsonArray(TASKS_FILE, [newTask, ...allTasks]);
  res.status(201).json(newTask);
});

app.patch("/api/tasks/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = taskUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid task update" });
    return;
  }

  const userId = req.user!.id;
  const taskId = req.params.id;
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const idx = allTasks.findIndex((t) => t.id === taskId && t.userId === userId);

  if (idx === -1) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const existing = allTasks[idx];
  const now = Date.now();

  let nextStatus = parsed.data.status ?? existing.status;
  let nextCompleted = parsed.data.completed ?? existing.completed;

  if (parsed.data.status !== undefined && parsed.data.completed === undefined) {
    nextCompleted = parsed.data.status === "done";
  } else if (parsed.data.completed !== undefined && parsed.data.status === undefined) {
    nextStatus = parsed.data.completed ? "done" : existing.status === "done" ? "todo" : existing.status;
  }

  const updated: Task = {
    ...existing,
    title: parsed.data.title ?? existing.title,
    description: parsed.data.description ?? existing.description,
    status: nextStatus,
    completed: nextCompleted,
    priority: parsed.data.priority ?? existing.priority,
    projectId: parsed.data.projectId ?? existing.projectId,
    dueDate: parsed.data.dueDate !== undefined ? parsed.data.dueDate : existing.dueDate,
    tags: parsed.data.tags ?? existing.tags,
    subtasks: parsed.data.subtasks ?? existing.subtasks,
    estimatedMinutes: parsed.data.estimatedMinutes ?? existing.estimatedMinutes,
    updatedAt: now,
    completedAt: nextCompleted ? existing.completedAt || now : null,
  };

  allTasks[idx] = updated;
  writeJsonArray(TASKS_FILE, allTasks);
  res.json(updated);
});

app.delete("/api/tasks/:id", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const taskId = req.params.id;
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const exists = allTasks.some((t) => t.id === taskId && t.userId === userId);

  if (!exists) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const remaining = allTasks.filter((t) => !(t.id === taskId && t.userId === userId));
  writeJsonArray(TASKS_FILE, remaining);
  res.json({ success: true });
});

app.post("/api/tasks/clear-completed", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const allTasks = readJsonArray<Task>(TASKS_FILE);
  const clearedCount = allTasks.filter((t) => t.userId === userId && t.completed).length;
  const remaining = allTasks.filter((t) => !(t.userId === userId && t.completed));
  writeJsonArray(TASKS_FILE, remaining);
  res.json({ success: true, clearedCount });
});

// --- Focus Sessions Routes ---

app.get("/api/focus-sessions", authenticateToken, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const allSessions = readJsonArray<FocusSession>(FOCUS_FILE);
  res.json(allSessions.filter((s) => s.userId === userId));
});

app.post("/api/focus-sessions", authenticateToken, (req: AuthenticatedRequest, res) => {
  const parsed = focusSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid focus session" });
    return;
  }

  const userId = req.user!.id;
  const session: FocusSession = {
    id: `focus_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    userId,
    taskId: parsed.data.taskId,
    taskTitle: parsed.data.taskTitle,
    minutes: parsed.data.minutes,
    completedAt: Date.now(),
  };

  const allSessions = readJsonArray<FocusSession>(FOCUS_FILE);
  writeJsonArray(FOCUS_FILE, [session, ...allSessions]);
  res.status(201).json(session);
});

async function setupServer(): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Taskify Flow server listening on http://0.0.0.0:${PORT}`);
  });
}

setupServer();
