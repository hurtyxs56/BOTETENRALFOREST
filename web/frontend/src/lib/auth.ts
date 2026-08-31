"use client";

import { createContext, useContext } from "react";
import { API_URL, apiGet, apiPost, clearCsrf } from "./api";
import type { AuthUser, WebRole } from "./types";

export type { AuthUser, WebRole };

export const DISCORD_LOGIN_URL = `${API_URL}/auth/discord`;

export async function fetchMe(): Promise<AuthUser | null> {
  const data = await apiGet<{ user: AuthUser | null }>("/auth/me");
  return data?.user ?? null;
}

export async function logout(): Promise<void> {
  await apiPost("/auth/logout");
  clearCsrf();
}

export function discordAvatarUrl(user: Pick<AuthUser, "discordId" | "discordAvatar">): string | null {
  if (!user.discordAvatar) return null;
  return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.discordAvatar}.png?size=128`;
}

export function isStaff(role?: WebRole | null): boolean {
  return Boolean(role && role !== "USER");
}

export function roleLabel(role?: WebRole | null): string {
  switch (role) {
    case "OWNER":
      return "Właściciel";
    case "ADMIN":
      return "Administrator";
    case "MODERATOR":
      return "Moderator";
    case "HELPER":
      return "Helper";
    case "SUPPORT":
      return "Support";
    case "USER":
      return "Gracz";
    default:
      return "Gość";
  }
}

export type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  error: null,
  refresh: async () => undefined,
  signOut: async () => undefined
});

export function useAuth() {
  return useContext(AuthContext);
}
