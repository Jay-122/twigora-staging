// RPC client: POST {action, args} to /api/actions with the Supabase session
// token. Server verifies the user and scopes every query to that user_id.
import { supabase } from "./supabase";
import type { GoalItem } from "./goalPeriods";

export type Project = {
  id: number;
  name: string;
  description: string;
  fileCount: number;
  chatCount: number;
  createdAt: string;
  imageUrl: string | null;
};
export type ChatRow = {
  id: number;
  projectId: number | null;
  title: string;
  kind: "main" | "sub";
  parentMessageId: number | null;
  parentChatId: number | null;
  roadmapNodeId: number | null;
  messageCount: number;
  updatedAt: string;
  pinned?: boolean;
  archived?: boolean;
  hasQuiz?: boolean;
  noteId?: number | null;
  noteOnly?: boolean;
  fileId?: number | null;
  fileOnly?: boolean;
};
export type FileRow = {
  id: number;
  projectId: number;
  name: string;
  fileType: string;
  content: string;
  createdAt: string;
  noteVersion?: number;
};
export type Roadmap = {
  id: number;
  projectId: number | null;
  chatId: number | null;
  title: string;
  goal: string;
  updatedAt: string;
  imageUrl: string | null;
};
export type RoadmapNode = {
  id: number;
  roadmapId: number;
  parentNodeId: number | null;
  code: string;
  title: string;
  summary: string;
  done: boolean;
  branchChatId: number | null;
};
export type Msg = {
  id: number;
  chatId: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  branchCount: number;
};
export type Prefs = {
  replyLanguage: "auto" | "hinglish" | "hindi" | "english";
  uiLanguage: "english" | "hinglish" | "hindi";
  theme: "dark" | "light";
  customInstructions?: string;
  plugins?: string[];
};
export type ChatAttachment = { name: string; fileType: string; content: string };
export type State = {
  projects: Project[];
  chats: ChatRow[];
  files: FileRow[];
  ai: { configured: boolean; provider: "groq" | "gemini"; model: string; masked: string; usageToday: number };
  roadmaps: Roadmap[];
  roadmapNodes: RoadmapNode[];
  checklistItems: GoalItem[];
  activity: number[];
  prefs: Prefs;
};
export type ChatData = { chat: ChatRow | null; messages: Msg[]; branchedFrom: string | null };
export type ApiResponse<_T, K> = K extends "getState" ? State : K extends "getChat" ? ChatData : any;

export async function callApi(action: string, args: unknown, signal?: AbortSignal): Promise<any> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const res = await fetch("/api/actions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify({ action, args: args ?? {} }),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const api: Record<string, (args?: any) => Promise<any>> = new Proxy(
  {},
  { get: (_t, prop: string) => (args?: unknown) => callApi(prop, args) },
);
