import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckSquare, ChevronLeft, Eye, EyeOff, Moon, Sun } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { CUSTOM_QUESTION_VALUE, DEFAULT_SECURITY_QUESTIONS } from "../constants/securityQuestions";
import type { User } from "../types";

type AuthMode = "login" | "register" | "forgot";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
    questionChoice: z.string().min(1, "Select or write a recovery question"),
    customQuestion: z.string().max(200).optional(),
    securityAnswer: z.string().trim().min(2, "Answer must be at least 2 characters").max(120),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine(
    (data) => data.questionChoice !== CUSTOM_QUESTION_VALUE || (data.customQuestion?.trim().length ?? 0) >= 5,
    {
      message: "Custom question must be at least 5 characters",
      path: ["customQuestion"],
    }
  );

const forgotLookupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const resetPasswordSchema = z
  .object({
    answer: z.string().trim().min(1, "Enter your recovery answer").max(120),
    newPassword: z.string().min(6, "Password must be at least 6 characters").max(128),
    confirmNewPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
  });

interface AuthViewProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onAuthenticated: (user: User) => void;
}

export default function AuthView({ theme, onToggleTheme, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [staySignedIn, setStaySignedIn] = useState(true);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [recoveryTarget, setRecoveryTarget] = useState<{ email: string; question: string } | null>(null);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      questionChoice: DEFAULT_SECURITY_QUESTIONS[0],
      customQuestion: "",
      securityAnswer: "",
    },
  });

  const forgotLookupForm = useForm<z.infer<typeof forgotLookupSchema>>({
    resolver: zodResolver(forgotLookupSchema),
    defaultValues: { email: "" },
  });

  const resetPasswordForm = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { answer: "", newPassword: "", confirmNewPassword: "" },
  });

  const selectedQuestionChoice = registerForm.watch("questionChoice");

  const handleLogin = async (values: z.infer<typeof loginSchema>) => {
    try {
      const { user } = await api.login({ ...values, staySignedIn });
      toast.success(`Welcome back, ${user.name}`);
      onAuthenticated(user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to sign in");
    }
  };

  const handleRegister = async (values: z.infer<typeof registerSchema>) => {
    const resolvedQuestion =
      values.questionChoice === CUSTOM_QUESTION_VALUE
        ? (values.customQuestion || "").trim()
        : values.questionChoice;
    try {
      const { user } = await api.register({
        name: values.name,
        email: values.email,
        password: values.password,
        staySignedIn,
        securityQuestion: resolvedQuestion,
        securityAnswer: values.securityAnswer.trim(),
      });
      toast.success("Workspace created");
      onAuthenticated(user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to create account");
    }
  };

  const handleLookupQuestion = async (values: z.infer<typeof forgotLookupSchema>) => {
    try {
      const res = await api.getRecoveryQuestion(values.email);
      setRecoveryTarget({ email: values.email.trim(), question: res.question });
      resetPasswordForm.reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to find recovery question");
    }
  };

  const handleResetPassword = async (values: z.infer<typeof resetPasswordSchema>) => {
    if (!recoveryTarget) return;
    try {
      await api.resetPasswordWithQuestion({
        email: recoveryTarget.email,
        answer: values.answer,
        newPassword: values.newPassword,
      });
      toast.success("Password reset. You can now sign in.");
      loginForm.setValue("email", recoveryTarget.email);
      loginForm.setValue("password", "");
      setRecoveryTarget(null);
      resetPasswordForm.reset();
      setMode("login");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Password reset failed");
    }
  };

  const handleDemoStart = async () => {
    setIsDemoLoading(true);
    try {
      const { user } = await api.startDemo();
      toast.success("Demo workspace ready");
      onAuthenticated(user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to launch demo");
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] grid grid-cols-1 lg:grid-cols-2">
      <a className="skip-link" href="#main-auth">
        Skip to content
      </a>

      {/* Left Pane: Minimal Warm Surface with Monospaced Daily Sheet Specimen */}
      <aside className="hidden lg:flex flex-col justify-between bg-[var(--surface)] border-r border-[var(--u-line)] px-12 xl:px-16 py-12 select-none">
        <div className="text-[13px] font-medium text-[var(--muted)]">
          Taskify Flow · Daily sheet
        </div>

        <div className="my-auto py-8 w-full max-w-[420px] mx-auto space-y-7">
          <h2 className="text-[28px] xl:text-[32px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--ink)] [text-wrap:balance]">
            Bring calm structure to every workday.
          </h2>

          {/* Visual Workspace Composition */}
          <div className="ts-panel p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-dashed border-[var(--u-line-2)]">
              <div className="flex items-center gap-3.5">
                <svg
                  viewBox="0 0 48 48"
                  className="w-11 h-11 shrink-0"
                  aria-hidden="true"
                >
                  <circle
                    cx="24"
                    cy="24"
                    r="19"
                    fill="none"
                    stroke="var(--u-line-2)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="19"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray="86 120"
                    transform="rotate(-90 24 24)"
                  />
                  <circle cx="24" cy="24" r="4" fill="var(--butter)" />
                </svg>
                <div className="space-y-1.5">
                  <div className="h-2.5 w-28 rounded-full bg-[var(--ink)] opacity-85" />
                  <div className="h-2 w-20 rounded-full bg-[var(--muted)] opacity-45" />
                </div>
              </div>
              <div className="h-6 w-14 rounded-full bg-[var(--u-tint)] border border-[var(--accent)]/25" />
            </div>

            {/* Visual Checklist Bars */}
            <div className="space-y-3.5">
              <div className="flex items-center gap-3">
                <span className="w-[20px] h-[20px] rounded-[7px] bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 16 16" className="w-3 h-3 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                  </svg>
                </span>
                <div className="h-2.5 flex-1 rounded-full bg-[var(--ink)] opacity-25" />
                <div className="h-2 w-10 rounded-full bg-[var(--muted)] opacity-30" />
              </div>

              <div className="flex items-center gap-3">
                <span className="w-[20px] h-[20px] rounded-[7px] bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 16 16" className="w-3 h-3 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                  </svg>
                </span>
                <div className="h-2.5 w-3/5 rounded-full bg-[var(--ink)] opacity-25" />
                <div className="ml-auto h-2 w-12 rounded-full bg-[var(--butter)] opacity-80" />
              </div>

              <div className="flex items-center gap-3">
                <span className="w-[20px] h-[20px] rounded-[7px] border-[1.5px] border-[var(--ink)] shrink-0" />
                <div className="h-2.5 w-4/5 rounded-full bg-[var(--ink)] opacity-75" />
                <div className="ml-auto h-2 w-8 rounded-full bg-[var(--accent)] opacity-70" />
              </div>
            </div>

            {/* Mini Kanban Flow Graphic */}
            <div className="pt-4 border-t border-dashed border-[var(--u-line-2)] grid grid-cols-3 gap-2.5">
              <div className="rounded-[10px] bg-[var(--surface)] p-2.5 space-y-2">
                <div className="h-1.5 w-8 rounded-full bg-[var(--muted)] opacity-55" />
                <div className="h-5 rounded-[6px] bg-[var(--card-bg)] border border-[var(--u-line)]" />
                <div className="h-5 rounded-[6px] bg-[var(--card-bg)] border border-[var(--u-line)]" />
              </div>
              <div className="rounded-[10px] bg-[var(--surface)] p-2.5 space-y-2">
                <div className="h-1.5 w-10 rounded-full bg-[var(--accent)] opacity-85" />
                <div className="h-5 rounded-[6px] bg-[var(--card-bg)] border border-[var(--accent)]/40" />
                <div className="h-5 rounded-[6px] bg-[var(--card-bg)] border border-[var(--u-line)]" />
              </div>
              <div className="rounded-[10px] bg-[var(--surface)] p-2.5 space-y-2">
                <div className="h-1.5 w-7 rounded-full bg-emerald-600/70 dark:bg-emerald-400/70" />
                <div className="h-5 rounded-[6px] bg-[var(--card-bg)] border border-[var(--u-line)] opacity-75" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 text-[12px] font-mono tabular-nums text-[var(--muted)]">
          <span>Tasks · Board · Schedule · Focus · Analytics</span>
          <span>⌘K</span>
        </div>
      </aside>

      {/* Right Pane: Minimal Centered Auth Stack on Primary Canvas */}
      <main id="main-auth" className="min-h-screen flex flex-col justify-between px-6 sm:px-10 py-6 sm:py-8">
        {/* Top Utility Row (Back button on sub-modes + Theme Toggle) */}
        <div className="flex items-center justify-between">
          <div>
            {mode !== "login" && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setRecoveryTarget(null);
                }}
                aria-label="Back to sign in"
                className="w-9 h-9 inline-flex items-center justify-center rounded-[10px] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="w-9 h-9 inline-flex items-center justify-center rounded-[10px] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Centered Narrow Auth Form */}
        <div className="w-full max-w-[360px] mx-auto my-auto py-10">
          {mode === "login" && (
            <div className="space-y-6">
              <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-center text-[var(--ink)]">
                Log into Taskify Flow
              </h1>

              <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-3">
                <div>
                  <label className="sr-only" htmlFor="login-email">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    {...loginForm.register("email")}
                    className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  {loginForm.formState.errors.email && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="sr-only" htmlFor="login-password">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Password"
                      {...loginForm.register("password")}
                      className="w-full h-11 pl-3.5 pr-10 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={staySignedIn}
                    onClick={() => setStaySignedIn((prev) => !prev)}
                    className={`ts-check-box w-[19px] h-[19px] flex items-center justify-center shrink-0 cursor-pointer ${
                      staySignedIn
                        ? "is-done bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[1.5px] border-[var(--ink)] text-transparent hover:border-[var(--accent)]"
                    }`}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="w-3 h-3 fill-none stroke-current"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                    </svg>
                  </button>
                  <span className="text-[13px] text-[var(--muted)]">
                    Keep me signed in until I log out
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loginForm.formState.isSubmitting}
                  className="w-full h-11 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loginForm.formState.isSubmitting ? "Signing in..." : "Continue with email"}
                </button>
              </form>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  Forgot your password?
                </button>
              </div>

              <div className="flex items-center gap-3 text-[12px] text-[var(--muted)]">
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
                <span>or</span>
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
              </div>

              <div className="flex flex-col items-center gap-2.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-medium text-[var(--ink)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={handleDemoStart}
                  disabled={isDemoLoading}
                  className="h-10 px-5 rounded-full border border-[var(--u-line-2)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--u-fill)] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isDemoLoading ? "Starting demo..." : "Try demo workspace"}
                </button>
              </div>
            </div>
          )}

          {mode === "register" && (
            <div className="space-y-6">
              <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-center text-[var(--ink)]">
                Create your account
              </h1>

              <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-3">
                <div>
                  <label className="sr-only" htmlFor="register-name">
                    Full name
                  </label>
                  <input
                    id="register-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Full name"
                    {...registerForm.register("name")}
                    className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  {registerForm.formState.errors.name && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="sr-only" htmlFor="register-email">
                    Email
                  </label>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    {...registerForm.register("email")}
                    className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  {registerForm.formState.errors.email && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="sr-only" htmlFor="register-password">
                    Password
                  </label>
                  <input
                    id="register-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Password (6+ characters)"
                    {...registerForm.register("password")}
                    className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="sr-only" htmlFor="register-confirm">
                    Confirm password
                  </label>
                  <input
                    id="register-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Confirm password"
                    {...registerForm.register("confirmPassword")}
                    className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  {registerForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                {/* Recovery Question Setup */}
                <div className="pt-2 border-t border-dashed border-[var(--u-line-2)] space-y-2.5">
                  <label className="block text-[12px] font-medium text-[var(--muted)]" htmlFor="register-question">
                    Recovery question (used if you forget your password)
                  </label>
                  <select
                    id="register-question"
                    {...registerForm.register("questionChoice")}
                    className="w-full h-11 px-3 text-[13px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  >
                    {DEFAULT_SECURITY_QUESTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                    <option value={CUSTOM_QUESTION_VALUE}>Write my own custom tricky question...</option>
                  </select>

                  {selectedQuestionChoice === CUSTOM_QUESTION_VALUE && (
                    <div>
                      <label className="sr-only" htmlFor="register-custom-question">
                        Custom recovery question
                      </label>
                      <input
                        id="register-custom-question"
                        type="text"
                        placeholder="Write your own tricky question..."
                        {...registerForm.register("customQuestion")}
                        className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                      />
                      {registerForm.formState.errors.customQuestion && (
                        <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                          {registerForm.formState.errors.customQuestion.message}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="sr-only" htmlFor="register-answer">
                      Secret recovery answer
                    </label>
                    <input
                      id="register-answer"
                      type="text"
                      autoComplete="off"
                      placeholder="Your secret answer"
                      {...registerForm.register("securityAnswer")}
                      className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    {registerForm.formState.errors.securityAnswer && (
                      <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        {registerForm.formState.errors.securityAnswer.message}
                      </p>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={staySignedIn}
                    onClick={() => setStaySignedIn((prev) => !prev)}
                    className={`ts-check-box w-[19px] h-[19px] flex items-center justify-center shrink-0 cursor-pointer ${
                      staySignedIn
                        ? "is-done bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[1.5px] border-[var(--ink)] text-transparent hover:border-[var(--accent)]"
                    }`}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="w-3 h-3 fill-none stroke-current"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                    </svg>
                  </button>
                  <span className="text-[13px] text-[var(--muted)]">
                    Keep me signed in until I log out
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={registerForm.formState.isSubmitting}
                  className="w-full h-11 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  {registerForm.formState.isSubmitting ? "Creating account..." : "Create account"}
                </button>
              </form>

              <div className="flex items-center gap-3 text-[12px] text-[var(--muted)]">
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
                <span>or</span>
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-[13px] font-medium text-[var(--ink)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                >
                  Back to login
                </button>
              </div>
            </div>
          )}

          {mode === "forgot" && (
            <div className="space-y-6">
              <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-center text-[var(--ink)]">
                Reset your password
              </h1>

              {!recoveryTarget ? (
                <form onSubmit={forgotLookupForm.handleSubmit(handleLookupQuestion)} className="space-y-3">
                  <p className="text-[13px] text-[var(--muted)] text-center">
                    Enter your account email to answer your recovery question.
                  </p>
                  <div>
                    <label className="sr-only" htmlFor="forgot-email">
                      Email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      {...forgotLookupForm.register("email")}
                      className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    {forgotLookupForm.formState.errors.email && (
                      <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        {forgotLookupForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLookupForm.formState.isSubmitting}
                    className="w-full h-11 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {forgotLookupForm.formState.isSubmitting ? "Checking..." : "Show recovery question"}
                  </button>
                </form>
              ) : (
                <form onSubmit={resetPasswordForm.handleSubmit(handleResetPassword)} className="space-y-3">
                  <div className="p-3.5 rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
                      <span>Recovery question</span>
                      <button
                        type="button"
                        onClick={() => setRecoveryTarget(null)}
                        className="text-[var(--accent-text)] hover:underline cursor-pointer"
                      >
                        Change email
                      </button>
                    </div>
                    <p className="text-[14px] font-medium text-[var(--ink)]">{recoveryTarget.question}</p>
                  </div>

                  <div>
                    <label className="sr-only" htmlFor="reset-answer">
                      Your answer
                    </label>
                    <input
                      id="reset-answer"
                      type="text"
                      autoComplete="off"
                      placeholder="Your answer"
                      {...resetPasswordForm.register("answer")}
                      className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    {resetPasswordForm.formState.errors.answer && (
                      <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        {resetPasswordForm.formState.errors.answer.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="sr-only" htmlFor="reset-new-password">
                      New password
                    </label>
                    <input
                      id="reset-new-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="New password (6+ characters)"
                      {...resetPasswordForm.register("newPassword")}
                      className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    {resetPasswordForm.formState.errors.newPassword && (
                      <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        {resetPasswordForm.formState.errors.newPassword.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="sr-only" htmlFor="reset-confirm-password">
                      Confirm new password
                    </label>
                    <input
                      id="reset-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Confirm new password"
                      {...resetPasswordForm.register("confirmNewPassword")}
                      className="w-full h-11 px-3.5 text-[14px] rounded-[var(--u-r2)] border border-[var(--u-line-2)] bg-[var(--card-bg)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                    />
                    {resetPasswordForm.formState.errors.confirmNewPassword && (
                      <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                        {resetPasswordForm.formState.errors.confirmNewPassword.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={resetPasswordForm.formState.isSubmitting}
                    className="w-full h-11 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {resetPasswordForm.formState.isSubmitting ? "Resetting..." : "Reset password"}
                  </button>
                </form>
              )}

              <div className="flex items-center gap-3 text-[12px] text-[var(--muted)]">
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
                <span>or</span>
                <span className="flex-1 border-t border-dashed border-[var(--u-line-2)]" />
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setRecoveryTarget(null);
                  }}
                  className="text-[13px] font-medium text-[var(--ink)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                >
                  Back to login
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Brand Lockup */}
        <div className="flex items-center justify-center gap-2 pb-2">
          <CheckSquare className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-[15px] font-semibold tracking-tight font-[var(--font-display)] text-[var(--muted)]">
            Taskify Flow
          </span>
        </div>
      </main>
    </div>
  );
}
