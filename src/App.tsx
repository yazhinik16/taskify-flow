/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import { api } from "./lib/api";
import type { User } from "./types";
import AuthView from "./components/AuthView";
import WorkspaceShell from "./components/WorkspaceShell";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("taskify_theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("taskify_theme", theme);
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    api
      .getProfile()
      .then((profile) => {
        if (!mounted) return;
        setUser(profile);
        if (profile.preferences?.theme) {
          setTheme(profile.preferences.theme);
        }
      })
      .catch(() => {
        // Not signed in yet
      })
      .finally(() => {
        if (mounted) setIsInitializing(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    if (user) {
      api
        .updateProfile({ preferences: { theme: nextTheme } })
        .then((updated) => setUser(updated))
        .catch(() => {});
    }
  };

  const handleAuthenticated = (authenticatedUser: User) => {
    setUser(authenticatedUser);
    if (authenticatedUser.preferences?.theme) {
      setTheme(authenticatedUser.preferences.theme);
    }
  };

  const handleUserUpdated = (updated: User) => {
    setUser(updated);
    if (updated.preferences?.theme) {
      setTheme(updated.preferences.theme);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setUser(null);
    toast.success("Signed out");
  };

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          className:
            "!bg-[var(--bg)] !text-[var(--ink)] !border !border-[var(--u-border)] !text-[13px] !font-medium !shadow-sm",
        }}
      />

      {isInitializing ? (
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-7 h-7 mx-auto rounded-full border-2 border-[var(--u-line-2)] border-t-[var(--accent)] animate-spin" />
            <p className="text-[13px] text-[var(--muted)]">Loading workspace...</p>
          </div>
        </div>
      ) : user ? (
        <WorkspaceShell
          user={user}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onUserUpdated={handleUserUpdated}
          onLogout={handleLogout}
        />
      ) : (
        <AuthView theme={theme} onToggleTheme={handleToggleTheme} onAuthenticated={handleAuthenticated} />
      )}
    </>
  );
}
