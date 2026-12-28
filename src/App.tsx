import { createContext, useContext, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
ArrowLeft, ArrowRight, ArrowUp, Bell, Check, ChevronDown, ChevronRight, ChevronsUpDown, Copy,
CornerDownRight, Crown, ExternalLink, FileText, FlaskConical, Folder, FolderOpen, Globe, Home,
LayoutGrid, Leaf, Menu, MessageSquare, MoreHorizontal,
PanelLeft, Paperclip, Languages, Map as MapIcon, Maximize2, Minimize2, Circle, CheckCircle2, Pencil, Plus, RotateCcw, Search, Share2, ShieldCheck, Sparkles,
Sun, Trash2, Trophy, Upload, X, Zap, ArrowDown, CalendarDays, User, Code2, NotebookPen, Pin, Archive, ArchiveRestore, Mic, Volume2, Download, CircleHelp, Square, Puzzle, Settings as SettingsIcon, LogOut, Crown as CrownIcon, SlidersHorizontal, LifeBuoy, Keyboard
} from "lucide-react";
import { api, callApi, type ApiResponse, type ChatAttachment } from "./api";
import { supabase } from "./supabase";
import moneyPlant from "./assets/money-plant.jpg";
import bgImage from "./assets/background.webp";
import { classifyReplyLine, isGreeting, roadmapIntent } from "./textUtils";
import { renderMathHtml, splitMath } from "./lib/latex";
import { CONTACT_EMAIL } from "./contact";
import { FREE_BETA_LINE, FREE_QUESTIONS_PER_DAY } from "./beta";
import { scrollDecision } from "./lib/scrollDecision";
import "katex/dist/katex.min.css";
import { editableGoalPeriod, goalDate, goalPeriodBounds, goalRangeLabels, localGoalTimeZone, selectGoals, type GoalRange } from "./goalPeriods";


// Exact fire emoji, as the user asked (🔥 grading)
function FlameIcon({ size = 16 }: { size?: number }) {
  return <span aria-hidden="true" className="shrink-0 leading-none" style={{ fontSize: size }}>🔥</span>;
}

const FIELDS: any = new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) });

type State = ApiResponse<typeof api, "getState">;
type Project = State["projects"][number];
type ChatRow = State["chats"][number];
type FileRow = State["files"][number];
type ChatData = ApiResponse<typeof api, "getChat">;
type Msg = ChatData["messages"][number];
function appendMessages(qc:any, chatId:number, msgs:Msg[]){ qc.setQueryData(["chat",chatId],(old:any)=> old?{...old,messages:[...old.messages,...msgs.filter((m:Msg)=>!old.messages.some((x:Msg)=>x.id===m.id))]}:old); }

type View =
  | { type: "home" }
  | { type: "project"; projectId: number }
  | { type: "chat"; chatId: number }
  | { type: "pricing" }
  | { type: "roadmap"; roadmapId: number }
  | { type: "settings" }
  | { type: "profile" }
  | { type: "help" }
  | { type: "plugins" }
  | { type: "archived" }
  | { type: "dashboard" }
  | { type: "checklist"; range: GoalRange };

function viewToHash(v: View): string {
  switch (v.type) {
    case "home": return "#/";
    case "chat": return v.chatId > 0 ? `#/chat/${v.chatId}` : "#/";
    case "project": return `#/project/${v.projectId}`;
    case "roadmap": return `#/roadmap/${v.roadmapId}`;
    case "checklist": return `#/checklist/${v.range}`;
    default: return `#/${v.type}`;
  }
}
function hashToView(hash: string): View {
  const m = hash.replace(/^#\/?/, "").split("/");
  const id = Number(m[1]);
  if (m[0] === "chat" && id > 0) return { type: "chat", chatId: id };
  if (m[0] === "project" && id > 0) return { type: "project", projectId: id };
  if (m[0] === "roadmap" && id > 0) return { type: "roadmap", roadmapId: id };
  if (m[0] === "pricing" || m[0] === "settings" || m[0] === "dashboard" || m[0] === "profile" || m[0] === "help" || m[0] === "plugins" || m[0] === "archived") return { type: m[0] } as View;
  if (m[0] === "checklist") return { type: "checklist", range: (["today","week","lastWeek","all"].includes(m[1]) ? m[1] : "week") as GoalRange };
  return { type: "home" };
}
type ProjectItemKind = "chat" | "note" | "upload";
type ProjectDialog = { projectId: number; kind: ProjectItemKind; file?: FileRow } | { projectId: number; kind: "view"; file: FileRow };
const projectChats = (data: State | undefined, projectId: number) =>
  (data?.chats ?? []).filter((c) => c.projectId === projectId && c.kind === "main" && !c.noteOnly && !c.fileOnly && !c.archived && c.messageCount > 0);

type Prefs = State["prefs"];
type UiLang = Prefs["uiLanguage"];

// UI labels. "english" = the current photo design exactly (default);
// "hinglish" translates the main labels. AI reply language is separate.
const STRINGS = {
  english: {
    newChat: "New chat", search: "Search", history: "History", projects: "Projects",
    saved: "Saved", allChats: "All chats", realAiSettings: "Real AI Settings",
    projectsHeading: "PROJECTS", recentHeading: "RECENT CHATS",
    upgradeTitle: "Upgrade to Pro", upgradeBody: "Unlimited* questions, sub-chats, projects & roadmaps.",
    viewPlans: "View plans →", freePlan: "Free plan",
    heroPre: "What do you want to ", heroAccent: "study", heroPost: " today?",
    heroSub: "Ask anything, organise by project, and pick up right where you left off. Stuck on an answer? Open that point in a \u21b3 Sub-chat branch — your main chat stays clean.",
    chipSummary: "Summarize my notes", chipQuiz: "Make quiz", chipExplain: "Explain simply",
    yourProjects: "Your Projects", newProject: "New project", files: "files", chats: "chats",
    recentChats: "Recent chats", askPlaceholder: "Ask anything...",
    messagePlaceholder: "Message...", subPlaceholder: "Ask in sub-chat...",
    settingsTitle: "Settings", settingsSub: "Theme and your plan — just what you use every day.",
    searchPlaceholder: "Search chats, projects…",
  },
  hinglish: {
    newChat: "New chat", search: "Khojo", history: "Purani chats", projects: "Projects",
    saved: "Saved", allChats: "Saari chats", realAiSettings: "Real AI Settings",
    projectsHeading: "PROJECTS", recentHeading: "HAAL KI CHATS",
    upgradeTitle: "Pro me upgrade karo", upgradeBody: "Unlimited* sawal, sub-chats, projects aur roadmaps.",
    viewPlans: "Plans dekho →", freePlan: "Free plan",
    heroPre: "Aaj kya ", heroAccent: "padhna", heroPost: " hai?",
    heroSub: "Kuch bhi poochho, project me rakho, aur jahan chhoda tha wahi se shuru karo. Kisi jawab par atko to \u21b3 Sub-chat se wahi point alag branch me kholo — main chat kharab nahi hoga.",
    chipSummary: "Notes ka summary", chipQuiz: "Quiz banao", chipExplain: "Simple me samjhao",
    yourProjects: "Tumhare Projects", newProject: "Naya project", files: "files", chats: "chats",
    recentChats: "Haal ki chats", askPlaceholder: "Kuch bhi poochho...",
    messagePlaceholder: "Message likho...", subPlaceholder: "Sub-chat me poochho...",
    settingsTitle: "Settings", settingsSub: "Language, theme aur apna plan — bas wahi jo roz kaam aata hai.",
    searchPlaceholder: "Chats, projects khojo…",
  },
  hindi: {
    newChat: "New chat", search: "खोजें", history: "पुरानी चैट", projects: "प्रोजेक्ट",
    saved: "सहेजा हुआ", allChats: "सभी चैट", realAiSettings: "AI सेटिंग",
    projectsHeading: "प्रोजेक्ट", recentHeading: "हाल की चैट",
    upgradeTitle: "Pro में अपग्रेड करें", upgradeBody: "असीमित* सवाल, सब-चैट, प्रोजेक्ट और रोडमैप।",
    viewPlans: "प्लान देखें →", freePlan: "मुफ़्त प्लान",
    heroPre: "आज क्या ", heroAccent: "पढ़ना", heroPost: " है?",
    heroSub: "कुछ भी पूछें, प्रोजेक्ट में रखें, और जहाँ छोड़ा था वहीं से शुरू करें। किसी जवाब पर अटकें तो \u21b3 सब-चैट से वही बिंदु अलग शाखा में खोलें — मुख्य चैट साफ़ रहेगी।",
    chipSummary: "नोट्स का सारांश", chipQuiz: "क्विज़ बनाएँ", chipExplain: "सरल भाषा में समझाएँ",
    yourProjects: "आपके प्रोजेक्ट", newProject: "नया प्रोजेक्ट", files: "फ़ाइलें", chats: "चैट",
    recentChats: "हाल की चैट", askPlaceholder: "कुछ भी पूछें...",
    messagePlaceholder: "संदेश लिखें...", subPlaceholder: "सब-चैट में पूछें...",
    settingsTitle: "सेटिंग", settingsSub: "भाषा, थीम और आपका प्लान — बस वही जो रोज़ काम आता है।",
    searchPlaceholder: "चैट, प्रोजेक्ट खोजें…",
  },
} as const;
type Strings = (typeof STRINGS)[UiLang];

// Current UI language for inline labels: L(english, hinglish, hindi).
// English mode = every frontend word in English; Hinglish = as before;
// Hindi = Devanagari. User content (titles, messages) is never translated.
let UI_LANG: UiLang = "english";
function L(en: string, hinglish: string, hindi: string): string {
  return UI_LANG === "hindi" ? hindi : UI_LANG === "hinglish" ? hinglish : en;
}
// Generic chat titles display in the UI language (ChatGPT-style "New chat"
// by default); real user titles are never translated.
function displayTitle(title: string): string {
  return ["Nayi chat", "New chat", "Chat", "नई चैट"].includes(title)
    ? "New chat" : title;
}

const PREFS_KEY = "lumio-prefs";
function cachedPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { replyLanguage: "auto", uiLanguage: "english", theme: "dark", customInstructions: "", ...JSON.parse(raw) } as Prefs;
  } catch { /* ignore */ }
  return { replyLanguage: "auto", uiLanguage: "english", theme: "dark", customInstructions: "" };
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: localGoalTimeZone() });
}

function cleanMarkup(text: string): string {
  const cleaned = text
    .replace(/\[\[(?:card|highlight|plant|olive|roadmap):?[^\]]*\]\]/g, "")
    .replace(/\]{2,}/g, "")
    .replace(/\[{2,}/g, "")
    .replace(/\s*\)\]\s*$/, "")
    .replace(/\s*\]\s*$/, "")
    .replace(/\s+([.,!?])/g, "$1")
    .trim();
  // Strip unmatched trailing ")" left by malformed card markup; keep balanced ones.
  let out = cleaned;
  while (out.endsWith(")") && (out.split(")").length - 1) > (out.split("(").length - 1)) {
    out = out.slice(0, -1).trimEnd();
  }
  return out;
}

// Inline formatting + LaTeX: $H_2O$, \\(\\pi r^2\\) etc. typeset with KaTeX
// instead of showing raw code in science answers.
function Bold({ text }: { text: string }) {
  const clean = cleanMarkup(text);
  return (
    <>
      {splitMath(clean).map((seg, i) =>
        seg.type === "math" ? (
          <span
            key={i}
            className={seg.display ? "block overflow-x-auto py-1" : "inline-block max-w-full overflow-x-auto align-middle"}
            dangerouslySetInnerHTML={{ __html: renderMathHtml(seg.value, seg.display) }}
          />
        ) : (
          <span key={i}>
            {seg.value.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, j) =>
              part.startsWith("**") && part.endsWith("**")
                ? <strong key={j} className="font-semibold text-white">{part.slice(2, -2)}</strong>
                : part.startsWith("`") && part.endsWith("`") && part.length > 2
                  ? <code key={j} className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--accent-soft)]">{part.slice(1, -1)}</code>
                  : <span key={j}>{part}</span>,
            )}
          </span>
        ),
      )}
    </>
  );
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    catch { /* clipboard blocked; text stays selectable */ }
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-black/30 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface2)]/60 px-4 py-1.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--dim)]">{lang || "code"}</span>
        <button type="button" onClick={copy} aria-label="Copy code"
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white">
          {copied ? <><Check size={13} className="tick-pop text-[var(--accent)]" /> Copied</> : <><Copy size={13} /> Copy</>}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.7] text-zinc-100">{code}</pre>
    </div>
  );
}


// Markdown tables: "| A | B |" + "|---|---|" + rows -> real <table>, never raw pipes.
function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}
function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}
function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.includes("|") && splitTableRow(t).length >= 2;
}
function MarkdownTable({ rows }: { rows: string[][] }) {
  const [head, ...body] = rows;
  if (!head) return null;
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--border)]">
      <table className="w-full min-w-[320px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="bg-[var(--surface2)]">
            {head.map((c, j) => <th key={j} className="border-b border-[var(--border)] px-3.5 py-2.5 font-bold text-white"><Bold text={c} /></th>)}
          </tr>
        </thead>
        <tbody>
          {body.map((r, i) => (
            <tr key={i} className={i % 2 ? "bg-[var(--surface)]/60" : ""}>
              {head.map((_, j) => <td key={j} className="border-b border-[var(--border)]/60 px-3.5 py-2.5 align-top text-zinc-200"><Bold text={r[j] ?? ""} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
// Consume a table starting at lines[i] (header + separator + body rows).
function readTable(lines: string[], i: number): { rows: string[][]; next: number } | null {
  const head = lines[i] ?? "", sep = lines[i + 1] ?? "";
  if (!isTableRow(head) || !isTableSeparator(sep)) return null;
  const rows = [splitTableRow(head)];
  let j = i + 2;
  while (j < lines.length && isTableRow(lines[j] ?? "") && !isTableSeparator(lines[j] ?? "")) {
    rows.push(splitTableRow(lines[j] ?? "")); j++;
  }
  return { rows, next: j };
}

// Simple ChatGPT-style text: paragraphs, headings, bullets, numbered steps, code blocks.
function SimpleText({ text, onRoadmapChip, roadmapBusy }: { text: string; onRoadmapChip?: (topic: string, forceNew?: boolean) => void; roadmapBusy?: boolean }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  let code: string[] | null = null;
  let codeLang = "";
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? "";
    const line = raw.trimEnd();
    if (line.trim().startsWith("```")) {
      if (code === null) { code = []; codeLang = line.trim().slice(3).trim(); }
      else {
        blocks.push(<CodeBlock key={i} code={code.join("\n")} lang={codeLang} />);
        code = null; codeLang = "";
      }
      continue;
    }
    if (code !== null) { code.push(raw); continue; }
    const t = line.trim();
    if (!t) continue;
    const table = readTable(lines, i);
    if (table) { blocks.push(<MarkdownTable key={i} rows={table.rows} />); i = table.next - 1; continue; }
    const chip = t.match(/^\[\[roadmap:(.+)\]\]?$/);
    if (chip && onRoadmapChip) {
      const topic = cleanMarkup(chip[1] ?? "");
      blocks.push(
        <button key={i} type="button" disabled={roadmapBusy} onClick={() => onRoadmapChip(topic)}
          aria-label={`${L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")}: ${topic}`}
          className="flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 px-3.5 py-1.5 text-[13.5px] font-semibold text-[var(--accent-soft)] hover:bg-[#232b10] disabled:opacity-50">
          <MapIcon size={15} /> {roadmapBusy ? L("Making roadmap…","Roadmap ban raha hai…","रोडमैप बन रहा है…") : `${L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")} — ${topic}`}
        </button>,
      );
      continue;
    }
    const card = t.match(/^\[\[(?:card|highlight):[^|]+\|([^|]+)\|(.+?)(?:\]\]|\))?$/);
    if (card) {
      // Old card markup in normal chat -> clean simple text, never leak markup.
      blocks.push(
        <p key={i}><strong className="font-semibold text-white">{cleanMarkup(card[1] ?? "")}:</strong>{" "}
          <Bold text={(card[2] ?? "").replace(/\.?\]\]$/, ".").replace(/\)\]$/, ")")} /></p>,
      );
      continue;
    }
    const lineKind = classifyReplyLine(t);
    if (lineKind.kind === "skip") continue;
    if (lineKind.kind === "heading") {
      blocks.push(<h3 key={i} className="pt-2.5 text-[16.5px] font-bold tracking-tight text-white first:pt-0"><Bold text={lineKind.text} /></h3>);
      continue;
    }
    if (lineKind.kind === "bullet") {
      blocks.push(
        <p key={i} className="flex gap-2.5 pl-1">
          <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
          <span><Bold text={lineKind.text} /></span>
        </p>,
      );
      continue;
    }
    if (lineKind.kind === "numbered") {
      blocks.push(
        <p key={i} className="flex gap-2.5 pl-1">
          <span className="shrink-0 font-bold text-[var(--accent-soft)]">{lineKind.num}.</span>
          <span><Bold text={lineKind.text} /></span>
        </p>,
      );
      continue;
    }
    blocks.push(<p key={i}><Bold text={lineKind.text} /></p>);
  }
  if (code !== null && (code as string[]).length) {
    blocks.push(<CodeBlock key="code-end" code={(code as string[]).join("\n")} lang={codeLang} />);
  }
  if (blocks.length === 0) {
    blocks.push(<p key="empty">{L("The reply came back empty — send “Explain again” below and I will retry.","Jawab khaali aaya — neeche “Phir se samjhao” likh ke bhejo, main dobara samjha dunga.","जवाब खाली आया — नीचे “फिर से समझाएँ” लिखकर भेजें, मैं दोबारा समझाऊँगा।")}</p>);
  }
  return <div className="min-w-0 space-y-3 break-words text-[15.5px] leading-[1.75] text-zinc-100">{blocks}</div>;
}

const CARD_ICONS: Record<string, ReactNode> = {
  leaf: <Leaf size={17} />, sun: <Sun size={17} />, flask: <FlaskConical size={17} />,
  zap: <Zap size={17} />, globe: <Globe size={17} />,
};

type QuizData = { topic: string; demo?: boolean; questions: { q: string; options: string[]; answer: number; why: string }[] };
type QuizProgress = { idx: number; picks: number[]; done: boolean };
export const QuizAccountContext = createContext<string | null>(null);
export const DisplayNameContext = createContext<string>("");
export const AccountEmailContext = createContext<string>("");
function useFirstName() { const n = useContext(DisplayNameContext).trim(); return n ? n.split(/\s+/)[0] : "there"; }
const emptyQuizProgress = (): QuizProgress => ({ idx: 0, picks: [], done: false });

function readQuizProgress(key: string | null, quiz: QuizData): QuizProgress {
  if (!key) return emptyQuizProgress();
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? "null") as QuizProgress | null;
    if (!p || !Number.isInteger(p.idx) || p.idx < 0 || p.idx >= quiz.questions.length ||
        typeof p.done !== "boolean" || !Array.isArray(p.picks) ||
        (p.picks.length !== p.idx && p.picks.length !== p.idx + 1) ||
        (p.done && p.picks.length !== quiz.questions.length) ||
        p.picks.some((choice, i) => !Number.isInteger(choice) || choice < 0 || choice >= quiz.questions[i].options.length)) {
      return emptyQuizProgress();
    }
    return p;
  } catch { return emptyQuizProgress(); }
}

function parseQuizBlock(text: string): QuizData | null {
  // Accept ```quiz, ```json, or raw JSON (sub-chat AI sometimes returns raw).
  const fenced = text.match(/```(?:quiz|json)?\s*\n([\s\S]*?)```/);
  const raw = text.match(/\{[\s\S]*"questions"\s*:[\s\S]*\}/);
  const candidate = fenced?.[1] ?? raw?.[0];
  if (!candidate) return null;
  try {
    const data = JSON.parse(candidate) as any;
    if (!Array.isArray(data.questions) || data.questions.length === 0) return null;
    const questions = data.questions.map((q: any) => {
      const answer = typeof q?.answer === "string" && /^[A-Da-d]$/.test(q.answer.trim())
        ? "ABCD".indexOf(q.answer.trim().toUpperCase()) : q?.answer;
      return { q: q?.q ?? q?.question, options: q?.options, answer, why: q?.why ?? q?.explanation ?? "" };
    });
    if (!questions.every((q: any) => typeof q.q === "string" && Array.isArray(q.options) && q.options.length === 4 &&
      q.options.every((o: unknown) => typeof o === "string") && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)) return null;
    return { topic: String(data.topic || "Quiz"), demo: data.demo, questions };
  } catch { return null; }
}
const learnableNodes = (data: State, roadmapId: number) => {
  const all = data.roadmapNodes.filter((n) => n.roadmapId === roadmapId);
  return all.filter((n) => n.code.includes(".") && !all.some((c) => c.parentNodeId === n.id));
};

function QuizCard({ quiz, messageId }: { quiz: QuizData; messageId: number }) {
  const accountId = useContext(QuizAccountContext);
  const storageKey = accountId ? `twigora.quiz.v1:${accountId}:${messageId}` : null;
  const total = quiz.questions.length;
  const [progress, setProgress] = useState(() => readQuizProgress(storageKey, quiz));
  const nextButton = useRef<HTMLButtonElement>(null);
  const revealAndScroll = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const { idx, picks, done } = progress;
  const picked = picks[idx] ?? null;
  const score = picks.filter((choice, i) => choice === quiz.questions[i].answer).length;
  const q = quiz.questions[Math.min(idx, total - 1)];
  useEffect(() => {
    if (storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch { /* storage may be disabled */ }
    }
    if (revealAndScroll.current && picked !== null) {
      revealAndScroll.current = false;
      nextButton.current?.scrollIntoView({ block: "nearest" });
    }
  }, [storageKey, progress, picked]);
  useEffect(() => { cardRef.current?.scrollIntoView({ block: "nearest" }); }, [idx]);
  if (!q) return null;
  const restart = () => setProgress(emptyQuizProgress());
  const pick = (i: number) => {
    if (picked !== null) return;
    revealAndScroll.current = true;
    setProgress((p) => p.picks.length === p.idx ? { ...p, picks: [...p.picks, i] } : p);
  };
  const next = () => setProgress((p) => p.done || p.picks.length <= p.idx ? p
    : p.idx + 1 >= total ? { ...p, done: true } : { ...p, idx: p.idx + 1 });
  return (
    <div ref={cardRef} className="mb-24 w-full max-w-xl scroll-mb-32 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-5 py-3.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--accent)]/40 text-[var(--accent)]"><FlaskConical size={16} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold text-white">Quiz · {quiz.topic}</span>
          <span className="block text-xs text-[var(--dim)]">{done ? "Finished" : `Question ${idx + 1} of ${total}`} · Score {score}/{total}</span>
          {(quiz.demo || quiz.questions[0]?.q.startsWith("Demo —")) && <span className="block text-xs text-[var(--dim)]">Demo practice · sample questions</span>}
        </span>
        <span className="text-sm font-extrabold text-[var(--accent-soft)]">{score}/{total}</span>
      </div>
      <div className="h-1.5 bg-[var(--surface2)]">
        <div className="progress-fill h-full bg-[var(--accent)]" style={{ width: `${((done ? total : idx + (picked !== null ? 1 : 0)) / total) * 100}%` }} />
      </div>
      {done ? (
        <div className="px-5 py-6 text-center">
          <p className="text-4xl font-extrabold text-white">{score}<span className="text-[var(--dim)]">/{total}</span></p>
          <p className="mt-2 text-[15px] text-zinc-200">
            {score === total ? "Perfect score. This topic is yours." : score >= Math.ceil(total / 2) ? "Good — one revision and it sticks." : "No stress — revise once and try again."}
          </p>
          <button type="button" onClick={restart}
            className="mt-5 rounded-full border border-[var(--accent)]/60 px-5 py-2.5 text-sm font-bold text-[var(--accent-soft)] hover:bg-[#2a3312]">
            Play again
          </button>
        </div>
      ) : (
        <div className="px-5 py-5">
          <p className="text-[16px] font-semibold leading-relaxed text-white"><Bold text={q.q} /></p>
          <div className="mt-4 space-y-2.5">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              const revealed = picked !== null;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={revealed}
                  aria-label={`Option ${"ABCD"[i]}: ${opt}`}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition-colors ${
                    revealed && isAnswer
                      ? "border-[var(--accent)] bg-[#232b10] text-white"
                      : revealed && isPicked
                        ? "border-red-400/70 bg-red-400/10 text-white"
                        : "border-[var(--border)] bg-[var(--surface2)] text-zinc-100 hover:border-[var(--accent)]/50"
                  }`}>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[13px] font-extrabold ${
                    revealed && isAnswer ? "border-[var(--accent)] bg-[var(--accent)] text-[#141a05]"
                      : revealed && isPicked ? "border-red-400 bg-red-400 text-white"
                        : "border-[var(--border)] text-[var(--dim)]"
                  }`}>
                    {revealed && isAnswer ? <Check size={15} /> : revealed && isPicked ? "✕" : "ABCD"[i]}
                  </span>
                  <span className="min-w-0 flex-1"><Bold text={opt} /></span>
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="view-in mt-4">
              <p className={`text-[15px] font-bold ${picked === q.answer ? "text-[var(--accent-soft)]" : "text-red-300"}`}>
                {picked === q.answer ? "Correct!" : `Not quite — answer is ${"ABCD"[q.answer]}.`}
              </p>
              {q.why && <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]"><Bold text={q.why} /></p>}
              <button ref={nextButton} type="button" onClick={next}
                className="mt-4 w-full rounded-full bg-[var(--accent)] px-5 py-3 text-[15px] font-extrabold text-[#141a05] hover:brightness-110">
                {idx + 1 >= total ? "See result" : "Next question"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Rich({ text, messageId, onSubChat, branchCount, active, onRoadmapChip, structured, roadmapBusy }: {
  text: string; messageId: number; onSubChat?: () => void; branchCount?: number; active?: boolean;
  onRoadmapChip?: (topic: string, forceNew?: boolean) => void; structured?: boolean; roadmapBusy?: boolean;
}) {
  const quiz = parseQuizBlock(text);
  if (quiz) return <QuizCard key={messageId} quiz={quiz} messageId={messageId} />;
  if (!structured) return <SimpleText text={text} onRoadmapChip={onRoadmapChip} roadmapBusy={roadmapBusy} />;
  const lines = text.split("\n").filter((l) => l.trim());
  const blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const table = readTable(lines, i);
    if (table) { blocks.push(<MarkdownTable key={i} rows={table.rows} />); i = table.next - 1; continue; }
    const heading = classifyReplyLine(line.trim());
    if (heading.kind === "heading" && !line.includes("[[")) {
      blocks.push(<h3 key={i} className="pt-2.5 text-[16.5px] font-bold tracking-tight text-white first:pt-0"><Bold text={heading.text} /></h3>);
      continue;
    }
    blocks.push((() => {
        const card = line.match(/^\[\[(card|highlight):([^|]+)\|([^|]+)\|(.+?)(?:\]\]|\)\]|\))?$/);
        if (card) {
          const [, kind, icon, title, rawBody] = card as unknown as [string, string, string, string, string];
          const body = rawBody.replace(/\.?\]\]$/, (m) => (m.startsWith(".") ? "." : "")).replace(/\)\]$/, ")");
          const isHighlightKind = kind === "highlight";
          // Green card sirf click par: default koi green highlight nahi.
          const highlighted = isHighlightKind && Boolean(active);
          return (
            <div key={i} className="relative">
              <div className={`relative rounded-2xl border px-4 py-3.5 shadow-[var(--shadow-card)] transition-all duration-300 ${
                highlighted
                  ? "border-[var(--accent)]/80 bg-[#232b10] shadow-[0_0_24px_rgba(184,230,46,0.14)]"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}>
                {highlighted && (
                  <span className="absolute -top-2.5 right-3 flex items-center gap-1.5 rounded-full border border-[var(--accent)]/60 bg-[#1c2408] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-soft)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" /> {L("Selected","Selected","सब-चैट के लिए चुना")}
                  </span>
                )}
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                    highlighted ? "border-[var(--accent)]/50 text-[var(--accent)]" : "border-[var(--accent)]/30 text-[var(--accent-soft)]"
                  }`}>{CARD_ICONS[icon] ?? <Sparkles size={16} />}</span>
                  <span className="min-w-0">
                    <span className="block font-bold text-white">{cleanMarkup(title)}</span>
                    {icon === "flask"
                      ? <span className="mt-1.5 inline-block rounded-lg border border-[var(--border)] bg-black/30 px-2.5 py-1 font-mono text-[13px] text-zinc-200">{cleanMarkup(body)}</span>
                      : <span className="mt-0.5 block text-zinc-300"><Bold text={body} /></span>}
                  </span>
                </div>
                {highlighted && onSubChat && (
                  <>
                    <span aria-hidden className="absolute -right-10 top-1/2 hidden h-0 w-10 border-t-2 border-dotted border-[var(--accent)]/70 xl:block" />
                    <span aria-hidden className="absolute -right-[42px] top-1/2 hidden h-2 w-2 -translate-y-1/2 rounded-full bg-[var(--accent)] xl:block" />
                  </>
                )}
              </div>
              {isHighlightKind && onSubChat && (
                <div className="relative z-10 -mt-3.5 flex items-center justify-end gap-2.5 pr-2">
                  <button type="button" onClick={onSubChat}
                    aria-label={`Sub-chat branch from this message${branchCount ? `, ${branchCount} branches` : ""}`}
                    className="flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/60 bg-[#232b10] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] hover:bg-[#2a3312]">
                    <CornerDownRight size={15} strokeWidth={2.6} /> Sub-chat
                  </button>
                  {typeof branchCount === "number" && branchCount > 0 && (
                    <span className="text-xs text-[var(--accent-soft)]">{branchCount} branch{branchCount > 1 ? "es" : ""}</span>
                  )}
                  {active && <span className="sr-only">branch open</span>}
                </div>
              )}
            </div>
          );
        }
        const roadmapChip = line.match(/^\[\[roadmap:(.+)\]\]?$/);
        if (roadmapChip && onRoadmapChip) {
          const topic = cleanMarkup(roadmapChip[1] ?? "");
          return (
            <button key={i} type="button" onClick={() => onRoadmapChip(topic)}
              aria-label={`${L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")}: ${topic}`}
              className="flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 px-3.5 py-1.5 text-[13.5px] font-semibold text-[var(--accent-soft)] hover:bg-[#232b10]">
              <MapIcon size={15} /> {L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")} — {topic}
            </button>
          );
        }
        const plant = line.match(/^\[\[plant\|(.+)\]\]$/);
        if (plant) {
          return (
            <div key={i} className="flex gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <img src={moneyPlant} alt="Money plant in a white pot by a sunny window" className="h-[104px] w-[104px] shrink-0 rounded-xl object-cover" />
              <p className="self-center text-[14px] leading-relaxed text-zinc-200">{cleanMarkup(plant[1] ?? "")}</p>
            </div>
          );
        }
        const olive = line.match(/^\[\[olive\|(.+)\|(.+)\]\]$/);
        if (olive) {
          return (
            <div key={i} className="space-y-2 rounded-2xl bg-[#232b10] px-4 py-3.5 text-[14px] leading-relaxed text-zinc-100">
              <p className="flex gap-2"><span className="text-[var(--accent)]">•</span>{olive[1]}</p>
              <p className="flex gap-2"><span className="text-[var(--accent)]">•</span>{olive[2]}</p>
            </div>
          );
        }
        if (line.startsWith("• ") || line.startsWith("- ")) {
          return (
            <div key={i} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-zinc-200">
              <Bold text={line.replace(/^[•-]\s*/, "")} />
            </div>
          );
        }
        const cleaned = line
          .replace(/\[\[(?:card|highlight):[^|]+\|([^|]+)\|([^\]]*?)\]?\]?/g, "$1: $2")
          .replace(/\[\[[^\]]*\]\]/g, "")
          .trim();
        return <p key={i}><Bold text={cleaned || line} /></p>;
    })());
  }
  return (
    <div className="min-w-0 space-y-3 break-words text-[15.5px] leading-[1.7] text-zinc-100">
      {blocks}
    </div>
  );
}

async function readChatAttachment(file: File): Promise<ChatAttachment> {
  const type = file.name.match(/\.(txt|md|csv|json|pdf)$/i)?.[1]?.toLowerCase();
  if (!type) throw new Error("Attach TXT, Markdown, CSV, JSON or a text-based PDF.");
  if (file.size > 10 * 1024 * 1024) throw new Error("File is too large — choose one under 10 MB.");
  let content = "";
  if (type === "pdf") {
    const pdfjs: any = await import("pdfjs-dist");
    const worker: any = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 80); i++) {
      const page = await doc.getPage(i);
      const text = await page.getTextContent();
      pages.push(text.items.map((item: any) => item.str ?? "").join(" "));
      if (pages.join("\n").length > 60000) break;
    }
    content = pages.join("\n\n").trim().slice(0, 60000);
    if (!content) throw new Error("No readable text found in this PDF. Scanned/image PDFs need OCR, which Twigora does not do yet.");
  } else {
    content = (await file.text()).slice(0, 60000);
    if (!content.trim()) throw new Error("This file is empty.");
  }
  return { name: file.name.slice(0, 160), fileType: type, content };
}
function attachmentNames(content: string): string[] {
  return [...content.matchAll(/^\[Attached file: (.+)\]$/gm)].map((m) => m[1]);
}
function visibleUserText(content: string): string {
  return content.split(/\n\n\[Attached file:/)[0].trim();
}

function Composer({ placeholder, onSend, busy, autoFocus, variant = "main", onAttach, focusSignal, sendBlocked, onStop, onNotice, scopeId }: {
  placeholder: string; onSend: (t: string, attachments?: ChatAttachment[]) => void; busy: boolean; autoFocus?: boolean;
  variant?: "main" | "sub" | "home"; onAttach?: () => void; onNotice?: (t: string) => void;
  focusSignal?: number; sendBlocked?: boolean; onStop?: () => void; scopeId?: number;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [reading, setReading] = useState(false);
  const [listening, setListening] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);
  useEffect(() => { if (focusSignal) areaRef.current?.focus({ preventScroll: true }); }, [focusSignal]);
  const prevScope = useRef(scopeId);
  useEffect(() => {
    // Clear draft only when switching between two real chats; temp->real
    // (new chat creation) must keep whatever the user already typed.
    if (prevScope.current != null && scopeId != null && prevScope.current > 0 && scopeId > 0 && prevScope.current !== scopeId) { setText(""); setAttachments([]); }
    prevScope.current = scopeId;
  }, [scopeId]);
  useEffect(() => () => { try { recognitionRef.current?.stop(); } catch { /* already stopped */ } }, []);
  const ready = Boolean(text.trim() || attachments.length) && !busy && !sendBlocked && !reading;
  const submit = () => {
    if (!ready) return;
    onSend(text.trim(), attachments);
    setText(""); setAttachments([]);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  };
  const pickFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])].slice(0, 3 - attachments.length);
    e.target.value = "";
    if (!files.length) return;
    setReading(true);
    try {
      const read: ChatAttachment[] = [];
      for (const file of files) read.push(await readChatAttachment(file));
      if ([...attachments, ...read].reduce((n, f) => n + f.content.length, 0) > 90000) throw new Error("Attachments are too long together — keep them under 90,000 characters.");
      setAttachments((prev) => [...prev, ...read]);
    } catch (err: any) { onNotice?.(err?.message ?? "Could not read this file."); }
    finally { setReading(false); }
  };
  const toggleVoice = () => {
    if (listening) { try { recognitionRef.current?.stop(); } catch { /* noop */ } setListening(false); return; }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) { onNotice?.("Voice input is not supported in this browser. Try Chrome."); return; }
    const rec = new Recognition();
    recognitionRef.current = rec;
    rec.lang = "en-IN"; rec.interimResults = true; rec.continuous = false;
    rec.onresult = (event: any) => {
      const transcript = [...event.results].map((r: any) => r[0]?.transcript ?? "").join(" ").trim();
      if (transcript) setText((prev) => prev ? `${prev.replace(/\s+$/, "")} ${transcript}` : transcript);
    };
    rec.onerror = () => { setListening(false); onNotice?.("Voice input stopped — check microphone permission and try again."); };
    rec.onend = () => setListening(false);
    try { rec.start(); setListening(true); } catch { onNotice?.("Voice input could not start in this browser."); }
  };
  return (
    <div className={`composer-shell rounded-[26px] border border-[var(--border)] p-1.5 ${variant === "home" ? "bg-[var(--surface)]" : "bg-[#1e1d18]"}`}>
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-2 pb-1.5 pt-1">
          {attachments.map((f, i) => (
            <span key={`${f.name}-${i}`} className="flex max-w-full items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[#232b10] py-1 pl-2.5 pr-1 text-[12px] font-semibold text-[var(--accent-soft)]">
              <Paperclip size={12} /> <span className="max-w-44 truncate">{f.name}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
                className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--surface2)]"><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5">
        <input ref={fileRef} type="file" multiple accept=".txt,.md,.csv,.json,.pdf" className="hidden" aria-label="Attach file" onChange={pickFiles} />
        <button type="button" aria-label="Attach file" title="Attach TXT, Markdown, CSV, JSON or PDF"
          onClick={() => onAttach ? onAttach() : fileRef.current?.click()} disabled={busy || reading || attachments.length >= 3}
          className="tap mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white disabled:opacity-40">
          <Paperclip size={17} />
        </button>
        <textarea ref={areaRef} aria-label={placeholder} placeholder={reading ? "Reading file…" : listening ? "Listening… speak now" : placeholder} value={text} autoFocus={autoFocus} rows={1}
          onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          className="max-h-40 min-h-10 min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent px-2.5 py-2 text-[15.5px] leading-relaxed text-white shadow-none outline-none focus:outline-none placeholder:text-[var(--dim)]" />
        <button type="button" aria-label={listening ? "Stop voice input" : "Voice input"} title={listening ? "Stop listening" : "Speak your question"}
          onClick={toggleVoice} disabled={busy}
          className={`tap mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${listening ? "bg-red-500/20 text-red-300" : "text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white"}`}>
          <Mic size={17} />
        </button>
        {busy && onStop ? (
          <button type="button" onClick={onStop} className="mb-0.5 shrink-0 rounded-full border border-red-400/50 bg-red-400/10 px-3.5 py-2 text-[13px] font-bold text-red-200 hover:bg-red-400/20">Stop</button>
        ) : (
          <button type="button" aria-label="Send message" onClick={submit} disabled={!ready}
            className={`tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${ready ? "send-ready lime-grad" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
            {busy || reading ? <span className="text-[13px] font-bold" aria-hidden="true">…</span> : <ArrowUp size={19} strokeWidth={2.6} />}
          </button>
        )}
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="sheet-up max-h-[92dvh] w-full max-w-md overflow-y-auto scroll-slim rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-lift)]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--dim)]"><X size={17} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3.5 py-2.5 text-[15px] text-white outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]/60 focus:shadow-[var(--ring)]";
const limeBtn = "send-ready lime-grad flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-bold disabled:opacity-40 disabled:shadow-none";

// Colorful app-style icon tiles (Twigora reference): each project/roadmap
// gets a recognisable coloured tile instead of a plain grey glyph.
function projectTile(name: string) {
  const n = name.toLowerCase();
  if (/exam|note|study|class|chapter/.test(n)) return { Icon: NotebookPen, cls: "bg-gradient-to-br from-[#a3e635] to-[#65a30d] text-[#14240a]" };
  if (/revision|plan|calendar|schedule|time/.test(n)) return { Icon: CalendarDays, cls: "bg-gradient-to-br from-[#c084fc] to-[#9333ea] text-white" };
  if (/personal|me|my|profile/.test(n)) return { Icon: User, cls: "bg-gradient-to-br from-[#fbbf24] to-[#f97316] text-white" };
  if (/code|python|dev|program/.test(n)) return { Icon: Code2, cls: "bg-gradient-to-br from-[#38bdf8] to-[#2563eb] text-white" };
  const palette = [
    "bg-gradient-to-br from-[#2dd4bf] to-[#0d9488] text-white",
    "bg-gradient-to-br from-[#f472b6] to-[#db2777] text-white",
    "bg-gradient-to-br from-[#818cf8] to-[#4f46e5] text-white",
    "bg-gradient-to-br from-[#facc15] to-[#ca8a04] text-[#2a1e02]",
  ];
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { Icon: Folder, cls: palette[h % palette.length] ?? "bg-gradient-to-br from-[#2dd4bf] to-[#0d9488] text-white" };
}
function roadmapTile(title: string) {
  const n = title.toLowerCase();
  if (/python/.test(n)) return { Icon: Code2, cls: "bg-gradient-to-br from-[#facc15] via-[#eab308] to-[#2563eb] text-[#172554]" };
  if (/bio|chem|physics|science|exam|class/.test(n)) return { Icon: FlaskConical, cls: "bg-gradient-to-br from-[#4ade80] to-[#16a34a] text-white" };
  if (/react|web|code|java|program|hld|system/.test(n)) return { Icon: Code2, cls: "bg-gradient-to-br from-[#38bdf8] to-[#2563eb] text-white" };
  return { Icon: MapIcon, cls: "bg-gradient-to-br from-[#a3e635] to-[#65a30d] text-[#14240a]" };
}
const ghostBtn = "flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-4 py-2.5 font-semibold text-white hover:border-[var(--accent)]/40";


function ProgressRing({ done, total, size = 44 }: { done: number; total: number; size?: number }) {
  const r = (size - 7) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}
      role="img" aria-label={`${done} of ${total} done`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface2)" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="4"
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)} className="ring-fill" />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-white">{total ? `${Math.round(pct * 100)}%` : "0%"}</span>
    </span>
  );
}

// Scroll container with smart autoscroll. Main chat opens at the bottom;
// a branch/lesson opens at the TOP so generated content is read from its
// beginning, and stays pinned to top until the reader scrolls. After that,
// new replies are followed only when already near the bottom; otherwise a
// pill offers the jump and reading position is never yanked.
function ScrollArea({ count, busy, initial = "bottom", resetKey, children }: {
  count: number; busy?: boolean; initial?: "top" | "bottom";
  resetKey?: string | number; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const userScrolled = useRef(false);
  const lastResetKey = useRef<string | number | undefined>(undefined);
  const [showPill, setShowPill] = useState(false);
  const toBottom = (smooth: boolean) => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    nearBottom.current = true;
    setShowPill(false);
  };
  useEffect(() => {
    const fresh = lastResetKey.current !== resetKey;
    if (fresh) {
      lastResetKey.current = resetKey;
      userScrolled.current = false;
      nearBottom.current = initial === "bottom";
    }
    const action = scrollDecision({
      initial, fresh, userScrolled: userScrolled.current,
      nearBottom: nearBottom.current, count,
    });
    if (action === "top") {
      ref.current?.scrollTo({ top: 0, behavior: "auto" });
      setShowPill(false);
    } else if (action === "bottom-auto") toBottom(false);
    else if (action === "bottom-smooth") toBottom(true);
    else if (action === "pill") setShowPill(true);
  }, [count, busy, resetKey, initial]);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="flex-1 overflow-y-auto scroll-slim"
        onScroll={() => {
          const el = ref.current;
          if (!el) return;
          if (el.scrollTop > 4) userScrolled.current = true;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
          if (nearBottom.current) setShowPill(false);
        }}>
        {children}
      </div>
      {showPill && (
        <button type="button" onClick={() => { userScrolled.current = true; toBottom(true); }} aria-label={L("Jump to latest reply","Neeche latest jawab par jao","नवीनतम जवाब पर जाएँ")}
          className="pill-in absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[var(--accent)]/60 bg-[#232b10] px-4 py-2 text-[13px] font-bold text-[var(--accent-soft)] shadow-[var(--shadow-lift)]">
          <ArrowDown size={15} strokeWidth={2.6} /> {L("New reply below","Naya jawab neeche hai","नया जवाब नीचे है")}
        </button>
      )}
    </div>
  );
}

// Lists show ONE roadmap per identical title — the copy with the most
// progress (tie: latest updated). Exact duplicates stay in the data, just
// not listed three times identically; distinct titles (Advanced Python vs
// Python) always show. Nothing is deleted.
function visibleRoadmaps(data: State, projectId?: number) {
  const doneOf = (id: number) => data.roadmapNodes.filter((n) => n.roadmapId === id && n.done).length;
  const pool = projectId === undefined ? data.roadmaps : data.roadmaps.filter((r) => r.projectId === projectId);
  const best = new Map<string, State["roadmaps"][number]>();
  for (const r of pool) {
    const key = r.title.trim().toLowerCase().replace(/\s+/g, " ");
    const cur = best.get(key);
    if (!cur
      || doneOf(r.id) > doneOf(cur.id)
      || (doneOf(r.id) === doneOf(cur.id) && new Date(r.updatedAt).getTime() > new Date(cur.updatedAt).getTime())
      || (doneOf(r.id) === doneOf(cur.id) && r.updatedAt === cur.updatedAt && r.id > cur.id)) {
      best.set(key, r);
    }
  }
  return [...best.values()].sort((a, b) => b.id - a.id);
}
function roadmapDateLabel(_data: State, _r: State["roadmaps"][number]): string {
  // One entry per title now — a date suffix only made duplicates look alike.
  return "";
}


// ---- Real activity / streak (from the user's own message timestamps) ----
function dayKeyOf(d: Date) { return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
function activityStats(data: State) {
  const counts = new Map<string, number>();
  for (const ts of data.activity ?? []) {
    const k = dayKeyOf(new Date(ts));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let streak = 0;
  const cursor = new Date(today);
  if (!counts.has(dayKeyOf(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (counts.has(dayKeyOf(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  // Longest streak ever
  const days = [...counts.keys()].map((k) => { const [y = 1970, m = 0, d = 1] = k.split("-").map(Number); return new Date(y, m, d).getTime(); }).sort((a, b) => a - b);
  let longest = days.length ? 1 : 0, run = 1;
  for (let i = 1; i < days.length; i++) {
    run = (days[i] ?? 0) - (days[i - 1] ?? 0) === 86400000 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  // This week (Mon-Sun) message counts
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    return { date: d, count: counts.get(dayKeyOf(d)) ?? 0 };
  });
  return { counts, streak, longest, totalDays: counts.size, week, weekTotal: week.reduce((a, w) => a + w.count, 0) };
}
function greetingWord() {
  // User's own timezone (Asia/Kolkata for Jay), not server/UTC time.
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: localGoalTimeZone() }).format(new Date())) % 24;
  return h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : "Good evening";
}
function relDay(iso: string) {
  const d = new Date(iso); const now = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(now) - start(d)) / 86400000);
  if (diff <= 0) {
    const mins = Math.floor((now.getTime() - d.getTime()) / 60000);
    if (mins < 2) return "Just now";
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    return h < 24 ? `${h}h` : "Today";
  }
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toLocaleDateString("en-IN", { weekday: "short" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
// Re-evaluate displayed periods when a tab stays open across midnight.
function useGoalClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}

// Focus goals and roadmap progress are independent.
function weeklyFocus(data: State, range: GoalRange = "week", calendar = goalPeriodBounds()) {
  const custom = selectGoals(data.checklistItems, range, calendar);
  const done = custom.filter((n) => n.done);
  return { total: custom.length, done: done.length, pct: custom.length ? Math.round((done.length / custom.length) * 100) : 0, checklist: custom.slice(0, 4), next: custom.find((n) => !n.done) };
}

// Plugins catalog — every plugin really changes new AI replies (server adds
// its instruction to the prompt). No fake/dead plugins.
const PLUGINS = [
  { id: "exam-coach", name: "Exam Coach", cat: "Exam", desc: "Adds 2 exam-style practice questions at the end of every answer.", tryPrompt: "Explain photosynthesis for my exam" },
  { id: "hinglish-tutor", name: "Simple Tutor", cat: "Study", desc: "Explains simply in your language, with a daily-life example.", tryPrompt: "What is gravity?" },
  { id: "code-helper", name: "Code Helper", cat: "Code", desc: "Code first, then a line-by-line explanation, complexity, and one common mistake.", tryPrompt: "Write binary search code" },
  { id: "quiz-master", name: "Quiz Master", cat: "Exam", desc: "Ends every answer with one MCQ for you to answer.", tryPrompt: "Tell me about the Mughal Empire" },
  { id: "revision-planner", name: "Revision Planner", cat: "Study", desc: "Ends every answer with a 3-point revision checklist for today.", tryPrompt: "List the main trigonometry formulas" },
  { id: "step-solver", name: "Step Solver", cat: "Study", desc: "Solves every question step by step, with a reason for each step.", tryPrompt: "Solve 2x + 5 = 15" },
] as const;

export function App() {
  const displayName = useContext(DisplayNameContext);
  const accountId = useContext(QuizAccountContext) ?? "local";
  const [localFlags, setLocalFlags] = useState<Record<number, { pinned?: boolean; archived?: boolean }>>(() => {
    try { return JSON.parse(localStorage.getItem(`twigora-chat-flags-${accountId}`) ?? "{}"); } catch { return {}; }
  });
  const [localCustom, setLocalCustom] = useState(() => {
    try { return localStorage.getItem(`twigora-custom-${accountId}`) ?? ""; } catch { return ""; }
  });
  const [localPlugins, setLocalPlugins] = useState<string[]>(() => {
    try { const v = JSON.parse(localStorage.getItem(`twigora-plugins-${accountId}`) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const sessionEmail = useContext(AccountEmailContext);
  const [accountEmail, setAccountEmail] = useState(sessionEmail);
  useEffect(() => {
    if (sessionEmail) { setAccountEmail(sessionEmail); return; }
    supabase?.auth.getSession().then(({ data }) => setAccountEmail(data.session?.user.email ?? ""));
  }, [sessionEmail]);
  const createAbort = useRef<AbortController | null>(null);
  const qc = useQueryClient();
  const [view, setView] = useState<View>(() => typeof window !== "undefined" ? hashToView(window.location.hash) : { type: "home" });
  const [subChatId, setSubChatId] = useState<number | null>(null);
  const [subParentMsgId, setSubParentMsgId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [expandedProjectId, setExpandedProjectId] = useState<number | null>(null);
  const [projectDialog, setProjectDialog] = useState<ProjectDialog | null>(null);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [focusRange, setFocusRange] = useState<GoalRange>("week");
  const [homeMode, setHomeMode] = useState<"quiz" | null>(null);
  const [subFullscreen, setSubFullscreen] = useState(false);
  const [roadmapFor, setRoadmapFor] = useState<{ projectId: number | null; chatId: number | null } | null>(null);
  const [roadmapChoice, setRoadmapChoice] = useState<{
    topic: string; projectId: number | null; chatId: number | null;
    existing: { id: number; title: string; goal: string; done: number; total: number };
  } | null>(null);
  const [pendingLesson, setPendingLesson] = useState<{ nodeId: number; code: string; title: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [prefs, setPrefs] = useState<Prefs>(cachedPrefs);
  const booted = useRef(false);
  // ChatGPT-style: frontend labels always stay in default English.
  // The language setting controls AI reply language only.
  UI_LANG = "english";
  const t: Strings = STRINGS.english;

  useEffect(() => {
    document.title = "Twigora — Study app";
  }, []);

  const firstTheme = useRef(true);
  useEffect(() => {
    if (!firstTheme.current) {
      document.documentElement.classList.add("theme-switching");
      const id = setTimeout(() => document.documentElement.classList.remove("theme-switching"), 360);
      return () => clearTimeout(id);
    }
    firstTheme.current = false;
  }, [prefs.theme]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    if (view.type === "chat" && view.chatId < 0) return; // transient optimistic chat: no route yet
    const h = viewToHash(view);
    if (window.location.hash !== h) window.history.pushState(null, "", h);
  }, [view]);
  useEffect(() => {
    const onPop = () => { setView(hashToView(window.location.hash)); setSubChatId(null); setSubParentMsgId(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowSearch(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    document.body.style.background = prefs.theme === "light" ? "#f5f4ec" : "#141310";
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }, [prefs]);

  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}), placeholderData: (prev) => prev, refetchOnWindowFocus: false, staleTime: 30_000 });
  const invalidate = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["state"] }), qc.invalidateQueries({ queryKey: ["chat"] })]);
  };
  const onErr = (e: Error) => setNotice(e.message);

  const createChat = useMutation({
    mutationFn: (a: { projectId: number | null; firstMessage: string; explainSimply?: boolean; quiz?: boolean; attachments?: ChatAttachment[] }) => {
      const ctl = new AbortController(); createAbort.current = ctl;
      return callApi("createChat", { projectId: a.projectId, title: "New chat", firstMessage: a.firstMessage, explainSimply: a.explainSimply ?? false, quiz: a.quiz ?? false, attachments: a.attachments ?? [], customInstructions: localCustom || undefined, plugins: localPlugins }, ctl.signal);
    },
    onMutate: (a) => {
      if (a.firstMessage || a.attachments?.length) return undefined;
      const tempId = -Date.now();
      qc.setQueryData(["chat", tempId], { chat: { id: tempId, title: "New chat", projectId: a.projectId, kind: "main", parentChatId: null, parentMessageId: null, messageCount: 0, updatedAt: new Date().toISOString() }, messages: [] });
      setView({ type: "chat", chatId: tempId }); setSubChatId(null); setSidebarOpen(false);
      return { tempId };
    },
    onSuccess: (r, a, ctx) => {
      if (!ctx?.tempId) void qc.invalidateQueries({ queryKey: ["state"] });
      if (ctx?.tempId) {
        // Insert the real row locally (messageCount 0 keeps it out of Recent)
        // instead of refetching all state, which re-rendered the whole screen.
        qc.setQueryData(["state"], (old: any) => old && !old.chats.some((c: any) => c.id === r.id)
          ? { ...old, chats: [{ id: r.id, projectId: a.projectId, title: "New chat", kind: "main", parentMessageId: null, parentChatId: null, roadmapNodeId: null, messageCount: 0, updatedAt: new Date().toISOString(), pinned: false, archived: false }, ...old.chats] }
          : old);
        const temp = qc.getQueryData<any>(["chat", ctx.tempId]);
        qc.setQueryData(["chat", r.id], temp ? { ...temp, chat: { ...temp.chat, id: r.id } } : undefined);
        setView((v) => v.type === "chat" && v.chatId === ctx.tempId ? { type: "chat", chatId: r.id } : v);
      } else { setView({ type: "chat", chatId: r.id }); setSubChatId(null); }
    },
    onError: (e, _a, ctx) => {
      if (ctx?.tempId) setView({ type: "home" });
      if (e instanceof DOMException && e.name === "AbortError") setNotice("Stopped. If the server had already finished, the reply may appear after refresh.");
      else onErr(e);
    },
  });
  const stopCreate = () => createAbort.current?.abort();
  const deleteChat = useMutation({
    mutationFn: (chatId: number) => api.deleteChat({ chatId }),
    onMutate: (chatId) => { qc.setQueryData(["state"], (old: any) => old ? { ...old, chats: old.chats.filter((c: any) => c.id !== chatId) } : old); },
    onSuccess: () => { invalidate(); setView({ type: "home" }); setSubChatId(null); setNotice(L("Chat deleted.","Chat delete ho gayi.","चैट हटा दी गई।")); },
    onError: onErr,
  });
  const [sidebarDelete, setSidebarDelete] = useState<{ kind: "project" | "roadmap"; id: number; name: string } | null>(null);
  const [sidebarMenu, setSidebarMenu] = useState<{ kind: "project" | "roadmap"; id: number; name: string } | null>(null);
  const [chatMenuId, setChatMenuId] = useState<number | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const anchorMenu = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    const menuH = 190;
    setMenuAnchor({
      top: r.bottom + menuH > window.innerHeight ? Math.max(8, r.top - menuH) : r.bottom + 4,
      left: Math.max(8, Math.min(r.right - 208, window.innerWidth - 216)),
    });
  };
  const deleteSidebarItem = useMutation({
    mutationFn: (item: { kind: "project" | "roadmap"; id: number }) =>
      item.kind === "project" ? api.deleteProject({ projectId: item.id }) : api.deleteRoadmap({ roadmapId: item.id }),
    onMutate: (item) => { setSidebarDelete(null); qc.setQueryData(["state"], (old: any) => old ? (item.kind === "project"
      ? { ...old, projects: old.projects.filter((x: any) => x.id !== item.id), chats: old.chats.filter((c: any) => c.projectId !== item.id), files: old.files.filter((f: any) => f.projectId !== item.id), roadmaps: old.roadmaps.filter((r: any) => r.projectId !== item.id) }
      : { ...old, roadmaps: old.roadmaps.filter((r: any) => r.id !== item.id), roadmapNodes: old.roadmapNodes.filter((n: any) => n.roadmapId !== item.id) }) : old); },
    onSuccess: (_r, item) => {
      invalidate(); setSidebarDelete(null); setSidebarOpen(false);
      if ((item.kind === "project" && view.type === "project" && view.projectId === item.id)
        || (item.kind === "roadmap" && view.type === "roadmap" && view.roadmapId === item.id)) setView({ type: "home" });
      setNotice(item.kind === "project" ? "Project deleted." : "Roadmap deleted.");
    },
    onError: onErr,
  });
  const roadmapChip = useMutation({
    mutationFn: (a: { topic: string; projectId: number | null; chatId: number | null; forceNew?: boolean }) =>
      api.createRoadmap({ projectId: a.projectId, chatId: a.chatId, goal: a.topic, forceNew: a.forceNew ?? false }),
    onSuccess: (r, a) => {
      invalidate();
      if (r.status === "existing" && r.existing) {
        // Suggestion only — user chooses. Never silently open the old one.
        setRoadmapChoice({ topic: a.topic, projectId: a.projectId, chatId: a.chatId, existing: r.existing });
        return;
      }
      setRoadmapChoice(null);
      setView({ type: "roadmap", roadmapId: r.id });
      setNotice(L("Roadmap ready — click a subtopic to start the lesson.","Roadmap ban gaya — subtopic par click karke lesson shuru karo.","रोडमैप तैयार है — पाठ शुरू करने के लिए उपविषय पर क्लिक करें।"));
    },
    onError: onErr,
  });
  const openNode = useMutation({
    mutationFn: (nodeId: number) => api.openRoadmapNode({ nodeId }),
    onSuccess: (r) => { invalidate(); setPendingLesson(null); setSubChatId(r.id); setSubParentMsgId(null); },
    onError: (e) => { setPendingLesson(null); onErr(e); },
  });
  // Learner click: panel opens IMMEDIATELY with a loading lesson state —
  // never a silent wait, never a blank topic.
  const openRoadmapNode = (nodeId: number) => {
    if (openNode.isPending) return;
    const node = data?.roadmapNodes.find((n) => n.id === nodeId);
    if (node?.branchChatId) {
      setSubChatId(node.branchChatId);
      setSubParentMsgId(null);
    } else if (node) {
      setPendingLesson({ nodeId: node.id, code: node.code, title: node.title });
    }
    openNode.mutate(nodeId);
  };
  const openSub = useMutation({
    mutationFn: (a: { messageId: number; forceNew: boolean }) => api.openSubChat(a),
    onSuccess: (r, a) => { invalidate(); setSubChatId(r.id); setSubParentMsgId(a.messageId); },
    onError: onErr,
  });
  const explainSub = useMutation({
    mutationFn: async (messageId: number) => {
      const r = await api.openSubChat({ messageId, forceNew: false });
      await api.sendMessage({
        chatId: r.id, customInstructions: localCustom || undefined, plugins: localPlugins,
        text: L("Explain this answer more simply — start with a daily-life example, short points, and easy meanings for hard words.","Isi jawab ko aur simple me samjhao — roz ki zindagi ke example se shuru karo, chhote points me, mushkil shabd ka asaan matlab saath me do.","इसी जवाब को और सरल भाषा में समझाएँ — रोज़ की ज़िंदगी के उदाहरण से शुरू करें, छोटे बिंदुओं में, कठिन शब्दों के आसान अर्थ के साथ।"),
      });
      return r;
    },
    onSuccess: (r, messageId) => { invalidate(); setSubChatId(r.id); setSubParentMsgId(messageId); },
    onError: onErr,
  });

  const savePrefs = useMutation({
    mutationFn: (patch: Partial<Prefs>) => api.savePreferences(patch),
    onSuccess: (r) => { setPrefs(r); invalidate(); },
    onError: onErr,
  });
  const changePrefs = (patch: Partial<Prefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
    if (Array.isArray(patch.plugins)) {
      setLocalPlugins(patch.plugins);
      try { localStorage.setItem(`twigora-plugins-${accountId}`, JSON.stringify(patch.plugins)); } catch { /* private mode */ }
    }
    if (typeof patch.customInstructions === "string") {
      setLocalCustom(patch.customInstructions);
      try { localStorage.setItem(`twigora-custom-${accountId}`, patch.customInstructions); } catch { /* private mode */ }
    }
    savePrefs.mutate(patch);
  };

  const data = useMemo(() => state.data ? {
    ...state.data,
    chats: state.data.chats.map((c) => ({ ...c, pinned: localFlags[c.id]?.pinned ?? c.pinned, archived: localFlags[c.id]?.archived ?? c.archived })),
    prefs: { ...state.data.prefs, customInstructions: state.data.prefs.customInstructions || localCustom, plugins: (state.data.prefs.plugins?.length ? state.data.prefs.plugins : localPlugins) },
  } : undefined, [state.data, localFlags, localCustom, localPlugins]);
  const updateChatFlags = useMutation({
    mutationFn: (a: { chatId: number; pinned?: boolean; archived?: boolean }) => api.updateChatFlags(a),
    onMutate: (a) => {
      setLocalFlags((prev) => {
        const next = { ...prev, [a.chatId]: { ...prev[a.chatId], ...(a.pinned !== undefined ? { pinned: a.pinned } : {}), ...(a.archived !== undefined ? { archived: a.archived, pinned: a.archived ? false : prev[a.chatId]?.pinned } : {}) } };
        try { localStorage.setItem(`twigora-chat-flags-${accountId}`, JSON.stringify(next)); } catch { /* private mode */ }
        return next;
      });
    },
    onSuccess: (_r, a) => {
      void qc.invalidateQueries({ queryKey: ["state"] });
      setNotice(a.archived ? "Chat archived. Find it under Archived chats." : a.archived === false ? "Chat unarchived." : a.pinned ? "Chat pinned." : "Chat unpinned.");
      if (a.archived && view.type === "chat" && view.chatId === a.chatId) setView({ type: "home" });
    },
    onError: onErr,
  });

  // Server is the source of truth once loaded (persisted across reloads).
  const serverPrefs = data?.prefs;
  useEffect(() => {
    if (serverPrefs) setPrefs((prev) => {
      const next = { ...serverPrefs, customInstructions: serverPrefs.customInstructions || localCustom, plugins: serverPrefs.plugins?.length ? serverPrefs.plugins : localPlugins };
      return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
    });
  }, [serverPrefs, localCustom, localPlugins]);
  const mainChats = (data?.chats.filter((c) => c.kind === "main" && !c.noteOnly && !c.fileOnly && c.messageCount > 0 && !c.archived) ?? []).sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false));

  // AI cover images: any project/roadmap without one gets it generated in
  // the background (once per item per session), then cards/tiles light up.
  const [coversBusy, setCoversBusy] = useState(false);
  const coverTried = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!data || coversBusy) return;
    const missing = [
      ...data.roadmaps.filter((r) => !r.imageUrl).map((r) => `roadmap:${r.id}`),
      ...data.projects.filter((p) => !p.imageUrl).map((p) => `project:${p.id}`),
    ].filter((k) => !coverTried.current.has(k));
    if (missing.length === 0) return;
    missing.forEach((k) => coverTried.current.add(k));
    setCoversBusy(true);
    api.ensureCoverImages({})
      .then((r) => { if (r.generated > 0) invalidate(); })
      .catch(() => { /* gradient fallback stays; retried next session */ })
      .finally(() => setCoversBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, coversBusy]);

  // First open = Home (greeting + weekly focus). Branch/green selection
  // sirf user ke click par khulta hai, auto nahi.
  useEffect(() => { if (data) booted.current = true; }, [data]);

  const go = (v: View) => {
    setView(v); setSidebarOpen(false);
    if (v.type !== "chat" || view.type !== "chat" || v.chatId !== view.chatId) {
      setSubChatId(null); setSubParentMsgId(null); setSubFullscreen(false); setPendingLesson(null);
    }
  };
  const activeProjectId = view.type === "project" ? view.projectId
    : view.type === "chat" ? (data?.chats.find((c) => c.id === view.chatId)?.projectId ?? null) : null;

  const createProjectItem = (projectId: number, kind: ProjectItemKind) => {
    setExpandedProjectId(projectId);
    setSidebarOpen(false);
    setProjectDialog({ projectId, kind });
  };
  const openProjectFile = (file: FileRow) => {
    setSidebarOpen(false);
    analyzeProjectItem.reset();
    setProjectDialog({ projectId: file.projectId, kind: file.fileType === "note" ? "note" : "view", file });
  };
  const analyzeProjectItem = useMutation({
    mutationFn: (file: FileRow) => file.fileType === "note" ? api.openNoteChat({ noteId: file.id }) : api.openFileChat({ fileId: file.id }),
    onSuccess: (r, file) => {
      setProjectDialog(null); setExpandedProjectId(file.projectId);
      setSubChatId(null); setSubParentMsgId(null); setSubFullscreen(false); setPendingLesson(null);
      invalidate(); go({ type: "chat", chatId: r.id });
    },
    onError: onErr,
  });

  const navRow = (icon: ReactNode, label: string, onClick: () => void, chip?: string, active?: boolean) => (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined}
      className={`row-hover relative flex min-h-0 w-full items-center gap-3 rounded-xl px-2.5 py-[5px] text-left text-[14px] ${
        active ? "bg-[#2a3312] font-semibold text-white hover:bg-[#2a3312]" : "font-medium text-zinc-200 hover:bg-[var(--surface2)]"
      }`}>
      {active && <span aria-hidden="true" className="absolute -left-3.5 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-[var(--accent)] shadow-[0_0_10px_rgba(198,241,53,0.8)]" />}
      <span className={active ? "text-[var(--accent)]" : "text-zinc-400"}>{icon}</span>
      <span className="flex-1 truncate">{label}</span>
      {chip && <kbd className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-1.5 py-0.5 font-sans text-[10px] font-semibold tracking-wide text-[var(--dim)]">{chip}</kbd>}
    </button>
  );

  // ChatGPT-style menu dismissal: outside click or Escape closes it.
  useEffect(() => {
    if (!sidebarMenu && chatMenuId === null && !accountMenu) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-sidebar-menu]")) { setSidebarMenu(null); setChatMenuId(null); setAccountMenu(false); }
    };
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { setSidebarMenu(null); setChatMenuId(null); setAccountMenu(false); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [sidebarMenu, chatMenuId, accountMenu]);

  const shareSidebarItem = async (item: { kind: "project" | "roadmap"; id: number; name: string }) => {
    setSidebarMenu(null);
    let text = item.name;
    if (item.kind === "project") {
      const chats = projectChats(data, item.id);
      const files = (data?.files ?? []).filter((f) => f.projectId === item.id);
      text = [`Project: ${item.name}`, "", "Chats:", ...(chats.length ? chats.map((c) => `- ${c.title}`) : ["- (none)"]),
        "", "Files:", ...(files.length ? files.map((f) => `- ${f.name}`) : ["- (none)"])].join("\n");
    } else {
      const nodes = (data?.roadmapNodes ?? []).filter((n) => n.roadmapId === item.id).sort((a, b) => a.id - b.id);
      text = [`Roadmap: ${item.name}`, "", ...nodes.map((n) => `${n.parentId ? "  " : ""}${n.code} ${n.title}${n.done ? " ✓" : ""}`)].join("\n");
    }
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${item.kind === "project" ? "Project" : "Roadmap"} copied — paste it anywhere to share.`);
    } catch {
      if (navigator.share) {
        try { await navigator.share({ title: item.name, text }); setNotice(`${item.kind === "project" ? "Project" : "Roadmap"} shared.`); }
        catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNotice("Share failed in this browser."); }
      } else setNotice("Share failed — clipboard is blocked in this browser.");
    }
  };

  const sidebarRowMenu = (item: { kind: "project" | "roadmap"; id: number; name: string }, onOpen: () => void) => {
    const open = sidebarMenu?.kind === item.kind && sidebarMenu.id === item.id;
    return (
      <div className="relative shrink-0" data-sidebar-menu>
        <button type="button" aria-label={`${item.name} options`} title="Options" aria-haspopup="menu" aria-expanded={open}
          onClick={(e) => { anchorMenu(e); setSidebarMenu(open ? null : item); }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white">
          <MoreHorizontal size={16} />
        </button>
        {open && (
          <div role="menu" aria-label={`${item.name} options menu`}
            style={menuAnchor ? { top: menuAnchor.top, left: menuAnchor.left } : undefined}
            className="sheet-up fixed z-[70] w-52 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lift)]">
            {item.kind === "project" && (
          <button type="button" role="menuitem" onClick={() => { setSidebarMenu(null); createProjectItem(item.id, "chat"); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
            <MessageSquare size={15} className="text-[var(--dim)]" /> New
          </button>
        )}
        <button type="button" role="menuitem" onClick={() => { setSidebarMenu(null); onOpen(); }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
              Open {item.kind}
            </button>
            <button type="button" role="menuitem" onClick={() => void shareSidebarItem(item)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
              <Share2 size={15} className="text-[var(--dim)]" /> Share
            </button>
            <div className="my-1 border-t border-[var(--border)]" />
            <button type="button" role="menuitem" onClick={() => { setSidebarMenu(null); setSidebarDelete(item); }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 hover:bg-red-400/10">
              <Trash2 size={15} /> Delete {item.kind}
            </button>
          </div>
        )}
      </div>
    );
  };

  const sidebarChatRow = (c: ChatRow) => (
    <div key={c.id} className="relative flex items-center" data-sidebar-menu>
      <button type="button" onClick={() => go({ type: "chat", chatId: c.id })}
        className={`row-hover flex min-h-0 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-[5px] text-left text-[13.5px] ${view.type === "chat" && view.chatId === c.id ? "bg-[var(--surface2)] font-semibold text-white" : "text-zinc-300 hover:bg-[var(--surface2)]"}`}>
        {c.pinned ? <Pin size={14} className="shrink-0 text-[var(--accent)]" /> : <MessageSquare size={15} className="shrink-0 text-zinc-500" />}
        <span className="min-w-0 flex-1 truncate">{displayTitle(c.title)}</span>
        <span className="shrink-0 text-[11.5px] text-[var(--dim)]">{relDay(c.updatedAt)}</span>
      </button>
      <button type="button" aria-label={`${displayTitle(c.title)} options`} aria-haspopup="menu" aria-expanded={chatMenuId === c.id}
        onClick={(e) => { anchorMenu(e); setChatMenuId(chatMenuId === c.id ? null : c.id); }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white"><MoreHorizontal size={15} /></button>
      {chatMenuId === c.id && (
        <div role="menu" aria-label="Chat options" style={menuAnchor ? { top: menuAnchor.top, left: menuAnchor.left } : undefined} className="sheet-up fixed z-[70] w-52 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lift)]">
          <button type="button" role="menuitem" onClick={() => { setChatMenuId(null); updateChatFlags.mutate({ chatId: c.id, pinned: !c.pinned }); }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]"><Pin size={15} /> {c.pinned ? "Unpin chat" : "Pin chat"}</button>
          <button type="button" role="menuitem" onClick={() => { setChatMenuId(null); updateChatFlags.mutate({ chatId: c.id, archived: true }); }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]"><Archive size={15} /> Archive chat</button>
          <button type="button" role="menuitem" onClick={() => { setChatMenuId(null); go({ type: "chat", chatId: c.id }); }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]"><Pencil size={15} /> Open to rename</button>
          <div className="my-1 border-t border-[var(--border)]" />
          <button type="button" role="menuitem" onClick={() => { setChatMenuId(null); deleteChat.mutate(c.id); }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 hover:bg-red-400/10"><Trash2 size={15} /> Delete chat</button>
        </div>
      )}
    </div>
  );

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3.5 pb-1 pt-3.5">
      <div className="flex items-center gap-2.5 px-1">
        <span className="relative flex h-14 w-11 items-center justify-center drop-shadow-[0_0_18px_rgba(198,241,53,0.65)]">
          <svg width="40" height="54" viewBox="0 0 40 54" fill="none" aria-hidden="true">
            <defs><linearGradient id="logoLeaf" x1="4" y1="52" x2="36" y2="2"><stop offset="0%" stopColor="#84cc16"/><stop offset="55%" stopColor="#c6f135"/><stop offset="100%" stopColor="#fde68a"/></linearGradient></defs>
            <path d="M8 50 C2 30 12 8 36 2 C37 28 28 47 8 50Z" fill="url(#logoLeaf)"/>
            <path d="M9 49 C16 34 24 19 34 5" stroke="#365314" strokeWidth="2.2" strokeLinecap="round"/>
            <path d="M8 50 C6 53 4 54 2 54" stroke="#a3e635" strokeWidth="2.4" strokeLinecap="round"/>
          </svg>
        </span>
        <span className="text-[31px] font-extrabold lowercase tracking-tight text-white">twigora<span className="text-[var(--accent)]">.</span></span>
        <button type="button" aria-label="Collapse sidebar" onClick={() => { setSidebarOpen(false); setCollapsed(true); }}
          className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><PanelLeft size={17} /></button>
      </div>

      <button type="button" disabled={createChat.isPending && !createChat.variables?.firstMessage} onClick={() => { if (!createChat.isPending) createChat.mutate({ projectId: null, firstMessage: "" }); }}
        className="lime-grad group mt-4 flex min-h-0 w-full items-center gap-2 rounded-2xl px-3.5 py-3 text-[15px] font-bold hover:-translate-y-px hover:brightness-105 disabled:opacity-60">
        <Plus size={18} strokeWidth={2.8} />
        <span className="flex-1 text-left">{t.newChat}</span>
      </button>

      <nav className="mt-3 space-y-0.5" aria-label="Main">
        {navRow(<Search size={17} />, t.search, () => { setSidebarOpen(false); setShowSearch(true); }, "⌘ K")}
        {navRow(<Home size={17} />, "Home", () => go({ type: "home" }), undefined, view.type === "home")}
        {navRow(<LayoutGrid size={17} />, "Dashboard", () => go({ type: "dashboard" }), undefined, view.type === "dashboard")}
        {navRow(<Puzzle size={17} />, "Plugins", () => go({ type: "plugins" }), undefined, view.type === "plugins")}
        <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}
          className="row-hover flex min-h-0 w-full items-center gap-3 rounded-xl px-2.5 py-[5px] text-left text-[14px] font-medium text-zinc-200 hover:bg-[var(--surface2)]">
          <span className="text-zinc-400"><MoreHorizontal size={17} /></span>
          <span className="flex-1 truncate">More</span>
          <ChevronDown size={15} className={`text-[var(--dim)] transition-transform ${moreOpen ? "" : "-rotate-90"}`} />
        </button>
        {moreOpen && (
          <div className="ml-4 space-y-0.5 border-l border-[var(--border)] pl-2">
            {/* Profile and Help live inside the account (Free plan) card
                menu at the bottom, ChatGPT-style — not as separate rows. */}
            {navRow(<Archive size={16} />, "Archived chats", () => go({ type: "archived" }), undefined, view.type === "archived")}
            {navRow(<SettingsIcon size={16} />, "Settings", () => go({ type: "settings" }), undefined, view.type === "settings")}
            {navRow(<CrownIcon size={16} />, "My plan", () => go({ type: "pricing" }), undefined, view.type === "pricing")}
          </div>
        )}
      </nav>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-slim px-3.5 pb-3">
      <div className="mt-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#8a877d]">{t.projectsHeading}</p>
        <button type="button" aria-label="New project" onClick={() => { setSidebarOpen(false); setShowNewProject(true); }}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><Plus size={15} /></button>
      </div>

      <div className="mt-1.5 space-y-0.5">
        {[...(data?.projects ?? [])].sort((a, b) => a.id - b.id).map((p) => {
          const isActive = activeProjectId === p.id;
          const isExpanded = expandedProjectId === p.id;
          const chats = projectChats(data, p.id).sort((a, b) => a.id - b.id);
          const files = (data?.files ?? []).filter((f) => f.projectId === p.id).sort((a, b) => a.id - b.id);
          const tile = projectTile(p.name);
          const itemRow = "row-hover flex min-h-0 w-full items-center gap-2 rounded-lg px-2 py-[4px] text-left text-[13.5px] hover:bg-[var(--surface2)]";
          return (
            <div key={p.id}>
              <div className={`flex items-center rounded-xl pr-1 ${isActive ? "bg-[#2a3312] text-white" : "text-zinc-200 hover:bg-[var(--surface2)]"}`}>
                <button type="button" aria-current={view.type === "project" && isActive ? "page" : undefined}
                  onClick={() => {
                setExpandedProjectId(isExpanded ? null : p.id);
                go({ type: "project", projectId: p.id });
              }}
                  className="flex min-h-0 min-w-0 flex-1 items-center gap-2.5 rounded-l-xl px-2.5 py-[5px] text-left text-[14px] font-medium">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_8px_rgba(0,0,0,0.35)] ${tile.cls}`}>
                    <tile.Icon size={14} strokeWidth={2.4} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                </button>
                {sidebarRowMenu({ kind: "project", id: p.id, name: p.name }, () => { setExpandedProjectId(p.id); go({ type: "project", projectId: p.id }); })}
                <button type="button" aria-expanded={isExpanded} aria-label={`${isExpanded ? "Collapse" : "Expand"} ${p.name} items`}
                  title={isExpanded ? "Collapse items" : "Expand items"} onClick={() => setExpandedProjectId(isExpanded ? null : p.id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white">
                  <ChevronDown size={15} className={`transition-transform duration-200 ${isExpanded ? "" : "-rotate-90"}`} />
                </button>
              </div>
              {isExpanded && (
                <div className="ml-[18px] border-l border-[var(--border)] pl-2.5">
                  {chats.map((c) => {
                    const selected = view.type === "chat" && view.chatId === c.id;
                    return <button key={c.id} type="button" onClick={() => go({ type: "chat", chatId: c.id })}
                      aria-current={selected ? "page" : undefined} aria-label={`AI chat: ${displayTitle(c.title)}`}
                      className={`${itemRow} ${selected ? "bg-[var(--surface2)] font-semibold text-white" : "text-zinc-300"}`}>
                      <MessageSquare size={13} className="shrink-0 text-[var(--accent)]" />
                      <span className="min-w-0 flex-1 truncate">{displayTitle(c.title)}</span>
                    </button>;
                  })}
                  {files.map((f) => {
                    const Icon = f.fileType === "note" ? NotebookPen : Paperclip;
                    return <button key={f.id} type="button" onClick={() => openProjectFile(f)}
                      aria-label={`${f.fileType === "note" ? "Note" : "File"}: ${f.name}`} className={`${itemRow} text-zinc-300`}>
                      <Icon size={13} className="shrink-0 text-[var(--dim)]" />
                      <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    </button>;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {data && (
        <>
          <div className="mt-4 flex items-center justify-between px-1">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#8a877d]">ROADMAPS</p>
            <button type="button" aria-label="New roadmap" title="New roadmap"
              onClick={() => { setSidebarOpen(false); setRoadmapFor({ projectId: null, chatId: null }); }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)] hover:text-white"><Plus size={15} /></button>
          </div>
          <div className="mt-1.5 space-y-0.5">
            {data && visibleRoadmaps(data).slice(0, 6).map((r) => {
              const active = view.type === "roadmap" && view.roadmapId === r.id;
              return (
                <div key={r.id} className={`flex items-center rounded-xl pr-1 ${active ? "bg-[#2a3312] text-white" : "text-zinc-300 hover:bg-[var(--surface2)]"}`}>
                <button type="button" onClick={() => go({ type: "roadmap", roadmapId: r.id })} aria-current={active ? "page" : undefined}
                  className={`row-hover flex min-h-0 min-w-0 flex-1 items-center gap-2.5 rounded-l-xl px-2.5 py-[5px] text-left text-[13.5px] ${active ? "font-semibold" : ""}`}>
                  {(() => { const t = roadmapTile(r.title); return (
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_8px_rgba(0,0,0,0.35)] ${t.cls}`}>
                      <t.Icon size={14} strokeWidth={2.4} />
                    </span> ); })()}
                  <span className="min-w-0 flex-1 truncate">{r.title}{roadmapDateLabel(data, r) ? <span className="text-[var(--dim)]"> · {roadmapDateLabel(data, r)}</span> : null}</span>
                </button>
                {sidebarRowMenu({ kind: "roadmap", id: r.id, name: r.title }, () => go({ type: "roadmap", roadmapId: r.id }))}
                </div>
              );
            })}
          </div>
        </>
      )}

      {mainChats.some((c) => c.projectId === null && c.pinned) && (
        <p className="mt-4 px-1 text-[11px] font-bold tracking-[0.14em] text-[#8a877d]">PINNED</p>
      )}
      <div className="mt-1.5 space-y-0.5">
        {mainChats.filter((c) => c.projectId === null && c.pinned).map((c) => sidebarChatRow(c))}
      </div>
      {mainChats.some((c) => c.projectId === null && !c.pinned) && (
        <p className="mt-4 px-1 text-[11px] font-bold tracking-[0.14em] text-[#8a877d]">{t.recentHeading}</p>
      )}
      <div className="mt-1.5 space-y-0.5">
        {mainChats.filter((c) => c.projectId === null && !c.pinned).slice(0, 8).map((c) => sidebarChatRow(c))}
      </div>
      {(data?.chats.some((c) => c.archived && c.kind === "main") ?? false) && (
        <button type="button" onClick={() => go({ type: "archived" })}
          className="row-hover mt-3 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-[5px] text-left text-[13.5px] text-zinc-400 hover:bg-[var(--surface2)] hover:text-white">
          <Archive size={15} /> Archived chats
        </button>
      )}
      </div>
      <div className="relative shrink-0 border-t border-[var(--border)] px-3.5 py-3" data-sidebar-menu>
        {accountMenu && (
          <div role="menu" aria-label="Account menu" className="sheet-up absolute bottom-full left-3.5 right-3.5 z-50 mb-2 max-h-[calc(100dvh-120px)] overflow-y-auto scroll-slim rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lift)]">
            {/* ChatGPT-style account card header: identity + plan inside
                the same card that holds Profile and Help. */}
            <div className="flex items-center gap-2.5 px-3 pb-2.5 pt-2">
              <span className="lime-grad flex h-9 w-9 shrink-0 items-center justify-center rounded-full"><Leaf size={16} strokeWidth={2.4} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold leading-tight text-white">{displayName || "My account"}</span>
                {accountEmail && <span className="block truncate text-[12px] leading-tight text-[var(--dim)]">{accountEmail}</span>}
              </span>
              <span className="shrink-0 rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--accent-soft)]">{t.freePlan}</span>
            </div>
            <div className="mb-1 border-t border-[var(--border)]" />
            {[
              [<User key="i" size={15} />, "Profile", () => go({ type: "profile" }), view.type === "profile"],
              [<CrownIcon key="i" size={15} />, "My plan", () => go({ type: "pricing" }), view.type === "pricing"],
              [<Puzzle key="i" size={15} />, "Plugins", () => go({ type: "plugins" }), view.type === "plugins"],
              [<SlidersHorizontal key="i" size={15} />, "Customize Twigora", () => go({ type: "settings" }), false],
              [<SettingsIcon key="i" size={15} />, "Settings", () => go({ type: "settings" }), view.type === "settings"],
              [<LifeBuoy key="i" size={15} />, "Help", () => go({ type: "help" }), view.type === "help"],
            ].map(([icon, label, fn, active]: any) => (
              <button key={label} type="button" role="menuitem" aria-current={active ? "page" : undefined} onClick={() => { setAccountMenu(false); fn(); }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)] ${active ? "bg-[#2a3312]" : ""}`}>
                <span className="text-[var(--dim)]">{icon}</span> {label}
              </button>
            ))}
            <div className="my-1 border-t border-[var(--border)]" />
            <button type="button" role="menuitem" onClick={() => { setAccountMenu(false); void supabase?.auth.signOut(); }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
              <LogOut size={15} className="text-[var(--dim)]" /> Log out
            </button>
          </div>
        )}
        <div className="flex items-center gap-2.5 px-1 pb-1">
          <button type="button" onClick={() => setAccountMenu(!accountMenu)} aria-label="Account menu" aria-haspopup="menu" aria-expanded={accountMenu}
            className={`row-hover flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left ${view.type === "profile" || view.type === "help" ? "bg-[#2a3312]" : "hover:bg-[var(--surface2)]"}`}>
            <span className="lime-grad flex h-9 w-9 shrink-0 items-center justify-center rounded-full"><Leaf size={16} strokeWidth={2.4} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-semibold leading-tight text-white">{displayName || "My account"}</span>
              <span className="block text-[12px] leading-tight text-[var(--dim)]">{t.freePlan}</span>
            </span>
            <ChevronsUpDown size={16} className="shrink-0 text-[var(--dim)]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div data-theme={prefs.theme} className="relative flex h-dvh overflow-hidden text-[var(--text)]">
      {/* Reference background: olive-amber light, leaf silhouettes top-left, vine curves top-right.
          Light theme me wahi tasveer halki ho jati hai — pehle background kaala
          reh jata tha aur heading dikhta nahi tha (E2E me pakda gaya bug). */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${prefs.theme === "light" ? "bg-[#f5f4ec]" : "bg-[#0d0c08]"}`}>
        <img src={bgImage} alt="" className={`h-full w-full object-cover object-[center_top] ${prefs.theme === "light" ? "opacity-30" : ""}`} />
        <div className={`absolute inset-0 ${prefs.theme === "light" ? "bg-[#f5f4ec]/60" : "bg-black/10"}`} />
      </div>
      <aside aria-hidden={collapsed}
        className="sidebar-grad sidebar-collapse relative z-10 hidden shrink-0 overflow-hidden border-r border-[var(--border)] md:block"
        style={{ width: collapsed ? 0 : 276, opacity: collapsed ? 0 : 1 }}>
        <div className="h-full w-[276px]">{sidebar}</div>
      </aside>
      {sidebarOpen && (
        <div className="backdrop-in fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px] md:hidden" onClick={() => setSidebarOpen(false)}>
          <aside className="sidebar-grad drawer-in h-full w-[272px] max-w-[85vw] shadow-[var(--shadow-lift)]" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      {collapsed && (
        <button type="button" aria-label="Open sidebar" onClick={() => setCollapsed(false)}
          className="sheet-up fixed left-3 top-3 z-30 hidden h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-zinc-200 shadow-[var(--shadow-card)] md:flex">
          <PanelLeft size={17} />
        </button>
      )}

      <main className="relative z-10 flex min-w-0 flex-1">
        <section className={`relative flex min-w-0 flex-1 flex-col transition-[padding] duration-300 ${collapsed ? "md:pl-14" : ""}`}>
          <TopBar streak={data ? activityStats(data).streak : 0}
            onMenu={() => setSidebarOpen(true)}
            onSettings={() => go({ type: "profile" })}
            onDashboard={() => go({ type: "dashboard" })} />

          {notice && (
            <div role="status" className="toast-in fixed bottom-28 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl border border-[var(--accent)]/40 bg-[#232b10] px-4 py-3 text-sm font-medium text-zinc-100 shadow-[var(--shadow-lift)]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[#141a05]"><Check size={13} strokeWidth={3} /></span>
              <span className="min-w-0 flex-1">{notice}</span>
              <button type="button" aria-label="Dismiss" onClick={() => setNotice("")} className="tap flex shrink-0 items-center justify-center rounded-full text-zinc-300"><X size={15} /></button>
            </div>
          )}

          {state.isPending && (
            <div className="mx-auto w-full max-w-3xl px-4 pt-14" role="status" aria-label={L("Loading Twigora","Twigora load ho raha hai","Twigora लोड हो रहा है")}>
              <div className="skeleton h-11 w-3/5 rounded-2xl" />
              <div className="skeleton mt-4 h-4 w-4/5 rounded-full" />
              <div className="skeleton mt-2.5 h-4 w-3/5 rounded-full" />
              <div className="skeleton mt-8 h-28 w-full rounded-3xl" />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="skeleton h-32 rounded-3xl" /><div className="skeleton h-32 rounded-3xl" />
              </div>
            </div>
          )}
          {state.error && (
            <div className="mx-auto mt-16 w-full max-w-md px-4">
              <div className="sheet-up rounded-3xl border border-red-400/30 bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-card)]">
                <p className="text-lg font-bold text-white">{L("Could not load","Load nahi hua","लोड नहीं हुआ")}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{state.error.message}</p>
                <button type="button" onClick={() => window.location.reload()} className={`${limeBtn} mx-auto mt-5`}>
                  <RotateCcw size={16} /> {L("Try again","Phir se try karo","फिर से कोशिश करें")}
                </button>
              </div>
            </div>
          )}

          <div key={view.type === "chat" ? "chat" : view.type + ("projectId" in view ? view.projectId : "roadmapId" in view ? view.roadmapId : "")}
            className={`${view.type === "chat" ? "" : "view-in "}flex min-h-0 flex-1 flex-col`}>
          {data && view.type === "home" && (
            <HomeView data={data} t={t} busy={createChat.isPending} coversBusy={coversBusy}
              onAsk={(t, pid, explainSimply, quiz, attachments) => createChat.mutate({ projectId: pid, firstMessage: t, explainSimply, quiz, attachments })}
              onStop={stopCreate}
              onProject={(id) => go({ type: "project", projectId: id })}
              onChat={(id) => go({ type: "chat", chatId: id })}
              onNewProject={() => setShowNewProject(true)} onNotice={setNotice}
              onRoadmap={(id) => go({ type: "roadmap", roadmapId: id })}
              range={focusRange} onRange={setFocusRange}
              onChecklist={() => go({ type: "checklist", range: focusRange })}
              initialMode={homeMode} onCreateRoadmap={() => setRoadmapFor({ projectId: null, chatId: null })} />
          )}
          {data && view.type === "project" && (
            <ProjectView data={data} projectId={view.projectId} invalidate={invalidate} onErr={onErr} onBack={() => go({ type: "home" })}
              onChat={(id) => go({ type: "chat", chatId: id })}
              onNew={(kind) => createProjectItem(view.projectId, kind)} onOpenFile={openProjectFile}
              onAnalyze={(file) => analyzeProjectItem.mutate(file)} analyzing={analyzeProjectItem.isPending}
              onAsk={(t, attachments) => createChat.mutate({ projectId: view.projectId, firstMessage: t, attachments })}
              busy={createChat.isPending} onStop={stopCreate} onNotice={setNotice}
              onRoadmap={(id) => go({ type: "roadmap", roadmapId: id })}
              onCreateRoadmap={() => setRoadmapFor({ projectId: view.projectId, chatId: null })}
              onOpenBranch={(id) => { setSubChatId(id); setSubParentMsgId(null); }}
              onDeleted={() => go({ type: "home" })} />
          )}
          {data && view.type === "chat" && (
            <ChatView chatId={view.chatId} data={data} t={t} invalidate={invalidate} onErr={onErr} onNotice={setNotice}
              onMenu={() => setSidebarOpen(true)}
              onProject={(id) => go({ type: "project", projectId: id })}
              onSubChat={(messageId) => openSub.mutate({ messageId, forceNew: false })}
              onExplainSimply={(messageId) => { if (!explainSub.isPending) explainSub.mutate(messageId); }}
              explainBusy={explainSub.isPending}
              activeSubParent={subParentMsgId}
              onRoadmap={() => setRoadmapFor({ projectId: activeProjectId, chatId: view.chatId })}
              roadmapBusy={roadmapChip.isPending}
              onRoadmapChip={(topic, forceNew) => { if (!roadmapChip.isPending) roadmapChip.mutate({ topic, projectId: activeProjectId, chatId: view.chatId, forceNew }); }}
              onOpenBranch={(id) => { setSubChatId(id); setSubParentMsgId(null); }}
              onTogglePin={() => { const c = data.chats.find((x) => x.id === view.chatId); if (c) updateChatFlags.mutate({ chatId: c.id, pinned: !c.pinned }); }}
              onArchive={() => updateChatFlags.mutate({ chatId: view.chatId, archived: true })}
              onUnarchive={() => updateChatFlags.mutate({ chatId: view.chatId, archived: false })}
              onDelete={() => deleteChat.mutate(view.chatId)} />
          )}
          {data && view.type === "roadmap" && (
            <RoadmapView data={data} roadmapId={view.roadmapId} refreshing={state.isFetching} invalidate={invalidate} onErr={onErr}
              onNotice={setNotice}
              busyNode={openNode.isPending} busyNodeId={openNode.isPending ? (openNode.variables ?? null) : null}
              onOpenNode={openRoadmapNode}
              onProject={(id) => go({ type: "project", projectId: id })}
              onExit={() => {
                const rm = data.roadmaps.find((r) => r.id === view.roadmapId);
                if (rm?.chatId) go({ type: "chat", chatId: rm.chatId });
                else if (rm?.projectId) go({ type: "project", projectId: rm.projectId });
                else go({ type: "home" });
              }}
              onDeleted={() => go({ type: "home" })} />
          )}
          {data && view.type === "dashboard" && (
            <DashboardView data={data}
              onRoadmap={(id) => go({ type: "roadmap", roadmapId: id })}
              onProject={(id) => go({ type: "project", projectId: id })}
              onChat={(id) => go({ type: "chat", chatId: id })}
              onSearch={() => setShowSearch(true)}
              onHome={() => go({ type: "home" })} onQuiz={() => { setHomeMode("quiz"); go({ type: "home" }); }} />
          )}
          {data && view.type === "checklist" && (
            <ChecklistView data={data} range={view.range} onBack={() => go({ type: "home" })} onNotice={setNotice} />
          )}
          {view.type === "pricing" && <PricingView />}
          {data && view.type === "profile" && (
            <ProfileView data={data} onPricing={() => go({ type: "pricing" })} onSettings={() => go({ type: "settings" })} onHelp={() => go({ type: "help" })} onArchived={() => go({ type: "archived" })} onPlugins={() => go({ type: "plugins" })} />
          )}
          {data && view.type === "plugins" && (
            <PluginsView enabled={data.prefs.plugins ?? []} onToggle={(ids) => changePrefs({ plugins: ids })} onNotice={setNotice}
              onTry={(prompt) => createChat.mutate({ projectId: null, firstMessage: prompt })} />
          )}
          {view.type === "help" && <HelpView onSettings={() => go({ type: "settings" })} onArchived={() => go({ type: "archived" })} onPlugins={() => go({ type: "plugins" })} onNotice={setNotice} />}
          {data && view.type === "archived" && (
            <ArchivedView data={data} onChat={(id) => go({ type: "chat", chatId: id })}
              onUnarchive={(id) => updateChatFlags.mutate({ chatId: id, archived: false })}
              onDelete={(id) => deleteChat.mutate(id)} />
          )}
          {data && view.type === "settings" && (
            <SettingsView data={data} t={t} prefs={prefs} onPrefs={changePrefs} prefsBusy={savePrefs.isPending} invalidate={invalidate} onErr={onErr} onNotice={setNotice} onPricing={() => go({ type: "pricing" })} onHelp={() => go({ type: "help" })} onArchived={() => go({ type: "archived" })} />
          )}
          </div>
        </section>

        {pendingLesson && subChatId === null && (view.type === "chat" || view.type === "roadmap" || view.type === "project") && (
          <PendingLessonPanel code={pendingLesson.code} title={pendingLesson.title}
            onClose={() => setPendingLesson(null)} />
        )}
        {subChatId !== null && (view.type === "chat" || view.type === "roadmap" || view.type === "project") && (
          <SubChatPanel key={subChatId} chatId={subChatId} data={data} t={t} invalidate={invalidate} onErr={onErr} onNotice={setNotice}
            fullscreen={subFullscreen} onToggleFullscreen={() => setSubFullscreen(!subFullscreen)}
            lessonBusy={openNode.isPending}
            onSubChat={(messageId) => openSub.mutate({ messageId, forceNew: false })}
            onExplainSimply={(messageId) => { if (!explainSub.isPending) explainSub.mutate(messageId); }}
            explainBusy={explainSub.isPending}
            roadmapBusy={roadmapChip.isPending}
            onRoadmapChip={(topic, forceNew) => { if (!roadmapChip.isPending) roadmapChip.mutate({ topic, projectId: activeProjectId, chatId: view.type === "chat" ? view.chatId : null, forceNew }); }}
            onOpenBranch={(id) => { setSubChatId(id); setSubParentMsgId(null); }}
            onClose={() => { setSubChatId(null); setSubParentMsgId(null); setSubFullscreen(false); }}
            onNewBranch={() => { if (subParentMsgId) openSub.mutate({ messageId: subParentMsgId, forceNew: true }); }} />
        )}
      </main>

      {projectDialog && (() => {
        const project = data?.projects.find((p) => p.id === projectDialog.projectId);
        if (!project) return null;
        const close = () => setProjectDialog(null);
        if (projectDialog.kind === "chat") return <NewProjectChatModal key={project.id} project={project}
          onClose={close} onCreated={(id) => {
            close(); invalidate(); setSubChatId(null); setSubParentMsgId(null); setSubFullscreen(false); setPendingLesson(null);
            go({ type: "chat", chatId: id });
          }} />;
        if (projectDialog.kind === "upload") return <AddFileModal key={project.id} projectId={project.id} projectName={project.name}
          onClose={close} invalidate={invalidate} onErr={onErr} onNotice={setNotice} />;
        if (projectDialog.kind === "view") return <Modal title={projectDialog.file.name} onClose={close}>
          <p className="text-sm text-[var(--dim)]">File in {project.name}</p>
          <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-[var(--surface2)] p-3 text-sm text-zinc-200">{projectDialog.file.content || "This file is empty."}</pre>
          {!!projectDialog.file.content.trim() && <button type="button" disabled={analyzeProjectItem.isPending}
            onClick={() => analyzeProjectItem.mutate(projectDialog.file)} className={`${limeBtn} mt-4 w-full`}><Sparkles size={15} /> Analyze with AI</button>}
          {analyzeProjectItem.error && <p role="alert" className="mt-3 text-sm text-red-200">{analyzeProjectItem.error.message}</p>}
        </Modal>;
        const file = projectDialog.file;
        return <NoteEditor key={file ? file.id : `new-${project.id}`} projectId={project.id} projectName={project.name} file={file}
          onClose={close} onSaved={() => { invalidate(); close(); setNotice("Note saved."); }}
          onAnalyze={file ? () => analyzeProjectItem.mutate(file) : undefined} analyzing={analyzeProjectItem.isPending}
          analyzeError={analyzeProjectItem.error?.message} />;
      })()}
      {sidebarDelete && (
        <Modal title={sidebarDelete.kind === "project" ? "Delete project?" : "Delete roadmap?"} onClose={() => setSidebarDelete(null)}>
          <p className="text-[15px] leading-relaxed text-zinc-200">
            Delete <strong className="text-white">{sidebarDelete.name}</strong>? {sidebarDelete.kind === "project" ? "Its chats, files, notes and roadmaps will also be deleted." : "Its lessons and lesson chats will also be deleted."} This cannot be undone.
          </p>
          <div className="mt-5 flex gap-2">
            <button type="button" disabled={deleteSidebarItem.isPending}
              onClick={() => deleteSidebarItem.mutate(sidebarDelete)}
              className="flex-1 rounded-full bg-red-500 px-4 py-2.5 font-bold text-white disabled:opacity-50">
              {deleteSidebarItem.isPending ? "Deleting…" : "Yes, delete"}
            </button>
            <button type="button" onClick={() => setSidebarDelete(null)} className={`${ghostBtn} flex-1`}>Cancel</button>
          </div>
        </Modal>
      )}
      {showNewProject && (
        <NewProjectModal onClose={() => setShowNewProject(false)} invalidate={invalidate} onErr={onErr}
          onCreated={(id) => { setShowNewProject(false); setExpandedProjectId(id); go({ type: "project", projectId: id }); setNotice(L("Project created — now add files and chats.","Project ban gaya — ab files aur chats jodo.","प्रोजेक्ट बन गया — अब फ़ाइलें और चैट जोड़ें।")); }} />
      )}
      {roadmapChoice && (
        <Modal title={L("Roadmap already exists","Roadmap pehle se hai","रोडमैप पहले से है")} onClose={() => setRoadmapChoice(null)}>
          <p className="text-[15px] leading-relaxed text-zinc-200">
            {L("You already have a","Pehle se","आपके पास पहले से")} <strong className="text-white">{roadmapChoice.existing.title}</strong> {L("roadmap","roadmap hai","रोडमैप है")}
            {roadmapChoice.existing.total > 0 && <> ({roadmapChoice.existing.done}/{roadmapChoice.existing.total} {L("done","done","पूरे")})</>}.
            {L("Open that one, or make a new roadmap for","Wahi kholein, ya","वही खोलें, या")} <strong className="text-white">{roadmapChoice.topic}</strong>{L("? You can always make a new one — the old one stays."," ka naya roadmap banayein? Naya banana hamesha allowed hai — purana bhi rahega."," का नया रोडमैप बनाएँ? नया बनाना हमेशा संभव है — पुराना भी रहेगा।")}
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button type="button" disabled={roadmapChip.isPending}
              onClick={() => roadmapChip.mutate({ topic: roadmapChoice.topic, projectId: roadmapChoice.projectId, chatId: roadmapChoice.chatId, forceNew: true })}
              className={`${limeBtn} w-full`}>
              {roadmapChip.isPending ? <>{L("Making new roadmap…","Naya roadmap ban raha hai…","नया रोडमैप बन रहा है…")}</> : <><MapIcon size={16} /> {L("Make new","Naya banao","नया बनाएँ")} — {roadmapChoice.topic}</>}
            </button>
            <button type="button" disabled={roadmapChip.isPending}
              onClick={() => { const id = roadmapChoice.existing.id; setRoadmapChoice(null); go({ type: "roadmap", roadmapId: id }); }}
              className={`${ghostBtn} w-full`}>
              {L("Open existing","Wahi kholo","वही खोलें")} — {roadmapChoice.existing.title}
            </button>
          </div>
        </Modal>
      )}
      {roadmapFor && (
        <RoadmapModal projectId={roadmapFor.projectId} chatId={roadmapFor.chatId}
          onClose={() => setRoadmapFor(null)} invalidate={invalidate} onErr={onErr}
          onCreated={(id) => { setRoadmapFor(null); go({ type: "roadmap", roadmapId: id }); setNotice(L("Roadmap ready — open a topic folder to start.","Roadmap ban gaya — topic folder khol ke shuru karo.","रोडमैप तैयार है — शुरू करने के लिए विषय फ़ोल्डर खोलें।")); }} />
      )}
      {showSearch && data && (
        <SearchModal data={data} t={t} onClose={() => setShowSearch(false)}
          onChat={(id) => { setShowSearch(false); go({ type: "chat", chatId: id }); }}
          onRoadmap={(id) => { setShowSearch(false); go({ type: "roadmap", roadmapId: id }); }}
          onProject={(id) => { setShowSearch(false); go({ type: "project", projectId: id }); }} />
      )}
    </div>
  );
}


// Top-right row: streak pill immediately left of the notification bell,
// then the account. (Upgrade to Pro removed from the top — plan lives in
// Settings > View plan.)
function TopBar({ streak, onMenu, onSettings, onDashboard }: {
  streak: number; onMenu: () => void; onSettings: () => void; onDashboard: () => void;
}) {
  const [bellOpen, setBellOpen] = useState(false);
  return (
    <header className="relative z-30 flex items-center gap-2 px-4 pb-1 pt-safe sm:px-6">
      <button type="button" aria-label="Open menu" onClick={onMenu}
        className="tap flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface2)] text-white md:hidden"><Menu size={19} /></button>
      <span className="flex-1" />
      <button type="button" onClick={onDashboard} aria-label={`${streak} day streak — open dashboard`}
        className="flex items-center gap-1.5 rounded-xl border border-orange-400/30 bg-[#241407]/80 px-3 py-2 text-[13.5px] font-semibold text-orange-100 hover:border-orange-400/60">
        <FlameIcon size={18} />
        {streak} day streak
      </button>
      <span className="relative">
        <button type="button" aria-label="Notifications" aria-expanded={bellOpen} onClick={() => setBellOpen(!bellOpen)}
          className="tap relative flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-[var(--surface2)]">
          <Bell size={19} />
          <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_8px_rgba(198,241,53,0.9)]" />
        </button>
        {bellOpen && (
          <>
            <span className="fixed inset-0 z-30" onClick={() => setBellOpen(false)} />
            <span className="sheet-up absolute right-0 top-12 z-40 block w-72 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-lift)]" role="status">
              <span className="block text-[14px] font-bold text-white">Notifications</span>
              <span className="mt-1 block text-[13px] leading-relaxed text-[var(--dim)]">
                {streak > 0
                  ? `Your ${streak} day streak is alive — one question today keeps it burning.`
                  : "No new notifications. Ask one question today to start your streak."}
              </span>
              <button type="button" onClick={() => { setBellOpen(false); onDashboard(); }}
                className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-[var(--accent-soft)]">
                Open dashboard <ArrowRight size={14} />
              </button>
            </span>
          </>
        )}
      </span>
      <button type="button" onClick={onSettings} aria-label="Account and settings"
        className="flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-1 hover:bg-[var(--surface2)]">
        <span className="lime-grad relative flex h-9 w-9 items-center justify-center rounded-full">
          <Leaf size={17} strokeWidth={2.4} />
          <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg)] bg-[var(--accent)]" />
        </span>
        <ChevronDown size={15} className="text-[var(--dim)]" />
      </button>
    </header>
  );
}

function SearchModal({ data, t, onClose, onChat, onProject, onRoadmap }: {
  data: State; t: Strings; onClose: () => void; onChat: (id: number) => void; onProject: (id: number) => void; onRoadmap: (id: number) => void;
}) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const chats = data.chats.filter((c) => c.kind === "main" && c.messageCount > 0 && !c.archived && (!needle || c.title.toLowerCase().includes(needle)));
  const projects = data.projects.filter((p) => !needle || p.name.toLowerCase().includes(needle));
  const roadmaps = visibleRoadmaps(data).filter((r) => !needle || r.title.toLowerCase().includes(needle));
  return (
    <Modal title="Search" onClose={onClose}>
      <input aria-label="Search chats and projects" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={t.searchPlaceholder} className={inputCls} />
      <div className="mt-4 max-h-72 space-y-1 overflow-y-auto">
        {projects.map((p) => (
          <button key={`p${p.id}`} type="button" onClick={() => onProject(p.id)}
            className="row-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] text-zinc-100 hover:bg-[var(--surface2)]">
            <FolderOpen size={16} className="text-[var(--accent)]" /> {p.name}
            <span className="ml-auto text-xs text-[var(--dim)]">Project</span>
          </button>
        ))}
        {chats.map((c) => (
          <button key={`c${c.id}`} type="button" onClick={() => onChat(c.id)}
            className="row-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] text-zinc-100 hover:bg-[var(--surface2)]">
            <MessageSquare size={16} className="text-zinc-400" /> <span className="truncate">{displayTitle(c.title)}</span>
          </button>
        ))}
        {roadmaps.map((r) => (
          <button key={`r${r.id}`} type="button" onClick={() => onRoadmap(r.id)}
            className="row-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] text-zinc-100 hover:bg-[var(--surface2)]">
            <MapIcon size={16} className="text-[var(--accent)]" /> <span className="truncate">{r.title}{roadmapDateLabel(data, r) ? ` · ${roadmapDateLabel(data, r)}` : ""}</span>
            <span className="ml-auto text-xs text-[var(--dim)]">Roadmap</span>
          </button>
        ))}
        {chats.length === 0 && projects.length === 0 && roadmaps.length === 0 && (
          <div className="px-3 py-6 text-center">
            <Search size={24} className="mx-auto text-[var(--dim)]" />
            <p className="mt-2.5 text-sm text-[var(--dim)]">{L(`Nothing found for “${q}”. Try another name.`,`“${q}” ke liye kuch nahi mila. Doosra naam try karo.`,`“${q}” के लिए कुछ नहीं मिला। दूसरा नाम आज़माएँ।`)}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}



// Full checklist page: every goal, scrollable, tick/add/edit/delete here.
function ChecklistView({ data, range, onBack, onNotice }: { data: State; range: GoalRange; onBack: () => void; onNotice: (t: string) => void }) {
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["state"] }); };
  const addPeriod = editableGoalPeriod(range);
  const onError = (e: Error) => onNotice(e.message);
  const [newGoal, setNewGoal] = useState("");
  const [editing, setEditing] = useState<{ id: number; title: string } | null>(null);
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const toggle = useMutation({ mutationFn: (a: { nodeId: number; done: boolean }) => api.toggleChecklistItem(a), onSuccess: refresh, onError });
  const add = useMutation({ mutationFn: (title: string) => api.addChecklistItem({ title, period: addPeriod, timeZone: localGoalTimeZone() }), onSuccess: () => { setNewGoal(""); refresh(); }, onError });
  const rename = useMutation({ mutationFn: (a: { nodeId: number; title: string }) => api.renameChecklistItem(a), onSuccess: () => { setEditing(null); refresh(); }, onError });
  const del = useMutation({ mutationFn: (nodeId: number) => api.deleteChecklistItem({ nodeId }), onSuccess: refresh, onError });
  const clock = useGoalClock();
  const all = selectGoals(data.checklistItems, range, goalPeriodBounds(clock));
  const shown = all.filter((n) => filter === "all" || (filter === "done" ? n.done : !n.done));
  const doneCount = all.filter((n) => n.done).length;
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 sm:px-8">
      <div className="mx-auto w-full max-w-[820px] pt-5">
        <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-[13.5px] font-semibold text-zinc-300 hover:text-white"><ArrowLeft size={15} /> Home</button>
        <h1 className="mt-3 text-[32px] font-extrabold tracking-tight text-white">{range === "today" ? "Daily checklist" : range === "week" ? "Weekly checklist" : `${goalRangeLabels[range]} checklist`}</h1>
        <p className="mt-1 text-[14px] text-[var(--dim)]">{doneCount} of {all.length} goals done · check off, add, edit, or delete goals here</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={all.length ? Math.round((doneCount / all.length) * 100) : 0} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
          <div className="progress-fill h-full rounded-full bg-gradient-to-r from-[#a3e635] to-[#f59e0b]" style={{ width: `${all.length ? (doneCount / all.length) * 100 : 0}%` }} />
        </div>
        <form className="mt-5 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (addPeriod && newGoal.trim() && !add.isPending) add.mutate(newGoal.trim()); }}>
          <input value={newGoal} onChange={(e) => setNewGoal(e.target.value)} {...FIELDS.addChecklistItem.title} disabled={!addPeriod} aria-label="Add a goal to the checklist"
            placeholder={addPeriod ? "+ Add a goal…" : "Select Today or This week to add goals"} className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-4 py-2.5 text-[14px] text-white placeholder:text-[var(--dim)]" />
          <button type="submit" disabled={!addPeriod || !newGoal.trim() || add.isPending} className="shrink-0 rounded-full bg-[var(--surface2)] px-4 py-2.5 text-[13.5px] font-bold text-[var(--accent-soft)] disabled:opacity-40">Add</button>
        </form>
        <div className="mt-4 flex gap-2" role="group" aria-label="Filter checklist">
          {([["all", `All (${all.length})`], ["todo", `To do (${all.length - doneCount})`], ["done", `Done (${doneCount})`]] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}
              className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold ${filter === v ? "border-[var(--accent)]/60 bg-[#232b10] text-[var(--accent-soft)]" : "border-[var(--border)] text-zinc-300 hover:bg-[var(--surface2)]"}`}>{label}</button>
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {shown.map((n) => (
            <li key={n.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85 px-4 py-3">
              <button type="button" aria-label={n.done ? `Mark ${n.title} not done` : `Mark ${n.title} done`} aria-pressed={n.done}
                onClick={() => toggle.mutate({ nodeId: n.id, done: !n.done })}
                className={`flex !h-6 !min-h-0 !w-6 !min-w-0 shrink-0 items-center justify-center rounded-md ${n.done ? "bg-[var(--accent)] text-[#141a05]" : "border border-zinc-500 text-transparent hover:border-[var(--accent)]"}`}>
                <Check size={14} strokeWidth={3.2} />
              </button>
              {editing?.id === n.id ? (
                <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); rename.mutate({ nodeId: n.id, title: editing.title.trim() }); }}>
                  <input autoFocus value={editing.title} onChange={(e) => setEditing({ id: n.id, title: e.target.value })} {...FIELDS.renameChecklistItem.title} aria-label="Edit goal name"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-1.5 text-[13.5px] text-white" />
                  <button type="submit" className="shrink-0 rounded-lg bg-[var(--surface2)] px-3 py-1.5 text-[12.5px] font-bold text-[var(--accent-soft)]">Save</button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[14.5px] font-medium ${n.done ? "text-zinc-400" : "text-white"}`}>{n.title}</span>
                    <span className="block truncate text-[12px] text-[var(--dim)]">Custom goal</span>
                  </span>
                  {( 
                    <span className="flex shrink-0 items-center gap-0.5">
                      <button type="button" aria-label={`Edit ${n.title}`} onClick={() => setEditing({ id: n.id, title: n.title })} className="!min-h-0 rounded-md p-1.5 text-[var(--dim)] hover:text-white"><Pencil size={14} /></button>
                      <button type="button" aria-label={`Delete ${n.title}`} onClick={() => del.mutate(n.id)} className="!min-h-0 rounded-md p-1.5 text-[var(--dim)] hover:text-red-300"><Trash2 size={14} /></button>
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
          {shown.length === 0 && <li className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-[14px] text-[var(--dim)]">No goals match this filter.</li>}
        </ul>
      </div>
    </div>
  );
}

function HomeView({ data, t, busy, coversBusy, range, onRange, onAsk, onProject, onChat, onNewProject, onNotice, onRoadmap, onCreateRoadmap, onChecklist, initialMode, onStop }: {
  data: State; t: Strings; busy: boolean; coversBusy: boolean; onNotice: (t: string) => void; onStop?: () => void;
  onAsk: (t: string, projectId: number | null, explainSimply?: boolean, quiz?: boolean, attachments?: ChatAttachment[]) => void;
  onProject: (id: number) => void; onChat: (id: number) => void; onNewProject: () => void;
  range: GoalRange; onRange: (range: GoalRange) => void;
  onRoadmap: (id: number) => void; onCreateRoadmap: () => void; onChecklist: () => void; initialMode?: "quiz" | null;
}) {
  const firstName = useFirstName();
  // Quick-action cards NEVER auto-send and never pick a topic/project.
  // Click = instant mode chip + focused composer (no network, no freeze);
  // the AI call happens only when the user types and sends.
  type HomeMode = "explain" | "summary" | "quiz";
  const [mode, setMode] = useState<HomeMode | null>(initialMode ?? null);
  const [summaryProjectId, setSummaryProjectId] = useState<number | null>(null);
  const [focusSignal, setFocusSignal] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [newGoal, setNewGoal] = useState("");
  const [editingGoal, setEditingGoal] = useState<{ id: number; title: string } | null>(null);
  const qcHome = useQueryClient();
  const refreshHome = () => { void qcHome.invalidateQueries({ queryKey: ["state"] }); };
  const addPeriod = editableGoalPeriod(range);
  const onGoalError = (e: Error) => onNotice(e.message);
  const changeRange = (next: GoalRange) => {
    refreshHome();
    if (next !== range) { setNewGoal(""); setEditingGoal(null); onRange(next); }
    setRangeOpen(false);
  };
  const toggleGoal = useMutation({ mutationFn: (a: { nodeId: number; done: boolean }) => api.toggleChecklistItem(a), onSuccess: refreshHome, onError: onGoalError });
  const addGoal = useMutation({ mutationFn: (title: string) => api.addChecklistItem({ title, period: addPeriod, timeZone: localGoalTimeZone() }), onSuccess: () => { setNewGoal(""); refreshHome(); }, onError: onGoalError });
  const renameGoal = useMutation({ mutationFn: (a: { nodeId: number; title: string }) => api.renameChecklistItem(a), onSuccess: () => { setEditingGoal(null); refreshHome(); }, onError: onGoalError });
  const deleteGoal = useMutation({ mutationFn: (nodeId: number) => api.deleteChecklistItem({ nodeId }), onSuccess: refreshHome, onError: onGoalError });
  const [regenKey, setRegenKey] = useState<string | null>(null);
  const regenCover = useMutation({
    mutationFn: (a: { kind: "project" | "roadmap"; id: number; key: string }) => api.regenerateCoverImage({ kind: a.kind, id: a.id }),
    onMutate: (a) => setRegenKey(a.key),
    onSuccess: (r) => { setRegenKey(null); refreshHome(); onNotice(r.ok ? "New image ready." : "Could not create the image. Try again."); },
    onError: () => { setRegenKey(null); onNotice("Could not create the image. Try again."); },
  });
  const activateMode = (m: HomeMode) => {
    setMode((prev) => (prev === m ? null : m));
    setFocusSignal((n) => n + 1);
  };
  const modeMeta: Record<HomeMode, { label: string; placeholder: string; hint: string }> = {
    explain: {
      label: t.chipExplain,
      placeholder: "What should I explain simply? Type a topic…",
      hint: "Type a topic — I will explain it simply, with examples.",
    },
    summary: {
      label: t.chipSummary,
      placeholder: summaryProjectId ? "Or type a focus (optional)…" : "Choose a project first…",
      hint: "Choose a project, then click a file — only that will be summarized.",
    },
    quiz: {
      label: t.chipQuiz,
      placeholder: "Quiz on which topic? Type a topic…",
      hint: data.ai?.configured ? "Type a topic for a five-question quiz." : "Demo mode uses five sample questions. Topic-specific quizzes need an AI provider.",
    },
  };
  const handleSend = (text: string, attachments?: ChatAttachment[]) => {
    if (mode === "explain") {
      onAsk(text, null, true, false, attachments);
    } else if (mode === "summary") {
      if (!summaryProjectId) { onNotice("Choose a project first — the summary comes from its notes."); return; }
      onAsk(`Summarize my notes in this project — short revision points. Focus: ${text}`, summaryProjectId, false, false, attachments);
    } else if (mode === "quiz") {
      onAsk(text, null, false, true, attachments);
    } else {
      onAsk(text, null, false, false, attachments);
    }
    setMode(null);
  };
  const stats = activityStats(data);
  const now = useGoalClock();
  const timeZone = localGoalTimeZone();
  const calendar = goalPeriodBounds(now, timeZone);
  const focus = weeklyFocus(data, range, calendar);
  const rangeCount = (data.activity ?? []).filter((timestamp) => {
    if (range === "all") return true;
    const day = goalDate(new Date(timestamp), timeZone);
    if (range === "today") return day === calendar.today;
    if (range === "lastWeek") return day >= calendar.lastWeek && day < calendar.week;
    return day >= calendar.week && day <= calendar.today;
  }).length;
  const rangeLabel = goalRangeLabels[range];
  const goalMetric = range === "week" ? "of weekly goal" : range === "today" ? "of daily goal" : range === "lastWeek" ? "of last week’s goals" : "of all goals";
  const dateLine = now.toLocaleDateString("en-IN", { weekday: "long", month: "short", day: "numeric" });
  const actionCards: { key: string; title: string; sub: string; Icon: typeof Sparkles; tile: string; onClick: () => void; active?: boolean }[] = [
    { key: "roadmap", title: "Roadmap", sub: "Plan your path", Icon: Leaf, tile: "bg-gradient-to-br from-[#4ade80] to-[#15803d] text-white", onClick: onCreateRoadmap },
    { key: "summary", title: "Summarize notes", sub: "Get the key ideas", Icon: FileText, tile: "bg-gradient-to-br from-[#38bdf8] to-[#1d4ed8] text-white", onClick: () => activateMode("summary"), active: mode === "summary" },
    { key: "quiz", title: "Make quiz", sub: "Test yourself", Icon: CheckCircle2, tile: "bg-gradient-to-br from-[#fbbf24] to-[#b45309] text-white", onClick: () => activateMode("quiz"), active: mode === "quiz" },
    { key: "explain", title: "Explain simply", sub: "ELI5, any topic", Icon: Sparkles, tile: "bg-gradient-to-br from-[#c084fc] to-[#7e22ce] text-white", onClick: () => activateMode("explain"), active: mode === "explain" },
  ];
  // Continue cards: real projects first (reference order), then roadmaps.
  type ContinueItem = { key: string; kind: "project" | "roadmap"; id: number; label: string; title: string; sub: string; pct: number | null; cover: string; imageUrl: string | null; tile: { Icon: typeof Folder; cls: string }; onClick: () => void };
  const continueItems: ContinueItem[] = [
    ...[...data.projects].sort((a, b) => a.id - b.id).map((p): ContinueItem => {
      const latest = data.chats.filter((c) => c.projectId === p.id && c.kind === "main" && c.messageCount > 0)
        .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0];
      return {
        key: `p${p.id}`, kind: "project", id: p.id, label: p.name, title: latest ? displayTitle(latest.title) : p.name,
        sub: `${p.fileCount} files · ${p.chatCount} chats${latest ? ` · Updated ${relDay(latest.updatedAt)}` : ""}`,
        pct: null, cover: /revision|plan/i.test(p.name) ? "cover-purple" : /personal/i.test(p.name) ? "cover-amber" : "cover-leaf",
        imageUrl: p.imageUrl,
        tile: projectTile(p.name), onClick: () => onProject(p.id),
      };
    }),
    ...visibleRoadmaps(data).map((r): ContinueItem => {
      const nodes = learnableNodes(data, r.id);
      const done = nodes.filter((n) => n.done).length;
      const nextNode = nodes.find((n) => !n.done);
      return {
        key: `r${r.id}`, kind: "roadmap", id: r.id, label: "Roadmaps", title: `${r.title} Roadmap`,
        sub: `${nodes.length} lessons${nextNode ? ` · Next: ${nextNode.title}` : " · All done"}`,
        pct: nodes.length ? Math.round((done / nodes.length) * 100) : 0, cover: "cover-teal",
        imageUrl: r.imageUrl,
        tile: roadmapTile(r.title), onClick: () => onRoadmap(r.id),
      };
    }),
  ];
  const orderedItems = [
    ...continueItems.filter((i) => i.key.startsWith("p")).slice(0, 2),
    ...continueItems.filter((i) => i.key.startsWith("r")).slice(0, 1),
    ...continueItems.filter((i) => !(i.key.startsWith("p") && continueItems.filter((x) => x.key.startsWith("p")).slice(0, 2).includes(i)) && !(i.key.startsWith("r") && continueItems.filter((x) => x.key.startsWith("r")).slice(0, 1).includes(i))),
  ];
  const shownItems = showAll ? orderedItems : orderedItems.slice(0, 3);
  const recent = data.chats.filter((c) => c.kind === "main" && c.messageCount > 0 && !c.archived).sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false)).slice(0, 5);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto scroll-slim px-4 sm:px-8">
        <div className="mx-auto w-full max-w-[1180px] pb-8 pt-4 sm:pt-5">
          <p className="text-[14.5px] font-medium text-[#c9cf9a]">
            {dateLine} <span className="mx-1 text-[var(--dim)]">•</span> Keep growing, one leaf at a time.
          </p>
          <h1 className="rise mt-2 text-[44px] font-extrabold leading-[1.05] tracking-tight text-white sm:text-[50px]">
            {greetingWord()}, <span className="name-grad">{firstName}</span>
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed text-zinc-300">
            What will you focus on today? Twigora is ready to help you learn, plan and build.
          </p>

          {/* Weekly Focus — existing card and styling, scoped to the selected period. */}
          <section aria-label="Weekly Focus" className="mt-5 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]/80 shadow-[var(--shadow-card)]">
            <div className="grid lg:grid-cols-[1.3fr_1fr]">
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-[16px] font-bold text-white">
                    <Leaf size={17} className="text-[var(--accent)]" /> Weekly Focus
                  </h2>
                  <span className="relative">
                    <button type="button" onClick={() => setRangeOpen(!rangeOpen)} aria-haspopup="menu" aria-expanded={rangeOpen} aria-label="Choose time range"
                      className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-[12.5px] font-semibold text-zinc-200">
                      {rangeLabel} <ChevronDown size={13} className={rangeOpen ? "rotate-180 transition-transform" : "transition-transform"} />
                    </button>
                    {rangeOpen && (
                      <span role="menu" className="sheet-up absolute right-0 top-[calc(100%+6px)] z-30 block w-36 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-lift)]">
                        {(["today", "week", "lastWeek", "all"] as const).map((v) => (
                          <button key={v} type="button" role="menuitem" onClick={() => changeRange(v)}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${range === v ? "bg-[var(--surface2)] text-[var(--accent-soft)]" : "text-zinc-200 hover:bg-[var(--surface2)]"}`}>
                            {goalRangeLabels[v]} {range === v && <Check size={13} strokeWidth={3} />}
                          </button>
                        ))}
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-5">
                  <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: 122, height: 122 }}
                    role="img" aria-label={`${focus.pct}% ${goalMetric}`}>
                    <svg width="122" height="122" className="-rotate-90">
                      <defs>
                        <linearGradient id="focusRing" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#d9f99d" /><stop offset="55%" stopColor="#a3e635" /><stop offset="100%" stopColor="#f59e0b" />
                        </linearGradient>
                      </defs>
                      <circle cx="61" cy="61" r="52" fill="none" stroke="rgba(255,244,214,0.10)" strokeWidth="10" />
                      <circle cx="61" cy="61" r="52" fill="none" stroke="url(#focusRing)" strokeWidth="10" strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 52} strokeDashoffset={2 * Math.PI * 52 * (1 - focus.pct / 100)} className="ring-fill" />
                    </svg>
                    <span className="absolute text-center">
                      <span className="block text-[30px] font-extrabold leading-none text-white">{focus.pct}%</span>
                      <span className="mt-1 block text-[10.5px] leading-[12px] text-[var(--dim)]">
                        {range === "lastWeek" ? <><span className="block">of last week’s</span><span className="block">goals</span></> : goalMetric}
                      </span>
                    </span>
                  </span>
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[16.5px] font-bold leading-snug text-white">
                      {focus.total === 0 ? (addPeriod ? "Add your first goal" : range === "lastWeek" ? "No goals last week" : "No goals yet") : focus.done === focus.total ? "All goals done — great work" : `You're on a roll — ${focus.done} of ${focus.total} goals done`}
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[13.5px] text-[var(--dim)]">
                      {focus.done} of {focus.total} goals done • {rangeCount} questions asked {range === "all" ? "in total" : rangeLabel.toLowerCase()}
                      <span aria-hidden="true">•</span>
                      <span className="flex items-center gap-1 font-semibold text-orange-300">
                        <FlameIcon size={14} /> {stats.streak} day streak
                      </span>
                    </p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={focus.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${rangeLabel} goal progress`}>
                      <div className="progress-fill h-full rounded-full bg-gradient-to-r from-[#a3e635] to-[#f59e0b]" style={{ width: `${focus.pct}%` }} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t border-[var(--border)] p-5 sm:p-6 lg:border-l lg:border-t-0">
                {focus.checklist.length === 0 ? (
                  <div>
                    <p className="text-[14px] leading-relaxed text-[var(--dim)]">{addPeriod ? "Your checklist is empty. Add a goal below to get started." : "No goals in this period."}</p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {focus.checklist.map((n) => (
                      <li key={n.id}>
                        <div className="flex w-full items-center gap-2.5">
                          <button type="button" aria-label={n.done ? `Mark ${n.title} not done` : `Mark ${n.title} done`} aria-pressed={n.done}
                            onClick={() => toggleGoal.mutate({ nodeId: n.id, done: !n.done })}
                            className={`flex !h-6 !min-h-0 !w-6 !min-w-0 shrink-0 items-center justify-center self-center rounded-md ${n.done ? "bg-[var(--accent)] text-[#141a05]" : "border border-zinc-500 text-transparent hover:border-[var(--accent)]"}`}>
                            <Check size={13} strokeWidth={3.2} />
                          </button>
                          <span className={`min-w-0 flex-1 truncate text-[14.5px] font-medium ${n.done ? "text-zinc-300" : "text-white"}`}>{n.title}</span>
                          {(editingGoal?.id === n.id ? (
                            <form className="flex shrink-0 items-center gap-1" onSubmit={(e) => { e.preventDefault(); renameGoal.mutate({ nodeId: n.id, title: editingGoal.title.trim() }); }}>
                              <input autoFocus value={editingGoal.title} onChange={(e) => setEditingGoal({ id: n.id, title: e.target.value })} {...FIELDS.renameChecklistItem.title} aria-label="Edit goal name"
                                className="w-32 rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-2 py-1 text-[12.5px] text-white" />
                              <button type="submit" aria-label="Save goal name" className="rounded-lg bg-[var(--surface2)] px-2 py-1 text-[12px] font-bold text-[var(--accent-soft)]">Save</button>
                            </form>
                          ) : (
                            <span className="flex shrink-0 items-center gap-0.5">
                              <button type="button" aria-label={`Edit ${n.title}`} onClick={() => setEditingGoal({ id: n.id, title: n.title })} className="!min-h-0 rounded-md p-1.5 text-[var(--dim)] hover:text-white"><Pencil size={13} /></button>
                              <button type="button" aria-label={`Delete ${n.title}`} onClick={() => deleteGoal.mutate(n.id)} className="!min-h-0 rounded-md p-1.5 text-[var(--dim)] hover:text-red-300"><Trash2 size={13} /></button>
                            </span>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <form className="mt-4 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (addPeriod && newGoal.trim() && !addGoal.isPending) addGoal.mutate(newGoal.trim()); }}>
                  <input value={newGoal} onChange={(e) => setNewGoal(e.target.value)} {...FIELDS.addChecklistItem.title} disabled={!addPeriod} aria-label="Add a goal to the checklist"
                    placeholder={addPeriod ? "+ Add a goal…" : "Select Today or This week to add goals"} className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface2)]/60 px-3.5 py-2 text-[13px] text-white placeholder:text-[var(--dim)]" />
                  <button type="submit" disabled={!addPeriod || !newGoal.trim() || addGoal.isPending} className="shrink-0 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-[13px] font-bold text-[var(--accent-soft)] disabled:opacity-40">Add</button>
                </form>
                <button type="button" onClick={onChecklist} className="mt-3 flex items-center gap-1.5 text-[13.5px] font-semibold text-zinc-200 hover:text-white">
                  View all <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </section>

          {/* Quick actions — reference cards */}
          <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
            {actionCards.map(({ key, title, sub, Icon, tile, onClick, active }) => (
              <button key={key} type="button" onClick={onClick} aria-pressed={active ?? undefined}
                className={`card-hover flex items-center gap-3 rounded-2xl border bg-[var(--surface)]/80 px-4 py-3.5 text-left ${active ? "border-[var(--accent)]/60" : "border-[var(--border)] hover:border-[var(--accent)]/40"}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.35)] ${tile}`}>
                  <Icon size={21} strokeWidth={2.3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-white">{title}</span>
                  <span className="block truncate text-[12.5px] text-[var(--dim)]">{sub}</span>
                </span>
                <ArrowRight size={16} className="chevron-slide shrink-0 text-[var(--dim)]" />
              </button>
            ))}
          </div>

          {/* Continue where you left off */}
          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="text-[20px] font-bold text-white">Continue where you left off</h2>
            {continueItems.length > 3 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-semibold text-zinc-200 hover:text-white">
                {showAll ? "Show less" : "View all projects"} <ArrowRight size={14} />
              </button>
            )}
          </div>
          {continueItems.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-[var(--border)] p-6 text-center">
              <FolderOpen size={28} className="mx-auto text-[var(--accent)]" />
              <p className="mt-3 text-[var(--dim)]">No projects yet. Make one — like “Exam Notes” — files and chats stay in one place.</p>
              <button type="button" onClick={onNewProject} className={`${limeBtn} mx-auto mt-4`}><Plus size={16} /> {t.newProject}</button>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shownItems.map((item, i) => (
                <article key={item.key} style={{ animationDelay: `${i * 60}ms` }}
                  className="card-hover rise overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
                  <div className={`relative h-[108px] overflow-hidden ${item.cover}`}>
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : item.cover === "cover-leaf" ? (
                      <img src={moneyPlant} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
                    ) : null}
                    <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
                    {!item.imageUrl && coversBusy && (
                      <span className="skeleton absolute inset-0 flex items-center justify-center gap-2 text-[12px] font-semibold text-white/90">
                        <Sparkles size={14} className="text-[var(--accent)]" /> Creating image…
                      </span>
                    )}
                    {regenKey === item.key && (
                      <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/45 text-[12px] font-semibold text-white">
                        New image ban rahi hai…
                      </span>
                    )}
                    <span className={`absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.4)] ${item.tile.cls}`}>
                      <item.tile.Icon size={21} strokeWidth={2.3} />
                    </span>
                    <button type="button" disabled={regenCover.isPending}
                      onClick={() => regenCover.mutate({ kind: item.kind, id: item.id, key: item.key })}
                      aria-label={`Make a new AI image for ${item.title}`} title="New AI image"
                      className="tap absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75 disabled:opacity-50">
                      <Sparkles size={15} className="text-[var(--accent-soft)]" />
                    </button>
                    <span className="absolute bottom-3 left-4 rounded-full bg-black/55 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-sm">{item.label}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate text-[16.5px] font-bold text-white">{item.title}</h3>
                    <p className="mt-1 truncate text-[13px] text-[var(--dim)]">{item.sub}</p>
                    {item.pct !== null && (
                      <div className="mt-3.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={item.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${item.title} progress`}>
                          <div className="progress-fill h-full rounded-full bg-gradient-to-r from-[#2dd4bf] to-[var(--accent)]" style={{ width: `${item.pct}%` }} />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[var(--dim)]">{item.pct}%</span>
                      </div>
                    )}
                    <div className="mt-3.5 flex items-center justify-between">
                      <span className="text-[12.5px] text-[var(--dim)]">{item.pct !== null ? `${item.pct}% complete` : item.label}</span>
                      <button type="button" onClick={item.onClick} aria-label={`Continue ${item.title}`}
                        className="flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--accent-soft)] hover:text-[var(--accent)]">
                        Continue <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <button type="button" onClick={onNewProject} className={`${ghostBtn} mt-4`}><Plus size={16} /> {t.newProject}</button>

          {recent.length > 0 && (
            <>
              <h2 className="mt-9 text-[18px] font-bold text-white">{t.recentChats}</h2>
              <div className="mt-3 divide-y divide-[var(--border)] rounded-3xl border border-[var(--border)] bg-[var(--surface)]/80">
                {recent.map((c) => (
                  <button key={c.id} type="button" onClick={() => onChat(c.id)}
                    className="row-hover flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-[var(--surface2)]/60">
                    <MessageSquare size={17} className="shrink-0 text-[var(--accent)]" />
                    <span className="min-w-0 flex-1 truncate font-medium text-white">{displayTitle(c.title)}</span>
                    <span className="shrink-0 text-[12px] text-[var(--dim)]">{relDay(c.updatedAt)}</span>
                    <ChevronRight size={16} className="chevron-slide text-[var(--dim)]" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Composer pinned at the bottom, like the reference */}
      <div className="shrink-0 px-4 pb-safe sm:px-8">
        <div className="mx-auto w-full max-w-[1180px] pb-3">
          {mode && (
            <div className="pill-in mb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-2 rounded-full border border-[var(--accent)]/40 bg-[#232b10] px-3.5 py-1.5 text-[13px] font-bold text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" /> {modeMeta[mode].label}
                  <button type="button" aria-label={`${modeMeta[mode].label} mode off`} onClick={() => setMode(null)}
                    className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-zinc-200 hover:bg-white/20">
                    <X size={12} strokeWidth={3} />
                  </button>
                </span>
                <span className="text-[13px] text-[var(--dim)]">{modeMeta[mode].hint}</span>
              </div>
              {mode === "summary" && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2" role="group" aria-label="Choose a project for summary">
                  {data.projects.map((p) => (
                    <button key={p.id} type="button" aria-pressed={summaryProjectId === p.id}
                      onClick={() => { setSummaryProjectId(p.id); setFocusSignal((n) => n + 1); }}
                      className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-bold ${
                        summaryProjectId === p.id
                          ? "border-[var(--accent)]/60 bg-[#2a3312] text-[var(--accent-soft)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-white hover:border-[var(--accent)]/50"
                      }`}>
                      <FolderOpen size={13} /> {p.name}
                    </button>
                  ))}
                  {summaryProjectId !== null && (() => {
                    const projFiles = data.files.filter((f) => f.projectId === summaryProjectId);
                    if (projFiles.length === 0) return (
                      <span className="flex w-full flex-wrap items-center gap-2 text-[13px] text-[var(--dim)]">
                        This project has no files yet.
                        <button type="button" onClick={() => onProject(summaryProjectId)}
                          className="rounded-full border border-[var(--accent)]/50 px-3 py-1 text-[12.5px] font-bold text-[var(--accent-soft)] hover:bg-[var(--accent)]/10">
                          <Plus size={12} className="mr-1 inline" /> Add file
                        </button>
                      </span>
                    );
                    return (
                      <span className="flex w-full flex-col gap-1.5" role="group" aria-label="Choose a file for summary">
                        {projFiles.map((f) => (
                          <button key={f.id} type="button" disabled={busy}
                            onClick={() => { onAsk(`Summarize the file "${f.name}" in this project — short revision points.`, summaryProjectId); setMode(null); }}
                            className="row-hover flex w-full items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-left hover:border-[var(--accent)]/50 disabled:opacity-40">
                            <FileText size={16} className="shrink-0 text-[var(--accent)]" />
                            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-white">{f.name}</span>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--dim)]">
                              {Math.max(1, Math.round(f.content.length / 1024))} KB · {new Date(f.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                            </span>
                            <ChevronRight size={15} className="chevron-slide shrink-0 text-[var(--dim)]" />
                          </button>
                        ))}
                        <button type="button" disabled={busy}
                          onClick={() => { onAsk("Summarize all my notes in this project — short revision points.", summaryProjectId); setMode(null); }}
                          className="row-hover flex w-full items-center gap-2.5 rounded-2xl border border-dashed border-[var(--border)] px-3.5 py-2.5 text-left hover:border-[var(--accent)]/50 disabled:opacity-40">
                          <FolderOpen size={16} className="shrink-0 text-[var(--accent)]" />
                          <span className="flex-1 text-[13.5px] font-semibold text-white">Whole project</span>
                          <span className="font-mono text-[11px] text-[var(--dim)]">{projFiles.length} files</span>
                          <ChevronRight size={15} className="chevron-slide shrink-0 text-[var(--dim)]" />
                        </button>
                      </span>
                    );
                  })()}
                  {data.projects.length === 0 && (
                    <>
                      <span className="text-[13px] text-[var(--dim)]">No projects yet — make one, add notes, then summarize.</span>
                      <button type="button" onClick={onNewProject} className="rounded-full border border-[var(--accent)]/50 px-3.5 py-1.5 text-[13px] font-bold text-[var(--accent-soft)]">
                        <Plus size={13} className="mr-1 inline" /> {t.newProject}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          <Composer
            placeholder={mode ? modeMeta[mode].placeholder : "Ask Twigora anything..."}
            variant="home" busy={busy} autoFocus focusSignal={focusSignal}
            sendBlocked={mode === "summary" && !summaryProjectId}
            onStop={onStop} onNotice={onNotice}
            onSend={handleSend} />
          {busy && (
            <div className="mt-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4" role="status" aria-label="Preparing answer">
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                Preparing your answer…
              </p>
              <div className="skeleton mt-3 h-3.5 w-3/4 rounded-full" />
              <div className="skeleton mt-2 h-3.5 w-1/2 rounded-full" />
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[11.5px] text-[#8a877d]">
            <span>Twigora can make mistakes. Check important info.</span>
            <span className="flex items-center gap-2">
              <button type="button" onClick={onCreateRoadmap} className="hover:text-zinc-200">Roadmap</button> ·
              <button type="button" onClick={() => activateMode("summary")} className="hover:text-zinc-200">Summarize</button> ·
              <button type="button" onClick={() => activateMode("quiz")} className="hover:text-zinc-200">Quiz</button> ·
              <button type="button" onClick={() => activateMode("explain")} className="hover:text-zinc-200">Explain</button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardView({ data, onRoadmap, onProject, onChat, onSearch, onHome, onQuiz }: {
  data: State; onRoadmap: (id: number) => void; onProject: (id: number) => void;
  onChat: (id: number) => void; onSearch: () => void; onHome: () => void; onQuiz: () => void;
}) {
  const firstName = useFirstName();
  const stats = activityStats(data);
  const now = useGoalClock();
  const focus = weeklyFocus(data, "week", goalPeriodBounds(now));
  const dateLine = now.toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" });
  // Heatmap: last 18 weeks, columns = weeks, rows = Mon..Sun. Real counts.
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const start = new Date(monday); start.setDate(monday.getDate() - 17 * 7);
  const heatCols = Array.from({ length: 18 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = new Date(start); date.setDate(start.getDate() + w * 7 + d);
      return { date, count: stats.counts.get(dayKeyOf(date)) ?? 0, future: date > today, isToday: dayKeyOf(date) === dayKeyOf(today) };
    }));
  const heatCls = (n: number) => n === 0 ? "bg-[#23231c]" : n === 1 ? "bg-[#3f6212]" : n <= 3 ? "bg-[#65a30d]" : n <= 6 ? "bg-[#a3e635]" : "bg-[#d9f99d] shadow-[0_0_10px_rgba(198,241,53,0.55)]";
  const maxWeek = Math.max(1, ...stats.week.map((w) => w.count));
  const roadmaps = visibleRoadmaps(data).slice(0, 3);
  const quizChats = data.chats.filter((c) => !c.archived && (c.hasQuiz || /^quiz/i.test(c.title))).slice(0, 4);
  const badges = [
    { label: `${stats.streak}-Day Streak`, sub: "Keep it burning", Icon: FlameIcon, earned: stats.streak >= 1, cls: "text-orange-400 border-orange-400/50 bg-orange-400/10" },
    { label: "First Steps", sub: "Finish a lesson", Icon: Leaf, earned: data.roadmapNodes.some((n) => n.done), cls: "text-[var(--accent)] border-[var(--accent)]/50 bg-[var(--accent)]/10" },
    { label: "Quiz Taker", sub: "Start a quiz", Icon: CheckCircle2, earned: quizChats.length >= 1, cls: "text-purple-300 border-purple-400/50 bg-purple-400/10" },
    { label: "Roadmapper", sub: "Make a roadmap", Icon: MapIcon, earned: roadmaps.length >= 1, cls: "text-sky-300 border-sky-400/50 bg-sky-400/10" },
    { label: "7-Day Streak", sub: "Reach 7 days", Icon: Trophy, earned: stats.longest >= 7, cls: "text-amber-300 border-amber-400/50 bg-amber-400/10" },
  ];
  const card = "rounded-3xl border border-[var(--border)] bg-[var(--surface)]/85 p-5 shadow-[var(--shadow-card)]";
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 sm:px-8">
      <div className="mx-auto w-full max-w-[1180px] pt-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[30px] font-extrabold tracking-tight text-white sm:text-[34px]">{greetingWord()}, <span className="name-grad">{firstName}</span></h1>
            <p className="mt-1 text-[14px] text-[var(--dim)]">Here's your learning snapshot for {dateLine}. Keep the momentum going.</p>
          </div>
          <button type="button" onClick={onSearch} aria-label="Search chats, projects and roadmaps"
            className="flex w-full max-w-sm items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-left text-[13.5px] text-[var(--dim)] hover:border-[var(--accent)]/40 sm:w-auto">
            <Search size={16} /> <span className="flex-1">Search chats, projects, roadmaps…</span>
            <kbd className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-1.5 py-0.5 font-sans text-[10px] font-semibold">⌘ K</kbd>
          </button>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.9fr_1fr]">
          {/* Study Streak heatmap */}
          <section aria-label="Study Streak" className={card}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/15 text-orange-400"><FlameIcon size={20} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[17px] font-bold text-white">Study Streak</h2>
                <p className="text-[12.5px] text-[var(--dim)]">{now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} · {stats.streak} day streak</p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-[#2a3312] px-3 py-1.5 text-[12.5px] font-bold text-[var(--accent-soft)]">
                <FlameIcon size={14} /> {stats.streak} days
              </span>
            </div>
            <div className="mt-5 flex gap-2">
              <div className="flex w-7 shrink-0 flex-col text-[10.5px] leading-none text-[var(--dim)]" aria-hidden="true">
                <span className="mb-1 block h-[10.5px]">&nbsp;</span>              <div className="flex flex-1 flex-col gap-[3px]">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <span key={d} className="flex flex-1 items-center">{d}</span>
))}
</div>
</div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex gap-[3px] text-[10.5px] leading-none text-[var(--dim)]" aria-hidden="true">
                  {heatCols.map((col, w) => {
                    const first = col[0]?.date;
                    const prev = heatCols[w - 1]?.[0]?.date;
                    const show = first && (w === 0 || first.getMonth() !== prev?.getMonth());
                    return (
                      <span key={w} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
                        {show ? first.toLocaleDateString("en-IN", { month: "short" }) : ""}
                      </span>
                    );
                  })}
                </div>
                <div className="flex gap-[3px]" role="img" aria-label={`Activity heatmap, last 18 weeks. ${stats.totalDays} active days, longest streak ${stats.longest} days.`}>
                  {heatCols.map((col, w) => (
                    <div key={w} className="flex flex-1 flex-col gap-[3px]">
                      {col.map((cell, d) => (
                        <span key={d} title={`${cell.date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} — ${cell.count} questions`}
                          className={`aspect-square w-full rounded-[3px] ${cell.future ? "bg-transparent" : heatCls(cell.count)} ${cell.isToday ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[#14130e]" : ""}`} />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {stats.totalDays === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] px-4 py-3 text-[13px] leading-relaxed text-[var(--dim)]">
                Your study activity will appear here. Ask your first question today and this grid
                starts filling up — one green square per study day.
              </p>
            ) : (
              <p className="mt-3 text-[12px] text-[var(--dim)]">
                Each square is one day. Today is outlined — ask a question to keep the streak alive.
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--dim)]">
              <span className="flex items-center gap-1.5">Less
                {[0, 1, 2, 4, 7].map((n) => <span key={n} className={`h-3 w-3 rounded-[3px] ${heatCls(n)}`} />)} More
              </span>
              <span className="text-right">
                Total active days: <strong className="text-[var(--accent-soft)]">{stats.totalDays}</strong><br />
                Longest streak: <strong className="text-[var(--accent-soft)]">{stats.longest} days</strong>
              </span>
            </div>
          </section>

          {/* Weekly Focus ring */}
          <section aria-label="Weekly Focus" className={card}>
            <h2 className="text-[17px] font-bold text-white">Weekly Focus</h2>
            <p className="text-[12.5px] text-[var(--dim)]">
              {stats.week[0]?.date.toLocaleDateString("en-IN", { month: "short", day: "numeric" })} – {stats.week[6]?.date.toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
            </p>
            <div className="mt-3 flex justify-center">
              <span className="relative inline-flex items-center justify-center" style={{ width: 168, height: 168 }}
                role="img" aria-label={`${focus.pct}% of weekly goal, ${focus.done} of ${focus.total} checklist goals done`}>
                <svg width="168" height="168" className="-rotate-90">
                  <circle cx="84" cy="84" r="72" fill="none" stroke="var(--surface2)" strokeWidth="11" />
                  <circle cx="84" cy="84" r="72" fill="none" stroke="var(--accent)" strokeWidth="11" strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 72} strokeDashoffset={2 * Math.PI * 72 * (1 - focus.pct / 100)} className="ring-fill" />
                </svg>
                <span className="absolute text-center">
                  <span className="block text-[38px] font-extrabold leading-none text-white">{focus.pct}%</span>
                  <span className="mt-1.5 block text-[13px] font-semibold text-zinc-200">{focus.done} of {focus.total}</span>
                  <span className="block text-[11px] text-[var(--dim)]">checklist goals done</span>
                </span>
              </span>
            </div>
            <div className="mt-2 flex justify-center gap-3" aria-hidden="true">
              {stats.week.map((w, i) => (
                <span key={i} className="flex flex-col items-center gap-1 text-[10.5px] text-[var(--dim)]">
                  {"MTWTFSS"[i]}
                  <span className={`h-1.5 w-1.5 rounded-full ${w.count > 0 ? "bg-[var(--accent)] shadow-[0_0_6px_rgba(198,241,53,0.8)]" : "bg-zinc-600"}`} />
                </span>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 divide-x divide-[var(--border)] border-t border-[var(--border)] pt-4 text-center">
              <div>
                <p className="text-[11.5px] text-[var(--dim)]">Questions this week</p>
                <p className="mt-0.5 text-[19px] font-extrabold text-white">{stats.weekTotal}</p>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--dim)]">Active days</p>
                <p className="mt-0.5 text-[19px] font-extrabold text-white">{stats.week.filter((w) => w.count > 0).length} / 7</p>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {/* Activity bars */}
          <section aria-label="Activity this week" className={card}>
            <h2 className="text-[16px] font-bold text-white">Activity</h2>
            <p className="text-[12.5px] text-[var(--dim)]">Questions asked each day</p>
            <div className="mt-5 flex h-36 items-end gap-2.5">
              {stats.week.map((w, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--dim)]">{w.count || ""}</span>
                  <div className={`w-full rounded-t-lg ${w.count ? "bg-gradient-to-t from-[#4d7c0f] to-[#c6f135] shadow-[0_0_14px_rgba(198,241,53,0.25)]" : "bg-[var(--surface2)]"}`}
                    style={{ height: `${Math.max(6, (w.count / maxWeek) * 104)}px` }} />
                  <span className="text-[11px] text-[var(--dim)]">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-[var(--border)] pt-3 text-[13px] text-[var(--dim)]">
              Total this week <strong className="text-[16px] text-white">{stats.weekTotal} questions</strong>
            </p>
          </section>

          {/* Roadmap progress */}
          <section aria-label="Roadmap Progress" className={card}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-bold text-white">Roadmap Progress</h2>
                <p className="text-[12.5px] text-[var(--dim)]">Your active paths</p>
              </div>
              <button type="button" onClick={onHome} className="flex items-center gap-1 text-[12.5px] font-semibold text-zinc-200 hover:text-white">View all <ChevronRight size={13} /></button>
            </div>
            {roadmaps.length === 0 ? (
              <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--dim)]">No roadmap yet — make one from Home and progress will show here.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {roadmaps.map((r) => {
                  const nodes = learnableNodes(data, r.id);
                  const done = nodes.filter((n) => n.done).length;
                  const pct = nodes.length ? Math.round((done / nodes.length) * 100) : 0;
                  const nextNode = nodes.find((n) => !n.done);
                  const tile = roadmapTile(r.title);
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => onRoadmap(r.id)} className="w-full text-left">
                        <span className="flex items-center gap-3">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${tile.cls}`}><tile.Icon size={19} strokeWidth={2.3} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14.5px] font-bold text-white">{r.title}</span>
                            <span className="block text-[12px] text-[var(--dim)]">{done} of {nodes.length} subtopics</span>
                          </span>
                          <span className="text-[16px] font-extrabold text-[var(--accent-soft)]">{pct}%</span>
                        </span>
                        <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                          <span className="progress-fill block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="mt-1.5 flex items-center justify-between text-[12px] text-[var(--dim)]">
                          {nextNode ? `Next: ${nextNode.title}` : "All subtopics done"} <ChevronRight size={13} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {roadmaps[0] && (
              <button type="button" onClick={() => onRoadmap(roadmaps[0]?.id ?? 0)}
                className="mt-4 flex w-full items-center justify-center gap-1.5 text-[13.5px] font-bold text-[var(--accent-soft)]">
                Continue roadmap <ChevronRight size={14} />
              </button>
            )}
          </section>

          {/* Quizzes */}
          <section aria-label="Quizzes" className={card}>
            <h2 className="text-[16px] font-bold text-white">Quizzes</h2>
            <p className="text-[12.5px] text-[var(--dim)]">Your recent quiz chats</p>
            {quizChats.length === 0 ? (
              <div className="mt-4">
                <p className="text-[13.5px] leading-relaxed text-[var(--dim)]">No quiz yet. Make a five-question quiz from Home.</p>
                <button type="button" onClick={onQuiz} className={`${limeBtn} mt-4`}><CheckCircle2 size={15} /> Make quiz</button>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border)]">
                {quizChats.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onChat(c.id)} className="flex w-full items-center gap-3 py-3 text-left">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-500/20 text-purple-300"><CheckCircle2 size={17} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-white">{displayTitle(c.title)}</span>
                        <span className="block text-[12px] text-[var(--dim)]">{relDay(c.updatedAt)} · {c.messageCount} messages</span>
                      </span>
                      <ChevronRight size={15} className="shrink-0 text-[var(--dim)]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[1.9fr_1fr]">
          {/* Continue learning */}
          <section aria-label="Continue Learning" className={card}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-bold text-white">Continue Learning</h2>
                <p className="text-[12.5px] text-[var(--dim)]">Pick up where you left off</p>
              </div>
              <button type="button" onClick={onHome} className="flex items-center gap-1 text-[12.5px] font-semibold text-[var(--accent-soft)]">View all <ChevronRight size={13} /></button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[...data.projects].sort((a, b) => a.id - b.id).slice(0, 3).map((p) => {
                const tile = projectTile(p.name);
                const latest = data.chats.filter((c) => c.projectId === p.id && c.kind === "main" && c.messageCount > 0)
                  .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0];
                return (
                  <button key={p.id} type="button" onClick={() => onProject(p.id)}
                    className="card-hover overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface2)]/50 text-left">
                    <span className={`relative block h-[96px] overflow-hidden ${/revision|plan/i.test(p.name) ? "cover-purple" : /personal/i.test(p.name) ? "cover-amber" : "cover-leaf"}`}>
                      {p.imageUrl
                        ? <img src={p.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                        : !/revision|plan|personal/i.test(p.name) && <img src={moneyPlant} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
                      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
                      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">{p.name}</span>
                      <span className={`absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-lg ${tile.cls}`}><tile.Icon size={17} strokeWidth={2.3} /></span>
                    </span>
                    <span className="block p-3.5">
                      <span className="block truncate text-[14.5px] font-bold text-white">{latest ? displayTitle(latest.title) : p.name}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-[var(--dim)]">{p.fileCount} files · {p.chatCount} chats</span>
                      <span className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--dim)]">
                        {latest ? `Updated ${relDay(latest.updatedAt)}` : "Start here"}
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[#141a05]"><ArrowRight size={13} strokeWidth={2.8} /></span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Achievements — earned only from real activity */}
          <section aria-label="Achievements" className={card}>
            <h2 className="text-[16px] font-bold text-white">Achievements</h2>
            <p className="text-[12.5px] text-[var(--dim)]">Your latest badges</p>
            <div className="mt-4 flex flex-wrap gap-4">
              {badges.map((b) => (
                <div key={b.label} className={`flex w-[72px] flex-col items-center text-center ${b.earned ? "" : "opacity-40 grayscale"}`}>
                  <span className={`flex h-14 w-14 items-center justify-center rounded-full border-2 ${b.earned ? b.cls : "border-zinc-600 bg-[var(--surface2)] text-zinc-400"}`}>
                    <b.Icon size={24} />
                  </span>
                  <span className="mt-2 text-[11.5px] font-bold leading-tight text-white">{b.earned ? b.label : "Locked"}</span>
                  <span className="mt-0.5 text-[10.5px] leading-tight text-[var(--dim)]">{b.sub}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-[var(--border)] pt-4">
              <p className="flex items-center justify-between text-[12.5px] text-[var(--dim)]">
                <span>Next badge: 7-Day Streak</span>
                <span className="font-semibold text-zinc-200">{Math.min(stats.longest, 7)} / 7</span>
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                <div className="progress-fill h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (stats.longest / 7) * 100)}%` }} />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ProjectView({ data, projectId, invalidate, onErr, onChat, onAsk, busy, onStop, onDeleted, onNotice, onRoadmap, onCreateRoadmap, onOpenBranch, onBack, onNew, onOpenFile, onAnalyze, analyzing }: {
  data: State; projectId: number; invalidate: () => void; onErr: (e: Error) => void; onNotice: (t: string) => void;
  onChat: (id: number) => void; onAsk: (t: string, attachments?: ChatAttachment[]) => void; busy: boolean; onStop?: () => void; onDeleted: () => void;
  onRoadmap: (id: number) => void; onCreateRoadmap: () => void; onOpenBranch: (id: number) => void; onBack: () => void;
  onNew: (kind: ProjectItemKind) => void; onOpenFile: (file: FileRow) => void; onAnalyze: (file: FileRow) => void; analyzing: boolean;
}) {
  const project: Project | undefined = data.projects.find((p) => p.id === projectId);
  const files = data.files.filter((f) => f.projectId === projectId);
  const chats = projectChats(data, projectId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteProject = useMutation({
    mutationFn: () => api.deleteProject({ projectId }),
    onSuccess: () => { invalidate(); onDeleted(); onNotice(L("Project deleted.","Project delete ho gaya.","प्रोजेक्ट हटा दिया गया।")); }, onError: onErr,
  });
  const deleteFile = useMutation({
    mutationFn: (fileId: number) => api.deleteFile({ fileId }),
    onSuccess: () => { invalidate(); onNotice(L("File removed.","File hata di.","फ़ाइल हटा दी गई।")); }, onError: onErr,
  });
  if (!project) return <p className="p-8 text-[var(--dim)]">{L("Project not found — choose another from the sidebar.","Project nahi mila — sidebar se doosra chuno.","प्रोजेक्ट नहीं मिला — साइडबार से दूसरा चुनें।")}</p>;

  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-8 pt-6 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-[var(--dim)]">
          <button type="button" onClick={onBack} aria-label="Back to all projects"
            className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-semibold text-zinc-200">
            <ArrowLeft size={14} /> {L("Back","Bahar","वापस")}
          </button>
          <button type="button" onClick={onBack} className="font-semibold text-zinc-300 hover:text-white">Projects</button>
          <span>›</span>
          <span className="flex items-center gap-1.5 font-semibold text-white"><FolderOpen size={14} className="text-[var(--accent)]" /> {project.name}</span>
        </div>
        {project.imageUrl && (
          <div className="relative mb-5 overflow-hidden rounded-3xl border border-[var(--border)]">
            <img src={project.imageUrl} alt="" className="h-36 w-full object-cover sm:h-44" />
            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-4 rounded-full bg-black/55 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-sm">{project.name}</span>
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">{project.name}</h1>
            {project.description && <p className="mt-1.5 max-w-lg text-[15px] text-[var(--dim)]">{project.description}</p>}
            <p className="mt-2 font-mono text-xs text-[var(--dim)]">{files.length} {files.length === 1 ? "item" : "items"} · {chats.length} {chats.length === 1 ? "chat" : "chats"}</p>
          </div>
          {confirmDelete ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-red-300">Chats, files, notes and roadmaps in this project will also be deleted. This cannot be undone.</span>
              <button type="button" disabled={deleteProject.isPending} onClick={() => deleteProject.mutate()} className="rounded-full bg-red-500 px-4 py-2.5 font-bold text-white disabled:opacity-60">{deleteProject.isPending ? "Deleting…" : L("Yes, delete","Pakka delete karo","हाँ, हटाएँ")}</button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={ghostBtn}>{L("Cancel","Cancel","रद्द करें")}</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2.5 font-semibold text-[var(--dim)]">
              <Trash2 size={15} /> {L("Delete project","Delete project","प्रोजेक्ट हटाएँ")}
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={onCreateRoadmap}
            className="flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 px-3.5 py-1.5 text-[13.5px] font-semibold text-[var(--accent-soft)] hover:bg-[#232b10]">
            <MapIcon size={15} /> {L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")}
          </button>
          <span className="self-center text-sm text-[var(--dim)]">{L("Ask a normal question below, or make a full chapter-wise roadmap.","Normal sawal neeche poochho, ya poora chapter-wise roadmap banao.","नीचे सामान्य सवाल पूछें, या पूरा अध्याय-वार रोडमैप बनाएँ।")}</span>
        </div>
        {visibleRoadmaps(data, projectId).length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {visibleRoadmaps(data, projectId).map((r) => {
              const nodes = learnableNodes(data, r.id);
              const done = nodes.filter((n) => n.done).length;
              return (
                <button key={r.id} type="button" onClick={() => onRoadmap(r.id)}
                  className="card-hover group rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left hover:border-[var(--accent)]/50">
                  <span className="flex items-center gap-3">
                    <ProgressRing done={done} total={nodes.length} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-bold text-white"><MapIcon size={17} className="shrink-0 text-[var(--accent)]" /><span className="truncate">{r.title}</span></span>
                      <span className="mt-1 block text-sm text-[var(--dim)]">{done}/{nodes.length} subtopics done</span>
                    </span>
                    <ChevronRight size={17} className="chevron-slide shrink-0 text-[var(--dim)]" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-6">
          <Composer placeholder={L(`Ask from your ${project.name} files...`,`Apni ${project.name} files se poochho...`,`अपनी ${project.name} फ़ाइलों से पूछें...`)} variant="home" busy={busy} onSend={onAsk} onStop={onStop} onNotice={onNotice} />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Notes &amp; Files</h2>
              <ProjectNewMenu projectName={project.name} onSelect={onNew} />
            </div>
            <p className="mt-1.5 text-sm text-[var(--dim)]">Write a note or upload a text file. Project chats can use this project's notes and files.</p>
            <div className="mt-4 space-y-3">
              {files.map((f) => (
                <FileCard key={f.id} file={f} onDelete={() => deleteFile.mutate(f.id)}
                  onOpen={() => onOpenFile(f)} onAsk={f.fileType === "note" || f.content.trim() ? () => onAnalyze(f) : undefined}
                  askBusy={analyzing} />
              ))}
              {files.length === 0 && (<div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center"><FileText size={26} className="mx-auto text-[var(--accent)]" /><p className="mt-3 text-sm text-[var(--dim)]">No notes or files yet. Use + New to add one.</p></div>)}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">{L("Chats in this project","Chats in this project","इस प्रोजेक्ट की चैट")}</h2>
            <div className="mt-4 space-y-3">
              {chats.map((c: ChatRow) => (
                <button key={c.id} type="button" onClick={() => onChat(c.id)}
                  className="card-hover group flex w-full items-center gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-left hover:border-[var(--accent)]/50">
                  <MessageSquare size={18} className="shrink-0 text-[var(--accent)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{displayTitle(c.title)}</span>
                    <span className="block text-xs text-[var(--dim)]">{new Date(c.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </span>
                  <ChevronRight size={16} className="text-[var(--dim)]" />
                </button>
              ))}
              {chats.length === 0 && (<div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center"><MessageSquare size={26} className="mx-auto text-[var(--accent)]" /><p className="mt-3 text-sm text-[var(--dim)]">{L("Ask your first question in the box above — the chat saves here, with its branches.","Upar wale box se pehla sawal poochho — chat yahin save hogi, branches ke saath.","ऊपर वाले बॉक्स से पहला सवाल पूछें — चैट यहीं सहेजी जाएगी, शाखाओं के साथ।")}</p></div>)}
            </div>
            {data.chats.some((c) => c.projectId === projectId && c.kind === "sub") && (
              <>
                <h2 className="mt-8 flex items-center gap-2 text-lg font-bold text-white"><Leaf size={18} className="text-[var(--accent)]" /> {L("Branches","Branches","शाखाएँ")}</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">{L("Named branches — open them here for revision.","Named branches — revision ke liye yahi se kholo.","नाम वाली शाखाएँ — पुनरावृत्ति के लिए यहीं से खोलें।")}</p>
                <div className="mt-3 space-y-2">
                  {data.chats.filter((c) => c.projectId === projectId && c.kind === "sub").map((c) => (
                    <button key={c.id} type="button" onClick={() => onOpenBranch(c.id)}
                      className="card-hover group flex w-full items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left hover:border-[var(--accent)]/50">
                      <CornerDownRight size={15} className="shrink-0 text-[var(--accent)]" />
                      <span className="min-w-0 flex-1 truncate font-medium text-white">{displayTitle(c.title)}</span>
                      <ChevronRight size={15} className="text-[var(--dim)]" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ProjectNewMenu({ projectName, onSelect, sidebar }: { projectName: string; onSelect: (kind: ProjectItemKind) => void; sidebar?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: PointerEvent) => { if (e.target instanceof Node && !wrap.current?.contains(e.target)) setOpen(false); };
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const choices = [
    { kind: "chat", label: "New AI chat", Icon: MessageSquare },
    { kind: "note", label: "New note", Icon: NotebookPen },
    { kind: "upload", label: "Upload file", Icon: Upload },
  ] as const;
  return <div ref={wrap} className={sidebar ? "mt-1 px-1" : "relative shrink-0"}>
    <button type="button" ref={trigger} aria-expanded={open} aria-label={`New item in ${projectName}`} onClick={() => setOpen(!open)}
      className={sidebar ? "row-hover flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13.5px] font-semibold text-[var(--accent-soft)] hover:bg-[var(--surface2)]" : `${limeBtn} px-3.5 py-1.5 text-sm`}>
      <Plus size={15} /> New {sidebar && <ChevronDown size={13} className="ml-auto" />}
    </button>
    {open && <div role="group" aria-label={`Create in ${projectName}`}
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 ${sidebar ? "mt-1" : "absolute right-0 top-[calc(100%+6px)] z-30 w-44 shadow-[var(--shadow-lift)]"}`}>
      {choices.map(({ kind, label, Icon }) => <button key={kind} type="button" onClick={() => { setOpen(false); onSelect(kind); }}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold text-white hover:bg-[var(--surface2)]">
        <Icon size={15} className="shrink-0 text-[var(--accent-soft)]" /> {label}
      </button>)}
    </div>}
  </div>;
}

function NewProjectChatModal({ project, onClose, onCreated }: { project: Project; onClose: () => void; onCreated: (id: number) => void }) {
  const [title, setTitle] = useState("");
  const create = useMutation({ mutationFn: () => api.createProjectChat({ projectId: project.id, title: title.trim() }), onSuccess: (r) => onCreated(r.id) });
  return <Modal title="New AI chat" onClose={onClose}>
    <form onSubmit={(e) => { e.preventDefault(); if (title.trim() && !create.isPending) create.mutate(); }}>
      <p className="mb-4 text-sm text-[var(--dim)]">This chat will be saved in {project.name}.</p>
      <label className="block text-sm font-semibold text-white" htmlFor="project-chat-title">Chat name</label>
      <input autoFocus id="project-chat-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Heap Notes" className={`${inputCls} mt-2`} />
      {create.error && <p role="alert" className="mt-3 text-sm text-red-200">{create.error.message}</p>}
      <button type="submit" disabled={!title.trim() || create.isPending} className={`${limeBtn} mt-5 w-full`}>{create.isPending ? "Creating…" : "Create chat"}</button>
    </form>
  </Modal>;
}

function FileCard({ file, onDelete, onOpen, onAsk, askBusy }: {
  file: FileRow; onDelete: () => void; onOpen: () => void; onAsk?: () => void; askBusy?: boolean;
}) {
  const note = file.fileType === "note";
  const Icon = note ? NotebookPen : Paperclip;
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="card-hover rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]"><Icon size={19} /></span>
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left hover:text-[var(--accent-soft)]">
          <span className="block truncate font-semibold text-white">{file.name}</span>
          <span className="mt-0.5 block text-xs text-[var(--dim)]">{note ? "Note" : `File · ${file.fileType.toUpperCase()}`}</span>
        </button>
        <button type="button" aria-label={`Delete ${note ? "note" : "file"} ${file.name}`} onClick={() => setConfirmDelete(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--dim)]"><Trash2 size={15} /></button>
      </div>
      {confirmDelete && <div className="mt-3 rounded-xl border border-red-400/25 p-3 text-sm text-zinc-200">
        <p>{note ? "Delete this note?" : "Delete this file and its analysis chat?"}</p>
        <div className="mt-2 flex gap-3">
          <button type="button" className="font-semibold text-red-300" onClick={() => { setConfirmDelete(false); onDelete(); }}>Yes, delete</button>
          <button type="button" className="font-semibold text-zinc-200" onClick={() => setConfirmDelete(false)}>Cancel</button>
        </div>
      </div>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onOpen} className="text-sm font-semibold text-[var(--accent-soft)]">{note ? "Open note" : "View file"}</button>
        {onAsk && <button type="button" disabled={askBusy} onClick={onAsk} className="flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-soft)] disabled:opacity-50">
          <Sparkles size={13} /> Analyze with AI</button>}
      </div>
    </div>
  );
}

function NoteEditor({ projectId, projectName, file, onClose, onSaved, onAnalyze, analyzing, analyzeError }: {
  projectId: number; projectName: string; file?: FileRow; onClose: () => void; onSaved: () => void;
  onAnalyze?: () => void; analyzing?: boolean; analyzeError?: string;
}) {
  const [title, setTitle] = useState(file?.name ?? "");
  const [content, setContent] = useState(file?.content ?? "");
  const save = useMutation({
    mutationFn: () => file
      ? api.editNote({ noteId: file.id, title: title.trim(), content, version: file.noteVersion ?? 0 })
      : api.createNote({ projectId, title: title.trim(), content }),
    onSuccess: onSaved,
  });
  return (
    <Modal title={file ? "Edit note" : "New note"} onClose={onClose}>
      <p className="mb-4 text-sm text-[var(--dim)]">Note in {projectName}</p>
      <label className="block text-sm font-semibold text-white" htmlFor="note-title">Note title</label>
      <input id="note-title" autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={`${inputCls} mt-2`} />
      <label className="mt-4 block text-sm font-semibold text-white" htmlFor="note-text">Note content</label>
      <textarea id="note-text" value={content} maxLength={60000} rows={7} onChange={(e) => setContent(e.target.value)} className={`${inputCls} mt-2 resize-y`} />
      {save.error && <p role="alert" className="mt-3 rounded-2xl bg-red-400/10 px-3.5 py-2.5 text-sm text-red-200">{save.error.message}</p>}
      <button type="button" disabled={!title.trim() || save.isPending} onClick={() => save.mutate()} className={`${limeBtn} mt-5 w-full`}>
        {save.isPending ? "Saving…" : "Save note"}
      </button>
      {onAnalyze && <button type="button" disabled={analyzing || save.isPending || title.trim() !== file?.name || content !== file?.content}
        onClick={onAnalyze} className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-soft)] disabled:opacity-50"><Sparkles size={15} /> Analyze with AI</button>}
      {onAnalyze && (title.trim() !== file?.name || content !== file?.content) && <p className="mt-1 text-xs text-[var(--dim)]">Save your changes before analyzing this note.</p>}
      {analyzeError && <p role="alert" className="mt-2 text-sm text-red-200">{analyzeError}</p>}
    </Modal>
  );
}

function AddFileModal({ projectId, projectName, onClose, invalidate, onErr, onNotice }: {
  projectId: number; projectName: string; onClose: () => void; invalidate: () => void; onErr: (e: Error) => void; onNotice: (t: string) => void;
}) {
  const [draft, setDraft] = useState<{ name: string; content: string; fileType: string } | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const selection = useRef(0);
  const add = useMutation({
    mutationFn: (file: NonNullable<typeof draft>) => api.addFile({ projectId, ...file }),
    onSuccess: () => { invalidate(); onClose(); onNotice("Text file uploaded."); },
    onError: onErr,
  });
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const current = ++selection.current;
    setDraft(null); setError(""); setReading(false); add.reset();
    if (!f) return;
    const type = f.name.match(/\.(txt|md|csv|json)$/i)?.[1]?.toLowerCase();
    if (!type) { setError("Choose TXT, Markdown, CSV or JSON. For PDFs, paste the text into a note."); return; }
    if (f.size > 240000) { setError("Choose a text file with up to 60,000 characters."); return; }
    setReading(true);
    try {
      const content = await f.text();
      if (current !== selection.current) return;
      if (!content.trim() || content.length > 60000) { setError("The file must contain 1–60,000 characters."); return; }
      setDraft({ name: f.name.slice(0, 160), content, fileType: type });
    } catch { if (current === selection.current) setError("Could not read this file. Try another text file."); }
    finally { if (current === selection.current) setReading(false); }
  };
  return (
    <Modal title="Upload file" onClose={onClose}>
      <p className="mb-4 text-sm text-[var(--dim)]">Upload to {projectName}</p>
      <label className="block text-sm font-semibold text-white" htmlFor="file-picker">Choose a TXT, Markdown, CSV or JSON file</label>
      <input id="file-picker" type="file" accept=".txt,.md,.csv,.json" onChange={pick} disabled={add.isPending}
        className="mt-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-white" />
      <p className="mt-3 text-sm text-[var(--dim)]">PDFs are not uploaded or read. Use New note to paste text from a PDF.</p>
      {draft && <p className="mt-3 text-sm text-[var(--dim)]">{draft.name} · {draft.content.length.toLocaleString()} characters</p>}
      {(error || add.error) && <p role="alert" className="mt-3 rounded-2xl bg-red-400/10 px-3.5 py-2.5 text-sm text-red-200">{error || add.error?.message}</p>}
      <button type="button" disabled={!draft || reading || add.isPending} onClick={() => draft && add.mutate(draft)} className={`${limeBtn} mt-5 w-full`}>
        {reading ? "Reading…" : add.isPending ? "Uploading…" : "Upload file"}
      </button>
    </Modal>
  );
}

function NewProjectModal({ onClose, invalidate, onErr, onCreated }: {
  onClose: () => void; invalidate: () => void; onErr: (e: Error) => void; onCreated: (id: number) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useMutation({
    mutationFn: () => api.createProject({ name: name.trim(), description: description.trim() }),
    onSuccess: async (r) => { await invalidate(); onCreated(r.id); }, onError: onErr,
  });
  return (
    <Modal title={L("New project","New project","नया प्रोजेक्ट")} onClose={onClose}>
      <label className="block text-sm font-semibold text-white" htmlFor="project-name">{L("Project name","Project ka naam","प्रोजेक्ट का नाम")}</label>
      <input {...FIELDS.createProject.name} id="project-name" aria-label="Project name" value={name} autoFocus
        onChange={(e) => setName(e.target.value)} placeholder={L("e.g. Exam Notes, YouTube Scripts","jaise: Exam Notes, YouTube Scripts","जैसे: Exam Notes, YouTube Scripts")} className={`${inputCls} mt-2`} />
      <label className="mt-4 block text-sm font-semibold text-white" htmlFor="project-desc">{L("Short detail (optional)","Chhoti si detail (optional)","छोटा विवरण (वैकल्पिक)")}</label>
      <input {...FIELDS.createProject.description} id="project-desc" aria-label="Project description" value={description}
        onChange={(e) => setDescription(e.target.value)} placeholder={L("What will this project hold?","Is project me kya rahega?","इस प्रोजेक्ट में क्या रहेगा?")} className={`${inputCls} mt-2`} />
      {!name.trim() && <p className="mt-3 text-sm text-[var(--dim)]">{L("Give it a name, then add files and chats.","Naam do, phir files aur chats isme jod sakte ho.","नाम दें, फिर इसमें फ़ाइलें और चैट जोड़ सकते हैं।")}</p>}
      <button type="button" disabled={!name.trim() || create.isPending} onClick={() => create.mutate()} className={`${limeBtn} mt-5 w-full`}>
        {create.isPending ? <>{L("Creating…","Ban raha hai…","बन रहा है…")}</> : L("Create project","Project banao","प्रोजेक्ट बनाएँ")}
      </button>
    </Modal>
  );
}

function SaveReplyToNote({ message, chat, files, onClose, onSaved }: {
  message: Msg; chat: ChatRow; files: FileRow[]; onClose: () => void; onSaved: () => void;
}) {
  const notes = files.filter((f) => f.fileType === "note" && (chat.projectId == null || f.projectId === chat.projectId));
  const [selected, setSelected] = useState<number | null>(notes.find((n) => n.id === chat.noteId)?.id ?? (notes.length === 1 ? notes[0].id : null));
  const [draft, setDraft] = useState(message.content.replace(/\[\[roadmap:[^\]]+\]\]/gi, "").trim());
  const append = useMutation({
    mutationFn: () => api.appendReplyToNote({ noteId: selected, messageId: message.id, content: draft.trim() }),
    onSuccess: onSaved,
  });
  const createAndSave = useMutation({
    mutationFn: async () => {
      const projectId = chat.projectId ?? files[0]?.projectId;
      if (!projectId) throw new Error("Create a project first, then save this reply to a note in it.");
      const note = await api.createNote({ projectId, title: "Saved replies", content: draft.trim() });
      return note;
    },
    onSuccess: onSaved,
  });
  return (
    <Modal title="Save reply to note" onClose={onClose}>
      <label className="block text-sm font-semibold text-white" htmlFor="reply-note">Choose an existing note</label>
      <select id="reply-note" className={`${inputCls} mt-2`} value={selected ?? ""} onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Select a note</option>
        {notes.map((n) => <option value={n.id} key={n.id}>{n.name}</option>)}
      </select>
      {notes.length === 0 && <p className="mt-2 text-sm text-[var(--dim)]">No note yet — create one below and this reply will be saved in it.</p>}
      <label className="mt-4 block text-sm font-semibold text-white" htmlFor="reply-note-content">Preview and edit text to append</label>
      <textarea id="reply-note-content" value={draft} maxLength={60000} rows={7} onChange={(e) => setDraft(e.target.value)} className={`${inputCls} mt-2 resize-y`} />
      <p className="mt-2 text-sm text-[var(--dim)]">This adds to the end of the note. It does not replace existing text.</p>
      {(append.error || createAndSave.error) && <p role="alert" className="mt-3 rounded-2xl bg-red-400/10 px-3.5 py-2.5 text-sm text-red-200">{(append.error || createAndSave.error)?.message}</p>}
      {notes.length === 0 ? (
        <button type="button" disabled={!draft.trim() || createAndSave.isPending} onClick={() => createAndSave.mutate()} className={`${limeBtn} mt-5 w-full`}>
          {createAndSave.isPending ? "Creating note…" : "Create note and save reply"}
        </button>
      ) : (
        <button type="button" disabled={!selected || !draft.trim() || append.isPending} onClick={() => append.mutate()} className={`${limeBtn} mt-5 w-full`}>
          {append.isPending ? "Saving…" : "Append to note"}
        </button>
      )}
    </Modal>
  );
}

function ActionRow({ text, onNotice, onSubChat, branchCount, active, onExplainSimply, explainLabel, explainBusy, onSaveNote, onRegenerate, regenerateBusy }: {
  text: string; onNotice: (t: string) => void;
  onSubChat?: () => void; branchCount?: number; active?: boolean;
  onExplainSimply?: () => void; explainLabel?: string; explainBusy?: boolean; onSaveNote?: () => void;
  onRegenerate?: () => void; regenerateBusy?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { if (speaking) window.speechSynthesis?.cancel(); }, [speaking]);
  const toggleRead = () => {
    if (!("speechSynthesis" in window)) { onNotice("Read aloud is not supported in this browser."); return; }
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const clean = text.replace(/```[\s\S]*?```/g, " ").replace(/\[\[[^\]]+\]\]/g, " ").replace(/[#>*_`|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000);
    if (!clean) return;
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = /\p{Script=Devanagari}/u.test(clean) ? "hi-IN" : "en-IN";
    utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance); setSpeaking(true);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.replace(/\[\[[^\]]+\]\]/g, "").trim());
      setCopied(true); setTimeout(() => setCopied(false), 1600);
    } catch { onNotice(L("Copy failed — select the text and copy it.","Copy nahi hua — text select karke copy karo.","कॉपी नहीं हुआ — पाठ चुनकर कॉपी करें।")); }
  };
  return (
    <div className="action-row mt-2 flex flex-wrap items-center gap-1">
      {onSubChat && (
        <button type="button" onClick={onSubChat} title={L("Open a separate branch on this point — main chat stays clean","Is point par alag branch kholo — main chat saaf rahega","इस बिंदु पर अलग शाखा खोलें — मुख्य चैट साफ़ रहेगी")}
          aria-label={`Sub-chat branch from this message${branchCount ? `, ${branchCount} branches` : ""}`}
          className={active
            ? "lime-grad flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold"
            : "flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-zinc-400 hover:bg-[var(--surface2)] hover:text-[var(--accent-soft)]"}>
          <Leaf size={13} strokeWidth={2.6} /> {active ? "Branch from here" : "Sub-chat"}
          {typeof branchCount === "number" && branchCount > 0 && <span className="opacity-75">{branchCount}</span>}
        </button>
      )}
      {onExplainSimply && (
        <button type="button" onClick={onExplainSimply} disabled={explainBusy}
          title={L("Explain this answer more simply — in a sub-chat","Isi jawab ko aur simple me samjhao — sub-chat me","इसी जवाब को और सरल भाषा में समझाएँ — सब-चैट में")}
          aria-label={`${explainLabel ?? L("Explain simply","Simple me samjhao","सरल भाषा में समझाएँ")} — ${L("explain this answer more simply","is jawab ko aur simple me samjhao","इसी जवाब को और सरल भाषा में समझाएँ")}`}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-zinc-400 hover:bg-[var(--surface2)] hover:text-[var(--accent-soft)] disabled:opacity-50">
          {explainBusy ? <span className="text-[11px] font-bold" aria-hidden="true">…</span> : <Sparkles size={13} strokeWidth={2.6} />}
          {explainLabel ?? L("Explain simply","Simple me samjhao","सरल भाषा में समझाएँ")}
        </button>
      )}
      <button type="button" aria-label="Copy message" title={L("Copy answer","Copy jawab","जवाब कॉपी करें")} onClick={copy}
        className="tap flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-[var(--surface2)] hover:text-white">
        {copied ? <Check size={14} className="tick-pop text-[var(--accent)]" /> : <Copy size={14} />}
      </button>
      <button type="button" aria-label={speaking ? "Stop reading aloud" : "Read aloud"} title={speaking ? "Stop reading" : "Read aloud"} onClick={toggleRead}
        className="tap flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-[var(--surface2)] hover:text-white">
        {speaking ? <Square size={13} /> : <Volume2 size={14} />}
      </button>
      {onRegenerate && <button type="button" onClick={onRegenerate} disabled={regenerateBusy}
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-zinc-400 hover:bg-[var(--surface2)] hover:text-[var(--accent-soft)] disabled:opacity-50">
        <RotateCcw size={13} /> {regenerateBusy ? "Regenerating…" : "Regenerate"}
      </button>}
      {onSaveNote && <button type="button" onClick={onSaveNote}
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-zinc-400 hover:bg-[var(--surface2)] hover:text-[var(--accent-soft)]">
        <NotebookPen size={13} /> Save to note
      </button>}
    </div>
  );
}

function MessageList({ messages: rawMessages, onSubChat, activeSubParent, compact, onNotice, busy, pendingText, onRoadmapChip, structured, roadmapBusy, onExplainSimply, explainLabel, explainBusy, onSaveNote, onRegenerate, regenerateBusy }: {
  messages: Msg[]; onSubChat?: (messageId: number) => void; activeSubParent?: number | null;
  compact?: boolean; onNotice: (t: string) => void; busy?: boolean; pendingText?: string;
  onRoadmapChip?: (topic: string, forceNew?: boolean) => void; structured?: boolean; roadmapBusy?: boolean;
  onExplainSimply?: (messageId: number) => void; explainLabel?: string; explainBusy?: boolean; onSaveNote?: (message: Msg) => void;
  onRegenerate?: (messageId: number) => void; regenerateBusy?: boolean;
}) {
  // The auto-generated lesson prompt is system text, never a learner message.
  const messages = rawMessages.filter((m) => !(m.role === "user" && m.content.startsWith("Mujhe roadmap ka subtopic ")));
  const first = messages[0];
  return (
    <div className={compact ? "px-4 py-4" : "mx-auto w-full max-w-[760px] px-4 py-5 sm:px-6"}>
      {!compact && first && (
        <div className="mb-6 flex items-center gap-4">
          <span className="h-px flex-1 bg-[var(--border)]" />
          <span className="text-[12.5px] text-[var(--dim)]">{L("Today","Today","आज")}, {timeLabel(first.createdAt)}</span>
          <span className="h-px flex-1 bg-[var(--border)]" />
        </div>
      )}
      <div className="space-y-7">
        {messages.map((m, mi) => m.role === "user" ? (
          <div key={m.id} className="flex items-start justify-end gap-2.5">
            <div className="flex max-w-[85%] flex-col items-end">
              <div className="msg-in whitespace-pre-wrap break-words rounded-3xl rounded-br-lg border border-[var(--border)] bg-[#2b2a24] px-4 py-2.5 text-[15.5px] leading-relaxed text-white shadow-[var(--shadow-card)]">
                {visibleUserText(m.content)}
                {attachmentNames(m.content).map((name) => (
                  <span key={name} className="mt-2 flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[#232b10] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent-soft)]"><Paperclip size={12} /> {name}</span>
                ))}
              </div>
              <p className="mt-1 pr-1 text-[11px] text-[var(--dim)]">{timeLabel(m.createdAt)}</p>
            </div>
            <span aria-hidden="true" className="lime-grad mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"><Leaf size={16} strokeWidth={2.4} /></span>
          </div>
        ) : (
          <div key={m.id} className={`msg-in msg-hover ${activeSubParent === m.id ? "relative -mx-3 rounded-3xl border border-[var(--accent)]/55 bg-gradient-to-br from-[#26330f]/80 via-[#1c2410]/60 to-transparent px-3 py-3 shadow-[0_0_32px_rgba(198,241,53,0.16)] sm:-mx-4 sm:px-4" : ""}`}>
            {activeSubParent === m.id && (
              <>
                <span className="absolute -top-2.5 right-4 flex items-center gap-1.5 rounded-full border border-[var(--accent)]/50 bg-[#232b10] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-soft)]">
                  <span className="branch-glow-dot h-1.5 w-1.5 rounded-full" /> Selected
                </span>
                <span aria-hidden="true" className="branch-stem-x pointer-events-none absolute -right-[52px] top-1/2 hidden h-[2px] w-[52px] lg:block" />
                <span aria-hidden="true" className="branch-glow-dot pointer-events-none absolute -right-1.5 top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full lg:block" />
              </>
            )}
            <p className="mb-2.5 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--accent)]/35 bg-[#232b10] text-[var(--accent)] shadow-[0_0_14px_rgba(198,241,53,0.18)]"><Leaf size={19} strokeWidth={2.3} fill="rgba(198,241,53,0.25)" /></span>
              <span className="text-[14.5px] font-bold text-white">Twigora</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${compact ? "bg-[#2a3312] text-[var(--accent-soft)]" : "bg-[var(--surface2)] text-zinc-300"}`}>
                {compact ? "Sub-chat" : "AI"}
              </span>
              <span className="text-[12px] text-[var(--dim)]">{timeLabel(m.createdAt)}</span>
            </p>
            {(() => {
              const priorUsers = messages.slice(0, mi).filter((x) => x.role === "user").map((x) => x.content);
              const lastUser = priorUsers[priorUsers.length - 1];
              const intent = lastUser ? roadmapIntent(lastUser, priorUsers.slice(0, -1)) : null;
              const greeting = isGreeting(m.content);
              return (
                <>
                  <Rich text={m.content} messageId={m.id} onRoadmapChip={intent ? undefined : onRoadmapChip} roadmapBusy={roadmapBusy} structured={structured || m.content.includes("[[plant|") || m.content.startsWith("Bilkul! Chapter 5")}
                    onSubChat={onSubChat && !greeting ? () => onSubChat(m.id) : undefined}
                    branchCount={m.branchCount} active={activeSubParent === m.id} />
                  {onRoadmapChip && intent && !greeting && (
                    <button type="button" disabled={roadmapBusy} onClick={() => onRoadmapChip(intent.topic, intent.forceNew)}
                      aria-label={`${L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")}: ${intent.topic}`}
                      className="mt-3 flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 px-3.5 py-1.5 text-[13.5px] font-semibold text-[var(--accent-soft)] hover:bg-[#232b10] disabled:opacity-50">
                      <MapIcon size={15} /> {roadmapBusy ? L("Making roadmap…","Roadmap ban raha hai…","रोडमैप बन रहा है…") : `${L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")} — ${intent.topic}`}
                    </button>
                  )}
                  {(!greeting || onSaveNote) && (
                    <ActionRow text={m.content} onNotice={onNotice}
                      onRegenerate={onRegenerate && mi === messages.length - 1 && !busy ? () => onRegenerate(m.id) : undefined}
                      regenerateBusy={regenerateBusy}
                      onSaveNote={onSaveNote ? () => onSaveNote(m) : undefined}
                      onSubChat={onSubChat && !greeting && !(structured || m.content.includes("[[plant|") || m.content.startsWith("Bilkul! Chapter 5")) ? () => onSubChat(m.id) : undefined}
                      onExplainSimply={onExplainSimply && !greeting ? () => onExplainSimply(m.id) : undefined}
                      explainLabel={explainLabel} explainBusy={explainBusy}
                      branchCount={m.branchCount} active={activeSubParent === m.id} />
                  )}
                </>
              );
            })()}
            {/* "Branch isolated" note sirf panel footer me ek baar — har
                message ke neeche repeat hota tha (E2E me pakda gaya bug). */}
          </div>
        ))}
      </div>
      {busy && pendingText && (
        <div className="mt-6 flex flex-col items-end">
          <div className="msg-in max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg border border-[var(--border)] bg-[#2b2a24] px-4 py-2.5 text-[15.5px] leading-relaxed text-white opacity-80 shadow-[var(--shadow-card)]">{pendingText}</div>
          <p className="mt-1.5 pr-1 text-[11.5px] text-[var(--dim)]">{L("Sent — answer coming…","Bhej diya — jawab aa raha hai…","भेज दिया — जवाब आ रहा है…")}</p>
        </div>
      )}
      {busy && (
        <div className="mt-6 flex items-center gap-2.5" role="status" aria-label="Twigora is typing">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--accent)]/35 bg-[#232b10] text-[var(--accent)] shadow-[0_0_14px_rgba(198,241,53,0.18)]"><Leaf size={19} strokeWidth={2.3} fill="rgba(198,241,53,0.25)" /></span>
          <span className="flex items-center gap-1.5 rounded-3xl rounded-bl-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)]">
            <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)] [animation-delay:160ms]" />
            <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)] [animation-delay:320ms]" />
            <span className="ml-1.5 text-sm text-[var(--dim)]">{L("Twigora is thinking…","Twigora soch raha hai…","Twigora सोच रहा है…")}</span>
          </span>
        </div>
      )}
      {messages.length === 0 && !busy && (
        <div className="py-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--accent)]/15 text-[var(--accent)]"><Sparkles size={26} /></span>
          <p className="mt-4 font-semibold text-white">{L("Write your first question below","Pehla sawal neeche likho","पहला सवाल नीचे लिखें")}</p>
          <p className="mt-1 text-sm text-[var(--dim)]">{L("Press Enter to send. Stuck on an answer? Open a Sub-chat branch.","Enter dabate hi bhej jayega. Jawab par atko to Sub-chat branch kholo.","Enter दबाते ही भेज जाएगा। जवाब पर अटकें तो सब-चैट शाखा खोलें।")}</p>
        </div>
      )}
    </div>
  );
}

function ItemChatDisclosure({ ai, item }: { ai?: State["ai"]; item: "note" | "file" }) {
  return <p className="mb-2 px-1 text-[11.5px] text-[var(--dim)]" role="note">
    Only this chat and up to the first 12,000 characters of this {item} are used as context. {ai?.configured
      ? `When you send a message, that context is shared with ${ai.provider === "gemini" ? "Google Gemini" : "Groq"}.`
      : "Demo mode uses sample replies and does not send your content to an AI provider."}
  </p>;
}

function ChatView({ chatId, data, t, invalidate, onErr, onNotice, onProject, onSubChat, onExplainSimply, explainBusy, activeSubParent, onDelete, onRoadmap, onOpenBranch, onRoadmapChip, roadmapBusy, onTogglePin, onArchive, onUnarchive }: {
  chatId: number; data: State; t: Strings; invalidate: () => void; onErr: (e: Error) => void; onNotice: (t: string) => void;
  onMenu: () => void; onProject: (id: number) => void;
  onSubChat: (messageId: number) => void; onExplainSimply?: (messageId: number) => void; explainBusy?: boolean;
  activeSubParent: number | null; onDelete: () => void; onTogglePin?: () => void; onArchive?: () => void; onUnarchive?: () => void;
  onRoadmap: () => void; onOpenBranch: (id: number) => void; onRoadmapChip: (topic: string, forceNew?: boolean) => void; roadmapBusy?: boolean;
}) {
  const qc = useQueryClient();
  const chat = useQuery({ queryKey: ["chat", chatId], queryFn: () => api.getChat({ chatId }), enabled: chatId > 0, placeholderData: (prev) => prev, refetchOnWindowFocus: false, staleTime: 60_000 });
  // Placeholder data from the previous chat must never render as this chat.
  const chatData = chat.data?.chat?.id === chatId ? chat.data : chatId < 0 ? { chat: { id: chatId, title: "New chat", projectId: null, kind: "main", parentChatId: null, parentMessageId: null, messageCount: 0, updatedAt: new Date().toISOString() }, messages: [] } as any : undefined;
  const [pendingText, setPendingText] = useState("");
  const [savingReply, setSavingReply] = useState<Msg | null>(null);
  const sendAbort = useRef<AbortController | null>(null);
  const send = useMutation({
    mutationFn: (a: { text: string; attachments?: ChatAttachment[] }) => {
      const ctl = new AbortController(); sendAbort.current = ctl;
      return callApi("sendMessage", { chatId, text: a.text, attachments: a.attachments ?? [], customInstructions: data.prefs.customInstructions || undefined, plugins: data.prefs.plugins ?? [] }, ctl.signal);
    },
    onMutate: (a) => setPendingText(a.attachments?.length ? `${a.text || "Attached file"} (${a.attachments.map((f) => f.name).join(", ")})` : a.text),
    onSuccess: (r) => {
      if ((r as any).messages) appendMessages(qc, chatId, (r as any).messages);
      if ((r as any).title) qc.setQueryData(["chat", chatId], (old: any) => old?.chat ? { ...old, chat: { ...old.chat, title: (r as any).title, messageCount: (old.chat.messageCount ?? 0) + ((r as any).messages?.length ?? 0), updatedAt: new Date().toISOString() } } : old);
      setPendingText(""); void qc.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => { setPendingText(""); if (e instanceof DOMException && e.name === "AbortError") onNotice("Stopped. If the server had already finished, the reply may appear after refresh."); else onErr(e); },
  });
  const regenerate = useMutation({
    mutationFn: (messageId: number) => {
      const ctl = new AbortController(); sendAbort.current = ctl;
      return callApi("regenerateReply", { chatId, messageId, customInstructions: data.prefs.customInstructions || undefined, plugins: data.prefs.plugins ?? [] }, ctl.signal);
    },
    onSuccess: (r) => { if ((r as any).messages) appendMessages(qc, chatId, (r as any).messages); void qc.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => { if (e instanceof DOMException && e.name === "AbortError") onNotice("Stopped regenerating."); else onErr(e); },
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showBranches, setShowBranches] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const rename = useMutation({
    mutationFn: (title: string) => api.renameChat({ chatId, title }),
    onSuccess: () => { invalidate(); setRenaming(false); setMenuOpen(false); onNotice(L("Chat name saved.","Chat ka naam save ho gaya.","चैट का नाम सहेजा गया।")); },
    onError: onErr,
  });
  const prevChatId = useRef(chatId);
  useEffect(() => {
    if (prevChatId.current > 0 && chatId > 0 && prevChatId.current !== chatId) {
      setPendingText(""); setMenuOpen(false); setShowBranches(false); setRenaming(false); setConfirmDelete(false); setSavingReply(null);
    }
    prevChatId.current = chatId;
  }, [chatId]);
  const row = data.chats.find((c) => c.id === chatId);
  const branchDescendants = data.chats.filter((c) => {
    if (c.kind !== "sub") return false;
    let cur: typeof c | undefined = c;
    for (let i = 0; i < 8 && cur; i++) {
      if (cur.parentChatId === chatId) return true;
      cur = data.chats.find((x) => x.id === cur?.parentChatId);
    }
    return false;
  });
  const project = row?.projectId ? data.projects.find((p) => p.id === row.projectId) : undefined;
  const chatRow = chatData?.chat ?? row;
  const itemScope = chatRow?.noteOnly ? "note" : chatRow?.fileOnly ? "file" : null;
  const title = displayTitle(chatData?.chat?.title ?? row?.title ?? "New chat");

  const share = async () => {
    const transcript = (chatData?.messages ?? [])
      .map((m) => `${m.role === "user" ? "Main" : "Twigora"}: ${m.content.replace(/\[\[[^\]]+\]\]/g, "").trim()}`)
      .join("\n\n");
    try { await navigator.clipboard.writeText(`${title}\n\n${transcript}`); onNotice(L("Whole chat copied — paste it anywhere.","Poori chat copy ho gayi — jahan chaho paste kar do.","पूरी चैट कॉपी हो गई — जहाँ चाहें चिपकाएँ।")); }
    catch { onNotice(L("Copy failed — the browser blocked it.","Copy nahi hua — browser ne rok diya.","कॉपी नहीं हुआ — ब्राउज़र ने रोक दिया।")); }
  };

  return (
    <>
      <div className="px-4 pb-2 pt-2 sm:px-6">
        <div className="mx-auto w-full max-w-[860px]">
          <div className="flex items-center gap-2 text-[13.5px]">
            <Leaf size={15} className="shrink-0 text-[var(--accent)]" />
            {project ? (
              <>
                <button type="button" onClick={() => onProject(project.id)} className="shrink-0 font-medium text-zinc-300 hover:text-white">{project.name}</button>
                <ChevronRight size={13} className="shrink-0 text-zinc-500" />
              </>
            ) : null}
            <span className="min-w-0 truncate font-semibold text-white">{title}</span>
            <span className="flex-1" />
            {project && (
              <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-semibold text-zinc-200 sm:flex">
                <Leaf size={13} className="text-[var(--accent)]" /> Saved to {project.name}
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[28px] font-extrabold leading-tight tracking-tight text-white sm:text-[34px]">{title}</h1>
              <p className="mt-1 min-h-[20px] text-[13px] text-[var(--dim)]">
                {chatRow ? `${Math.max(chatRow.messageCount ?? 0, chatData?.messages.length ?? 0)} messages · Updated ${relDay(chatRow.updatedAt)}` : ""}
              </p>
            </div>
            <button type="button" aria-label="Share chat (copy)" onClick={() => void share()}
              className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-zinc-200 hover:bg-[var(--surface2)]"><Share2 size={16} /></button>
            <button type="button" aria-label="Branches" onClick={() => setShowBranches(true)}
              className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-zinc-200 hover:bg-[var(--surface2)]"><Leaf size={16} className="text-[var(--accent)]" /></button>
        <div className="relative shrink-0">
          <button type="button" aria-label="Chat options" aria-expanded={menuOpen}
            onClick={() => { setMenuOpen(!menuOpen); setConfirmDelete(false); setRenaming(false); }}
            className="tap relative z-40 flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-[var(--surface2)]"><MoreHorizontal size={18} /></button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div className="sheet-up absolute right-0 top-11 z-40 w-60 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lift)]" role="menu" aria-label="Chat options menu">
                {renaming ? (
                  <div className="p-2">
                    <label className="text-xs font-semibold text-[var(--dim)]" htmlFor="chat-rename">{L("Chat name","Chat ka naam","चैट का नाम")}</label>
                    <input {...FIELDS.renameChat.title} id="chat-rename" aria-label="Chat name" autoFocus value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && nameDraft.trim()) rename.mutate(nameDraft.trim()); }}
                      className={`${inputCls} mt-1.5`} />
                    <button type="button" disabled={!nameDraft.trim() || rename.isPending}
                      onClick={() => rename.mutate(nameDraft.trim())} className={`${limeBtn} mt-2.5 w-full`}>
                      {rename.isPending ? L("Saving…","Save ho raha hai…","सहेजा जा रहा है…") : L("Save name","Naam save karo","नाम सहेजें")}
                    </button>
                    <button type="button" onClick={() => setRenaming(false)} className={`${ghostBtn} mt-2 w-full`}>
                      {L("Cancel","Cancel","रद्द करें")}
                    </button>
                  </div>
                ) : confirmDelete ? (
                  <div className="p-2">
                    <p className="text-sm leading-relaxed text-zinc-200">{L("Delete this chat? Its branches will go too.","Ye chat delete kar dein? Branches bhi jayengi.","यह चैट हटाएँ? इसकी शाखाएँ भी जाएँगी।")}</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" onClick={onDelete} className="flex-1 rounded-full bg-red-500 px-3 py-2 text-sm font-bold text-white">{L("Yes, delete","Pakka delete","हाँ, हटाएँ")}</button>
                      <button type="button" onClick={() => setConfirmDelete(false)} className="flex-1 rounded-full bg-[var(--surface2)] px-3 py-2 text-sm font-semibold text-white">{L("Cancel","Cancel","रद्द करें")}</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onTogglePin?.(); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
                      <Pin size={15} className="text-[var(--dim)]" /> {row?.pinned ? "Unpin chat" : "Pin chat"}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); row?.archived ? onUnarchive?.() : onArchive?.(); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
                      {row?.archived ? <ArchiveRestore size={15} className="text-[var(--dim)]" /> : <Archive size={15} className="text-[var(--dim)]" />} {row?.archived ? "Unarchive chat" : "Archive chat"}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setShowBranches(true); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
                      <Leaf size={15} className="text-[var(--dim)]" /> Branches
                    </button>
                    <div className="my-1 border-t border-[var(--border)]" />
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void share(); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
                      <Share2 size={15} className="text-[var(--dim)]" /> {L("Share chat (copy)","Share chat (copy)","चैट साझा करें (कॉपी)")}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setNameDraft(title); setRenaming(true); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-100 hover:bg-[var(--surface2)]">
                      <Pencil size={15} className="text-[var(--dim)]" /> {L("Rename chat","Rename chat","चैट का नाम बदलें")}
                    </button>
                    <button type="button" role="menuitem" onClick={() => setConfirmDelete(true)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 hover:bg-red-400/10">
                      <Trash2 size={15} /> {L("Delete chat","Delete chat","चैट हटाएँ")}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
          </div>
        </div>
      </div>
      {row?.archived && (
        <div className="mx-auto flex w-full max-w-[760px] items-center gap-3 px-4 pb-2 sm:px-6">
          <p className="flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--dim)]">This chat is archived.</p>
          <button type="button" onClick={onUnarchive} className="rounded-full border border-[var(--accent)]/50 px-4 py-2 text-sm font-bold text-[var(--accent-soft)]">Unarchive</button>
        </div>
      )}
      <ScrollArea count={(chatData?.messages.length ?? 0) + (pendingText ? 1 : 0)} busy={send.isPending || regenerate.isPending} initial="bottom" resetKey={chatId}>
        {!chatData && chatId > 0 && (
          <div className="mx-auto w-full max-w-[760px] px-4 py-8 sm:px-6" role="status" aria-label={L("Loading chat","Chat load ho rahi hai","चैट लोड हो रही है")}>
            <div className="skeleton ml-auto h-11 w-2/5 rounded-3xl" />
            <div className="skeleton mt-7 h-4 w-4/5 rounded-full" />
            <div className="skeleton mt-2.5 h-4 w-3/5 rounded-full" />
            <div className="skeleton mt-2.5 h-4 w-2/3 rounded-full" />
          </div>
        )}
        {chatData && (
          <MessageList messages={chatData.messages} onSaveNote={setSavingReply} onSubChat={onSubChat} onExplainSimply={onExplainSimply} explainLabel={t.chipExplain} explainBusy={explainBusy} activeSubParent={activeSubParent} onNotice={onNotice} busy={send.isPending || regenerate.isPending} pendingText={pendingText} onRoadmapChip={itemScope ? undefined : onRoadmapChip} roadmapBusy={roadmapBusy} onRegenerate={(id) => regenerate.mutate(id)} regenerateBusy={regenerate.isPending} />
        )}
      </ScrollArea>
      <div className="px-4 pb-safe sm:px-5">
        <div className="mx-auto w-full max-w-[760px] pb-3.5">
          {itemScope && <>
            <ItemChatDisclosure ai={data.ai} item={itemScope} />
            {!!chatData && chatData.messages.length === 0 && <button type="button" disabled={send.isPending}
              onClick={() => send.mutate({ text: `Summarize this ${itemScope} in a few key points.` })}
              className="mb-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--accent-soft)] hover:bg-[var(--surface2)] disabled:opacity-50">
              Summarize this {itemScope}
            </button>}
          </>}
          {!itemScope && project && data.ai.configured && <p className="mb-2 px-1 text-[11.5px] text-[var(--dim)]" role="note">
            Sending a message may share excerpts from this project’s notes and files with {data.ai.provider === "gemini" ? "Google Gemini" : "Groq"}. To analyze just one item, open it and choose Analyze with AI.
          </p>}
          <Composer scopeId={chatId} placeholder={itemScope ? `Ask about this ${itemScope}...` : "Ask Twigora anything..."} busy={send.isPending || regenerate.isPending}
            onStop={() => sendAbort.current?.abort()} onNotice={onNotice}
            onSend={(t, attachments) => send.mutate({ text: t, attachments })} />
          <div className="mt-2.5 flex items-center justify-between gap-3 px-1 text-[11.5px] text-[#8a877d]">
            <span>Twigora can make mistakes. Check important info.</span>
            <span className="hidden items-center gap-2 sm:flex">
              {!itemScope && <><button type="button" onClick={onRoadmap} className="hover:text-zinc-200">Roadmap</button> ·</>}
              <button type="button" onClick={() => setShowBranches(true)} className="hover:text-zinc-200">Branches</button>
            </span>
          </div>
        </div>
      </div>
      {savingReply && chatRow && <SaveReplyToNote key={savingReply.id} message={savingReply} chat={chatRow} files={data.files}
        onClose={() => setSavingReply(null)} onSaved={() => { invalidate(); setSavingReply(null); onNotice("Reply appended to note."); }} />}
      {showBranches && (
        <Modal title={L("Branches — for revision","Branches — revision ke liye","शाखाएँ — पुनरावृत्ति के लिए")} onClose={() => setShowBranches(false)}>
          {branchDescendants.length === 0 ? (
            <p className="text-[15px] leading-relaxed text-zinc-200">
              {L("No branches yet. Press","Abhi koi branch nahi hai. Kisi jawab par","अभी कोई शाखा नहीं है। किसी जवाब पर")} <strong className="text-white">↳ {L("Sub-chat","Sub-chat","सब-चैट")}</strong> {L("on any answer —","dabao —","दबाएँ —")}
              {L("that point opens in its own named branch; your main chat flow stays clean.","wahi point alag named branch me khul jayega, main chat ka flow kharab nahi hoga.","वही बिंदु अलग नाम वाली शाखा में खुलेगा, मुख्य चैट का प्रवाह साफ़ रहेगा।")}
            </p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {branchDescendants.map((c) => (
                <button key={c.id} type="button" onClick={() => { setShowBranches(false); onOpenBranch(c.id); }}
                  className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 text-left">
                  <CornerDownRight size={15} className="shrink-0 text-[var(--accent)]" />
                  <span className="min-w-0 flex-1 truncate font-medium text-white">{displayTitle(c.title)}</span>
                  <ChevronRight size={15} className="text-[var(--dim)]" />
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

function LessonLoading({ code, title }: { code?: string; title?: string }) {
  return (
    <div className="px-4 py-6" role="status" aria-label={L("Preparing lesson","Lesson taiyaar ho raha hai","पाठ तैयार हो रहा है")}>
      <p className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--accent)]/35 bg-[#232b10] text-[var(--accent)] shadow-[0_0_14px_rgba(198,241,53,0.18)]"><Leaf size={19} strokeWidth={2.3} fill="rgba(198,241,53,0.25)" /></span>
        <span className="text-[15px] font-bold text-white">
          {code ? `${code} ` : ""}{title ?? L("Lesson","Lesson","पाठ")} — {L("getting ready…","taiyaar ho raha hai…","तैयार हो रहा है…")}
        </span>
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        {L("This takes a few seconds. The lesson opens here — meaning, examples and exercises. Then you can ask extra questions below.","Kuch seconds lagenge. Lesson yahin khulega — matlab, example aur exercises ke saath. Phir neeche extra sawal bhi poochh sakte ho.","कुछ सेकंड लगेंगे। पाठ यहीं खुलेगा — अर्थ, उदाहरण और अभ्यास के साथ। फिर नीचे अतिरिक्त सवाल भी पूछ सकते हैं।")}
      </p>
      <div className="mt-5 space-y-2.5" aria-hidden>
        <span className="skeleton block h-5 w-2/5 rounded-lg" />
        {[92, 78, 86, 64].map((w, i) => (
          <span key={i} className="skeleton block h-3.5 rounded-full" style={{ width: `${w}%` }} />
        ))}
        <span className="skeleton mt-4 block h-24 w-full rounded-2xl" />
        {[80, 52].map((w, i) => (
          <span key={`b${i}`} className="skeleton block h-3.5 rounded-full" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

function PendingLessonPanel({ code, title, onClose }: { code: string; title: string; onClose: () => void }) {
  return (
    <aside aria-label="Lesson panel"
      className="panel-in fixed inset-0 z-40 flex flex-col bg-[#171612] pt-safe shadow-[var(--shadow-lift)] lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:border-l lg:border-[var(--border)] lg:pt-0 lg:shadow-none">
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--accent)]/35 bg-[#2a3312] text-[var(--accent)] shadow-[0_0_16px_rgba(198,241,53,0.18)]"><Leaf size={18} strokeWidth={2.4} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold leading-tight text-white">{code} {title}</span>
          <span className="mt-0.5 inline-block rounded-md bg-[#2a3312] px-1.5 py-px text-[10.5px] font-bold text-[var(--accent-soft)]">Roadmap {code}</span>
        </span>
        <button type="button" aria-label="Close lesson" onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]"><X size={18} /></button>
      </div>
      <div className="flex-1 overflow-y-auto scroll-slim">
        <LessonLoading code={code} title={title} />
      </div>
      <div className="px-4 pb-safe">
        <div className="pb-3">
          <p className="rounded-[22px] border border-[var(--border)] bg-[#1e1d18] px-4 py-3.5 text-[15px] text-[#8a877d]">
            {L("Once the lesson arrives, ask extra questions here…","Lesson aate hi yahan extra sawal poochh sakte ho…","पाठ आते ही यहाँ अतिरिक्त सवाल पूछ सकते हैं…")}
          </p>
        </div>
      </div>
    </aside>
  );
}

function SubChatPanel({ chatId, data, t, invalidate, onErr, onNotice, onClose, onNewBranch, onOpenBranch, fullscreen, onToggleFullscreen, onSubChat, onExplainSimply, explainBusy, onRoadmapChip, lessonBusy, roadmapBusy }: {
  chatId: number; data: State | undefined; t: Strings; invalidate: () => void; onErr: (e: Error) => void; onNotice: (t: string) => void;
  onClose: () => void; onNewBranch: () => void; onOpenBranch: (id: number) => void; fullscreen: boolean; onToggleFullscreen: () => void;
  onSubChat: (messageId: number) => void; onExplainSimply?: (messageId: number) => void; explainBusy?: boolean;
  onRoadmapChip: (topic: string, forceNew?: boolean) => void;
  lessonBusy?: boolean; roadmapBusy?: boolean;
}) {
  const chat = useQuery({ queryKey: ["chat", chatId], queryFn: () => api.getChat({ chatId }), placeholderData: (prev) => prev, refetchOnWindowFocus: false });
  const [pendingText, setPendingText] = useState("");
  const [savingReply, setSavingReply] = useState<Msg | null>(null);
  const itemChat = chat.data?.chat ?? data?.chats.find((c) => c.id === chatId);
  const itemScope = itemChat?.noteOnly ? "note" : itemChat?.fileOnly ? "file" : null;
  const qc = useQueryClient();
  const sendAbort = useRef<AbortController | null>(null);
  const send = useMutation({
    mutationFn: (a: { text: string; attachments?: ChatAttachment[] }) => {
      const ctl = new AbortController(); sendAbort.current = ctl;
      return callApi("sendMessage", { chatId, text: a.text, attachments: a.attachments ?? [], customInstructions: data?.prefs.customInstructions || undefined, plugins: data?.prefs.plugins ?? [] }, ctl.signal);
    },
    onMutate: (a) => setPendingText(a.attachments?.length ? `${a.text || "Attached file"} (${a.attachments.map((f) => f.name).join(", ")})` : a.text),
    onSuccess: (r) => { if ((r as any).messages) appendMessages(qc, chatId, (r as any).messages); setPendingText(""); void qc.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => { setPendingText(""); if (e instanceof DOMException && e.name === "AbortError") onNotice("Stopped. If the server had already finished, the reply may appear after refresh."); else onErr(e); },
  });
  const regenerate = useMutation({
    mutationFn: (messageId: number) => {
      const ctl = new AbortController(); sendAbort.current = ctl;
      return callApi("regenerateReply", { chatId, messageId, customInstructions: data?.prefs.customInstructions || undefined, plugins: data?.prefs.plugins ?? [] }, ctl.signal);
    },
    onSuccess: (r) => { if ((r as any).messages) appendMessages(qc, chatId, (r as any).messages); void qc.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => { if (e instanceof DOMException && e.name === "AbortError") onNotice("Stopped regenerating."); else onErr(e); },
  });
  const [renaming, setRenaming] = useState(false);
  const [branchesOpen, setBranchesOpen] = useState(false);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const rename = useMutation({
    mutationFn: (title: string) => api.renameChat({ chatId, title }),
    onSuccess: () => { invalidate(); setRenaming(false); onNotice(L("Branch name saved.","Branch ka naam save ho gaya.","शाखा का नाम सहेजा गया।")); },
    onError: onErr,
  });
  const quote = (chat.data?.branchedFrom ?? "").replace(/\*\*/g, "");
  const parentTitle = chat.data?.chat?.parentChatId
    ? data?.chats.find((c) => c.id === chat.data?.chat?.parentChatId)?.title
    : undefined;
  const thisChat = data?.chats.find((c) => c.id === chatId);
  const node = thisChat?.roadmapNodeId ? data?.roadmapNodes.find((n) => n.id === thisChat.roadmapNodeId) : undefined;
  const roadmap = node ? data?.roadmaps.find((r) => r.id === node.roadmapId) : undefined;
  const project = thisChat?.projectId ? data?.projects.find((x) => x.id === thisChat.projectId) : undefined;
  const breadcrumb = [project?.name, roadmap?.title, node ? node.code : null, thisChat?.title]
    .filter(Boolean).join("  ›  ");
  return (
    <aside aria-label="Sub-chat panel"
      className={fullscreen
        ? "view-in fixed inset-0 z-50 flex flex-col bg-[#171612] pt-safe"
        : "panel-in fixed inset-0 z-40 flex flex-col bg-[#171612] pt-safe shadow-[var(--shadow-lift)] lg:relative lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:border-l lg:border-[var(--border)] lg:pt-0 lg:shadow-none"}>
      {!fullscreen && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-[13px] z-10 hidden w-[26px] lg:block">
          <div className="branch-stem absolute inset-y-6 left-1/2 w-[2px] -translate-x-1/2" />
          <span className="branch-glow-dot absolute left-1/2 top-[74px] h-2.5 w-2.5 -translate-x-1/2 rounded-full" />
          <span className="absolute left-1/2 top-[150px] flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[#171612] text-[var(--accent)]"><Leaf size={13} /></span>
          <span className="absolute bottom-[110px] left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[#171612] text-[var(--accent)]"><Leaf size={13} /></span>
        </div>
      )}
      {headerCollapsed ? (
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--accent)]/35 bg-[#2a3312] text-[var(--accent)]"><Leaf size={16} strokeWidth={2.4} /></span>
          <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-white">{displayTitle(thisChat?.title ?? "Sub-chat branch")}</span>
          <button type="button" aria-label="Expand branch heading" aria-expanded={false} onClick={() => setHeaderCollapsed(false)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]"><ChevronDown size={17} /></button>
          <button type="button" aria-label="Close sub-chat" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]"><X size={18} /></button>
        </div>
      ) : (
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--accent)]/35 bg-[#2a3312] text-[var(--accent)] shadow-[0_0_16px_rgba(198,241,53,0.18)]"><Leaf size={19} strokeWidth={2.4} /></span>
        <span className="min-w-0 flex-1">
          {renaming ? (
            <span className="flex items-center gap-1.5">
              <input {...FIELDS.renameChat.title} aria-label="Branch name" autoFocus value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && nameDraft.trim()) rename.mutate(nameDraft.trim()); }}
                className="min-w-0 flex-1 rounded-lg border border-[var(--accent)]/60 bg-[var(--surface2)] px-2.5 py-1.5 text-[14px] font-semibold text-white outline-none" />
              <button type="button" aria-label="Save branch name" disabled={!nameDraft.trim() || rename.isPending}
                onClick={() => rename.mutate(nameDraft.trim())}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[#141a05] disabled:opacity-40"><Check size={15} strokeWidth={2.6} /></button>
              <button type="button" aria-label="Cancel branch rename" onClick={() => setRenaming(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface2)] text-[var(--dim)]"><X size={15} strokeWidth={2.6} /></button>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <span className="whitespace-nowrap text-[16.5px] font-bold leading-tight text-white">Sub-chat branch</span>
              <button type="button" aria-label="Rename branch"
                onClick={() => { setNameDraft(thisChat?.title ?? ""); setRenaming(true); }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><Pencil size={13} /></button>
            </span>
          )}
          <span className="mt-0.5 block truncate text-[12px] text-[var(--dim)]">Explore without changing the main chat</span>
          <span className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md bg-[#2a3312] px-1.5 py-px text-[10.5px] font-bold text-[var(--accent-soft)]">
            <Leaf size={11} /> <span className="truncate">{node ? `Roadmap ${node.code} · ${displayTitle(thisChat?.title ?? "")}` : displayTitle(thisChat?.title ?? "Branch")}</span>
          </span>
        </span>
        <button type="button" aria-label="Minimize branch heading" aria-expanded={true} onClick={() => setHeaderCollapsed(true)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]"><ChevronDown size={17} className="rotate-180" /></button>
        <button type="button" onClick={onNewBranch} aria-label="New branch" title="New branch" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent)]/50 text-[var(--accent-soft)]">
          <Plus size={16} strokeWidth={2.6} />
        </button>
        <button type="button" aria-label="Close sub-chat" onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]"><X size={18} /></button>
        <button type="button" aria-label={fullscreen ? "Exit full screen" : "Full screen branch"} onClick={onToggleFullscreen}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)]">
          {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      )}
      {!headerCollapsed && (
      <div className="flex items-center gap-2 px-4 pt-3">
        <button type="button" onClick={onClose} aria-label={node ? "Back to topic folder" : "Back to main chat"}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] font-semibold text-zinc-200">
          <ArrowLeft size={13} /> {node ? L("Folder","Folder","फ़ोल्डर") : L("Back","Back","वापस")}
        </button>
        {breadcrumb && (
          <p className="min-w-0 truncate text-[12px] font-medium text-[var(--dim)]" title={breadcrumb}>{breadcrumb}</p>
        )}
      </div>
      )}
      {!headerCollapsed && quote && (
        <div className="mx-4 mt-3 rounded-2xl border border-[var(--accent)]/30 bg-gradient-to-br from-[#232b10]/70 to-[var(--surface)] px-4 py-3.5 shadow-[0_0_24px_rgba(198,241,53,0.10)]">
          <p className="text-[14px] font-bold text-white">Branched from</p>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--surface2)] text-zinc-200"><FileText size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-semibold text-white">{parentTitle ? displayTitle(parentTitle) : "Main chat"}</span>
              <span className="block truncate text-[12px] text-[var(--dim)]">Main chat · AI message</span>
            </span>
            <button type="button" onClick={onClose} aria-label="View in main chat"
              className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-[var(--surface2)] hover:text-[var(--accent-soft)]">
              <ExternalLink size={16} />
            </button>
          </div>
          <p className="mt-3 line-clamp-2 border-t border-[var(--border)] pt-3 text-[13.5px] leading-relaxed text-zinc-200">“{quote}...”</p>
        </div>
      )}

      {!headerCollapsed && (() => {
        const siblings = (data?.chats ?? []).filter((c) => c.kind === "sub" && thisChat?.parentChatId && c.parentChatId === thisChat.parentChatId).slice(0, 5);
        if (siblings.length < 1) return null;
        return (
          <nav aria-label="Branches from this chat" className="relative mx-4 mt-3 shrink-0 pl-1">
            <button type="button" aria-expanded={branchesOpen} onClick={() => setBranchesOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1.5 text-[12.5px] font-semibold text-zinc-200 hover:border-[var(--accent)]/40">
              <Leaf size={13} className="text-[var(--accent)]" /> Branches ({siblings.length})
              <ChevronDown size={14} className={`transition-transform ${branchesOpen ? "rotate-180" : ""}`} />
            </button>
            {branchesOpen && (<>
            <span aria-hidden="true" className="branch-stem absolute bottom-3 left-[15px] top-3 w-[2px]" />
            <ul className="relative space-y-1">
              {siblings.map((c) => {
                const active = c.id === chatId;
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpenBranch(c.id)} aria-current={active ? "page" : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left ${active ? "" : "hover:bg-[var(--surface2)]/60"}`}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${active ? "border-[var(--accent)] bg-[#2a3312] text-[var(--accent)] shadow-[0_0_16px_rgba(198,241,53,0.45)]" : "border-[var(--accent)]/35 bg-[#171612] text-[var(--accent)]/80"}`}>
                        <Leaf size={15} />
                      </span>
                      <span className={`min-w-0 flex-1 truncate text-[14px] ${active ? "font-bold text-white underline decoration-[var(--accent)] decoration-2 underline-offset-4" : "font-medium text-zinc-300"}`}>
                        {displayTitle(c.title)}
                      </span>
                      {active && <span aria-hidden="true" className="branch-glow-dot h-2 w-2 shrink-0 rounded-full" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            </>)}
          </nav>
        );
      })()}
      <ScrollArea count={(chat.data?.messages.length ?? 0) + (pendingText ? 1 : 0)} busy={send.isPending} initial="top" resetKey={chatId}>
        {(chat.isPending || (lessonBusy && !(chat.data?.messages ?? []).some((m) => m.role === "assistant"))) && (
          <LessonLoading code={node?.code} title={node?.title ?? thisChat?.title} />
        )}
        {chat.data && !lessonBusy && chat.data.messages.length === 0 && !node && (
          <p className="px-4 pt-5 text-sm leading-relaxed text-[var(--dim)]">
            {L("Ask here about the point you are stuck on. This thread saves separately — close it and reopen, everything stays.","Isi point par jo atka hai, yahan poochho. Ye thread alag save hoga — band karke phir kholo, sab milega.","इसी बिंदु पर जहाँ अटके हैं, यहाँ पूछें। यह थ्रेड अलग सहेजा जाएगा — बंद करके फिर खोलें, सब मिलेगा।")}
          </p>
        )}
        {chat.data && chat.data.messages.length > 0 && (
          <div className={fullscreen ? "mx-auto w-full max-w-[820px]" : ""}>
            <MessageList messages={chat.data.messages} onSaveNote={setSavingReply} compact onSubChat={onSubChat} onExplainSimply={onExplainSimply} explainLabel={t.chipExplain} explainBusy={explainBusy} onNotice={onNotice} busy={send.isPending || regenerate.isPending} pendingText={pendingText} onRoadmapChip={itemScope ? undefined : onRoadmapChip} roadmapBusy={roadmapBusy} onRegenerate={(id) => regenerate.mutate(id)} regenerateBusy={regenerate.isPending} />
          </div>
        )}
      </ScrollArea>

      <div className="px-4 pb-safe">
        <div className={`pb-3 ${fullscreen ? "mx-auto w-full max-w-[820px]" : ""}`}>
          {node && (
            <div className="mb-2.5 flex flex-wrap gap-2">
              {[L("Explain with an example","Example se samjhao","उदाहरण से समझाएँ"), L("Tell me more simply","Aur simple me batao","और सरल भाषा में बताएँ"), L("Make a quiz on this topic","Is topic par quiz banao","इस विषय पर क्विज़ बनाएँ")].map((q) => (
                <button key={q} type="button" disabled={send.isPending || lessonBusy}
                  onClick={() => send.mutate({ text: q })}
                  className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 px-3.5 py-1.5 text-[13px] font-bold text-[var(--accent-soft)] disabled:opacity-40">
                  {q}
                </button>
              ))}
            </div>
          )}
          {itemScope && <ItemChatDisclosure ai={data?.ai} item={itemScope} />}
          <Composer placeholder={node ? L("Ask an extra question on this topic…","Is topic par extra sawal poochho…","इस विषय पर अतिरिक्त सवाल पूछें…") : itemScope ? `Ask about this ${itemScope}...` : t.subPlaceholder} variant="sub" busy={send.isPending || regenerate.isPending || Boolean(lessonBusy)}
            onStop={lessonBusy ? undefined : () => sendAbort.current?.abort()} onNotice={onNotice}
            onSend={(t, attachments) => send.mutate({ text: t, attachments })} />
          <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--accent-soft)]/80">
            <ShieldCheck size={13} className="text-[var(--accent)]" /> Branch isolated — edits here won't affect the main chat.
          </p>
          <div className="mt-2.5 flex justify-end">
            <button type="button" onClick={onClose}
              className="flex items-center gap-1.5 rounded-full border border-[var(--accent)]/45 bg-[#232b10]/70 px-3.5 py-1.5 text-[12.5px] font-bold text-[var(--accent-soft)] hover:bg-[#2a3312]">
              View main chat <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
      {savingReply && chat.data?.chat && data && <SaveReplyToNote key={savingReply.id} message={savingReply}
        chat={chat.data.chat} files={data.files} onClose={() => setSavingReply(null)}
        onSaved={() => { invalidate(); setSavingReply(null); onNotice("Reply appended to note."); }} />}
    </aside>
  );
}


function NameEditor() {
  const current = useContext(DisplayNameContext);
  const [name, setName] = useState(current);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!supabase || name.trim().length < 2) return;
    setBusy(true); setMsg("");
    const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim(), full_name: name.trim() } });
    setBusy(false);
    if (error) setMsg(error.message);
    else { setMsg("Name saved."); setTimeout(() => window.location.reload(), 600); }
  }
  return (
    <span className="flex w-full flex-wrap items-center gap-2 pt-2">
      <label className="text-sm font-semibold text-white" htmlFor="display-name">Your name</label>
      <input id="display-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Priya Sharma" className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-sm text-white" />
      <button type="button" disabled={busy || name.trim().length < 2 || name.trim() === current} onClick={save}
        className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] disabled:opacity-50">
        {busy ? "Saving…" : "Save name"}
      </button>
      {msg && <span role="status" className="w-full text-[13px] text-[var(--dim)]">{msg}</span>}
    </span>
  );
}

function MenuRow({ icon, label, sub, onClick }: { icon: ReactNode; label: string; sub?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-[var(--surface2)]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--accent)]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-white">{label}</span>
        {sub && <span className="block truncate text-[13px] text-[var(--dim)]">{sub}</span>}
      </span>
      <ChevronRight size={16} className="shrink-0 text-[var(--dim)]" />
    </button>
  );
}

function ProfileView({ data, onPricing, onSettings, onHelp, onArchived, onPlugins }: { data: State; onPricing: () => void; onSettings: () => void; onHelp: () => void; onArchived: () => void; onPlugins: () => void }) {
  const displayName = useContext(DisplayNameContext);
  const sessionEmail = useContext(AccountEmailContext);
  const [email, setEmail] = useState(sessionEmail);
  const [emailChecked, setEmailChecked] = useState(Boolean(sessionEmail));
  useEffect(() => {
    if (sessionEmail) { setEmail(sessionEmail); setEmailChecked(true); return; }
    let live = true;
    supabase?.auth.getSession().then(({ data }) => {
      if (!live) return;
      setEmail(data.session?.user.email ?? "");
      setEmailChecked(true);
    });
    return () => { live = false; };
  }, [sessionEmail]);
  const chats = data.chats.filter((c) => c.kind === "main" && c.messageCount > 0).length;
  const usage = data.ai?.usageToday ?? 0;
  const enabledPlugins = PLUGINS.filter((pl) => (data.prefs.plugins ?? []).includes(pl.id));
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Profile</h1>
        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="lime-grad flex h-16 w-16 items-center justify-center rounded-full text-2xl font-extrabold text-[#141a05]">{(displayName || email || "T").trim().charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl font-extrabold text-white">{displayName || "My account"}</span>
              <span className="block truncate text-sm text-[var(--dim)]">{email || (emailChecked ? "Email not available" : "Loading email…")}</span>
              <span className="mt-1 inline-block rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-3 py-0.5 text-[12.5px] font-bold text-[var(--accent-soft)]">Free plan</span>
            </span>
            <button type="button" onClick={onPricing}
              className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[#141a05]">Upgrade</button>
          </div>
          <NameEditor />
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-semibold text-white">Questions today</span>
              <span className="text-[var(--dim)]">{usage} / 50</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={Math.min(usage, 50)} aria-valuemin={0} aria-valuemax={50} aria-label="Questions used today">
              <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${Math.min(100, (usage / 50) * 100)}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-[var(--dim)]">{data.projects.length} projects · {data.roadmaps.length} roadmaps · {chats} chats</p>
          </div>
        </div>

        <h2 className="mt-7 px-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#8a877d]">Account</h2>
        <div className="mt-2 divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
          <MenuRow icon={<CrownIcon size={17} />} label="My plan" sub="Free plan — see plans" onClick={onPricing} />
          <MenuRow icon={<Puzzle size={17} />} label="Plugins" sub={enabledPlugins.length ? `On: ${enabledPlugins.map((pl) => pl.name).join(", ")}` : "Study tools that change how Twigora answers"} onClick={onPlugins} />
          <MenuRow icon={<SlidersHorizontal size={17} />} label="Customize Twigora" sub={data.prefs.customInstructions ? "Custom instructions are on" : "Tell Twigora how you like answers"} onClick={onSettings} />
          <MenuRow icon={<Archive size={17} />} label="Archived chats" sub="Hidden chats, nothing deleted" onClick={onArchived} />
        </div>

        <h2 className="mt-7 px-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#8a877d]">More</h2>
        <div className="mt-2 divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
          <MenuRow icon={<SettingsIcon size={17} />} label="Settings" sub="Theme, custom instructions, your data" onClick={onSettings} />
          <MenuRow icon={<LifeBuoy size={17} />} label="Help" sub="Guides and answers" onClick={onHelp} />
          <MenuRow icon={<LogOut size={17} />} label="Log out" onClick={() => void supabase?.auth.signOut()} />
        </div>
      </div>
    </div>
  );
}

function PluginsView({ enabled, onToggle, onTry, onNotice }: {
  enabled: string[]; onToggle: (ids: string[]) => void; onTry: (prompt: string) => void; onNotice: (t: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const cats = ["All", ...new Set(PLUGINS.map((pl) => pl.cat))];
  const shown = PLUGINS.filter((pl) =>
    (cat === "All" || pl.cat === cat) &&
    (pl.name + " " + pl.desc).toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (id: string, name: string) => {
    const on = enabled.includes(id);
    onToggle(on ? enabled.filter((x) => x !== id) : [...enabled, id]);
    onNotice(on ? `${name} off — new replies will not use it.` : `${name} on — new replies will use it.`);
  };
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Plugins</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--dim)]">
          Study tools you can switch on. An enabled plugin really changes how Twigora answers new questions — turn it off any time.
          {enabled.length > 0 && <> <span className="font-semibold text-[var(--accent-soft)]">{enabled.length} on now.</span></>}
        </p>
        <label className="mt-5 flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
          <Search size={16} className="shrink-0 text-[var(--dim)]" />
          <input aria-label="Search plugins" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search plugins…" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--dim)]" />
        </label>
        <div className="mt-3.5 flex flex-wrap gap-2" role="tablist" aria-label="Plugin categories">
          {cats.map((c) => (
            <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(c)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${cat === c ? "bg-[var(--accent)] text-[#141a05]" : "border border-[var(--border)] text-[var(--dim)] hover:text-white"}`}>{c}</button>
          ))}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {shown.map((pl) => {
            const on = enabled.includes(pl.id);
            return (
              <section key={pl.id} className={`rounded-3xl border bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] ${on ? "border-[var(--accent)]/60" : "border-[var(--border)]"}`}>
                <div className="flex items-start gap-3">
                  <span className="lime-grad flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#141a05]"><Puzzle size={19} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-white">{pl.name}</span>
                    <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--dim)]">{pl.cat}</span>
                  </span>
                  <button type="button" role="switch" aria-checked={on} aria-label={`${pl.name} ${on ? "on" : "off"}`}
                    onClick={() => toggle(pl.id, pl.name)}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-[var(--accent)]" : "bg-[var(--surface2)]"}`}>
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
                  </button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">{pl.desc}</p>
                <button type="button" onClick={() => { if (!on) toggle(pl.id, pl.name); onTry(pl.tryPrompt); }}
                  className="mt-4 rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-1.5 text-[13px] font-bold text-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[#141a05]">
                  Try it
                </button>
              </section>
            );
          })}
          {shown.length === 0 && <p className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)] sm:col-span-2">No plugin matches “{query}”.</p>}
        </div>
      </div>
    </div>
  );
}

function SettingsView({ data, t, prefs, onPrefs, prefsBusy, onPricing, onNotice, onHelp, onArchived }: {
  data: State; t: Strings; prefs: Prefs; onPrefs: (patch: Partial<Prefs>) => void; prefsBusy: boolean;
  invalidate: () => void; onErr: (e: Error) => void; onPricing: () => void; onNotice: (t: string) => void;
  onHelp: () => void; onArchived: () => void;
}) {
  const [custom, setCustom] = useState(prefs.customInstructions ?? "");
  const [exporting, setExporting] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setCustom(prefs.customInstructions ?? ""); }, [prefs.customInstructions]);
  const downloadData = async () => {
    setExporting(true);
    try {
      const exported = await api.exportData({});
      const user = supabase ? (await supabase.auth.getUser()).data.user : null;
      const payload = { ...exported, account: { email: user?.email ?? "", name: user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? "" } };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `twigora-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotice("Your Twigora data download has started.");
    } catch (e: any) { onNotice(e?.message ?? "Data download failed."); }
    finally { setExporting(false); }
  };
  const deleteAccount = async () => {
    if (deleteText !== "DELETE") return;
    setDeleting(true);
    try {
      await api.deleteAccount({ confirmation: deleteText });
      await supabase?.auth.signOut();
      window.location.hash = "#/"; window.location.reload();
    } catch (e: any) { onNotice(e?.message ?? "Account deletion failed."); setDeleting(false); }
  };
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">{t.settingsTitle}</h1>
        <p className="mt-1.5 text-[15px] text-[var(--dim)]">{t.settingsSub}</p>

        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="lime-grad flex h-12 w-12 items-center justify-center rounded-full"><Leaf size={21} strokeWidth={2.4} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-white">{L("My account","My account","मेरा खाता")}</span>
              <span className="block text-sm text-[var(--dim)]">{t.freePlan} · {data.projects.length} {L("projects","projects","प्रोजेक्ट")} · {data.chats.filter((c) => c.kind === "main" && c.messageCount > 0).length} {L("chats","chats","चैट")}</span>
            </span>
            <button type="button" onClick={onPricing}
              className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[#141a05]">
              {L("View plan","Plan dekho","प्लान देखें")}
            </button>
            <NameEditor />
            <button type="button" onClick={() => supabase?.auth.signOut()}
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">
              Sign out
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Languages size={19} className="text-[var(--accent)]" /> {L("General","General","सामान्य")}
            {prefsBusy && <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dim)]">{L("Saving…","Save ho raha hai…","सहेजा जा रहा है…")}</span>}
          </h2>

          <div className="mt-2 divide-y divide-[var(--border)]">
            <div className="flex items-center justify-between gap-4 py-4">
              <span>
                <span className="block text-[15px] font-medium text-white">{L("Theme","Theme","थीम")}</span>
                <span className="mt-0.5 block text-[13px] text-[var(--dim)]">{L("Dark is the original design.","Dark original design hai.","डार्क मूल डिज़ाइन है।")}</span>
              </span>
              <select aria-label={L("Theme","Theme","थीम")} value={prefs.theme}
                onChange={(e) => onPrefs({ theme: e.target.value as Prefs["theme"] })}
                className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-sm font-semibold text-white">
                <option value="dark">{L("Dark","Dark","डार्क")}</option>
                <option value="light">{L("Light","Light","लाइट")}</option>
              </select>
            </div>
          </div>
          <p className="text-[13px] text-[var(--dim)]">
            {"Theme is saved — it stays the same after reload. AI replies in the language you ask in."}
          </p>
        </div>

        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="text-lg font-bold text-white">Custom instructions</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">Tell Twigora how you like answers — for example, “Always explain simply with one example.” This applies to new replies.</p>
          <label className="mt-4 block text-sm font-semibold text-white" htmlFor="custom-instructions">Your instructions</label>
          <textarea id="custom-instructions" value={custom} maxLength={2000} rows={4} onChange={(e) => setCustom(e.target.value)}
            placeholder="e.g. Always explain simply, in short points with one example."
            className={`${inputCls} mt-2 resize-y`} />
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button type="button" disabled={prefsBusy || custom.trim() === (prefs.customInstructions ?? "")}
              onClick={() => { onPrefs({ customInstructions: custom.trim() }); onNotice("Custom instructions saved."); }}
              className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] disabled:opacity-40">
              {prefsBusy ? "Saving…" : "Save instructions"}
            </button>
            {custom && <button type="button" onClick={() => { setCustom(""); onPrefs({ customInstructions: "" }); onNotice("Custom instructions cleared."); }}
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Clear</button>}
            <span className="text-xs text-[var(--dim)]">{custom.length}/2000</span>
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="text-lg font-bold text-white">Your data</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">Download your chats, projects, files, roadmaps, checklist and settings as one JSON file. Your AI key is never included.</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" disabled={exporting} onClick={() => void downloadData()}
              className="flex items-center gap-2 rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] disabled:opacity-40">
              <Download size={15} /> {exporting ? "Preparing…" : "Download my data"}
            </button>
            <button type="button" onClick={onArchived} className="flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white"><Archive size={15} /> Archived chats</button>
            <button type="button" onClick={onHelp} className="flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white"><CircleHelp size={15} /> Help</button>
          </div>
          <div className="mt-6 border-t border-red-400/20 pt-5">
            <h3 className="font-bold text-red-200">Delete account</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">This permanently deletes your account and all Twigora data. Download your data first if you want a copy. Type DELETE to confirm.</p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <input aria-label="Type DELETE to confirm account deletion" value={deleteText} onChange={(e) => setDeleteText(e.target.value)}
                placeholder="DELETE" className="min-w-44 flex-1 rounded-full border border-red-400/30 bg-[var(--surface2)] px-4 py-2 text-sm font-bold text-white outline-none placeholder:text-[var(--dim)]" />
              <button type="button" disabled={deleteText !== "DELETE" || deleting} onClick={() => void deleteAccount()}
                className="rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
                {deleting ? "Deleting…" : "Delete my account"}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}


function HelpView({ onSettings, onArchived, onPlugins, onNotice }: { onSettings: () => void; onArchived: () => void; onPlugins: () => void; onNotice: (t: string) => void }) {
  const groups: [string, [string, string][]][] = [
    ["Getting started", [
      ["Chat and sub-chat", "Ask in the main chat. Stuck on one point? Press Sub-chat under that answer — a separate branch opens and the main chat stays clean."],
      ["Attach a file", "Use the paperclip in any chat: up to 3 files at a time, each under 10 MB — TXT, Markdown, CSV, JSON or a text-based PDF (up to 60,000 characters per file, 90,000 across attachments). Scanned/image PDFs have no readable text, and Word documents and images cannot be attached; paste their text into a note. Project upload takes one TXT, Markdown, CSV or JSON file at a time, up to 60,000 characters, no PDF."],
      ["Roadmaps and quiz", "Press Roadmap or type what you want to learn. Open a subtopic for its lesson and exercises, tick it done, or make a five-question quiz."],
      ["Plugins", "Open Plugins from the sidebar and switch on study tools like Exam Coach or Simple Tutor. An enabled plugin changes how new answers are written; switch it off any time."],
    ]],
    ["Using Twigora", [
      ["Pin and archive", "Use the three dots beside a chat in the sidebar, or Chat options inside the chat. Archived chats stay saved under Archived chats."],
      ["Voice", "Tap the mic to speak your question where the browser supports it (Chrome works best). Use Read aloud under an answer to hear it; tap again to stop."],
      ["Stop and regenerate", "While Twigora is replying, press Stop. Under the latest answer, Regenerate asks for a fresh reply to the same question."],
      ["Custom instructions", "In Settings, save how you like answers — simple language, short points, examples — and new replies will follow it."],
      ["Keyboard shortcuts", "Ctrl+K or Cmd+K opens Search. Enter sends a message. Escape closes menus."],
    ]],
    ["Account and privacy", [
      ["Your data", "Settings has Download my data and Delete account. Confirming Delete account deletes your account and your data in Twigora's live database right away, so download first if you want a copy."],
      ["Login trouble", "Continue with Google or email — both are on the sign-in screen. Email confirmation and password-reset mail are limited until a custom domain and mail setup are added."],
      ["Payments", "Payments are not live yet. Prices shown are a preview and nothing is charged."],
    ]],
  ];
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const shown = groups
    .map(([g, items]) => [g, items.filter(([title, body]) => !q || (title + " " + body).toLowerCase().includes(q))] as [string, [string, string][]])
    .filter(([, items]) => items.length > 0);
  const copyReport = async () => {
    const info = `Twigora problem report
Page: ${window.location.href}
Browser: ${navigator.userAgent}
Time: ${new Date().toISOString()}
Problem: `;
    try { await navigator.clipboard.writeText(info); onNotice("Report details copied — paste them where you report the problem."); }
    catch { onNotice("Clipboard is blocked in this browser."); }
  };
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Help</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--dim)]">How can we help? Search a topic or open a section below.</p>
        <label className="mt-5 flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
          <Search size={16} className="shrink-0 text-[var(--dim)]" />
          <input aria-label="Search help" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help…" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--dim)]" />
        </label>
        {shown.map(([group, items]) => (
          <div key={group}>
            <h2 className="mt-7 px-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#8a877d]">{group}</h2>
            <div className="mt-2 divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
              {items.map(([title, body]) => {
                const isOpen = open === title || Boolean(q);
                return (
                  <div key={title}>
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpen(open === title ? null : title)}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-[var(--surface2)]">
                      <span className="flex-1 text-[15px] font-semibold text-white">{title}</span>
                      <ChevronDown size={16} className={`shrink-0 text-[var(--dim)] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && <p className="px-5 pb-4 text-sm leading-relaxed text-[var(--dim)]">{body}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {shown.length === 0 && <p className="mt-6 rounded-3xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">Nothing matches “{query}”. Try “quiz”, “file” or “login”.</p>}
        <div className="mt-7 flex flex-wrap gap-2.5">
          <button type="button" onClick={onPlugins} className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/[0.08] px-4 py-2 text-sm font-bold text-[var(--accent-soft)]">Plugins</button>
          <button type="button" onClick={onSettings} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Settings</button>
          <button type="button" onClick={onArchived} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Archived chats</button>
          <button type="button" onClick={() => void copyReport()} className="flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white"><Keyboard size={15} /> Copy problem report</button>
          <a href="/privacy" className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Privacy</a>
          <a href="/terms" className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Terms</a>
          <a href="/refund" className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--dim)] hover:text-white">Refunds</a>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-[var(--dim)]">Still stuck? Email <a className="font-bold text-[var(--accent-soft)]" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Settings has account and data controls.</p>
      </div>
    </div>
  );
}

function ArchivedView({ data, onChat, onUnarchive, onDelete }: {
  data: State; onChat: (id: number) => void; onUnarchive: (id: number) => void; onDelete: (id: number) => void;
}) {
  const chats = data.chats.filter((c) => c.kind === "main" && c.archived && c.messageCount > 0);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Archived chats</h1>
        <p className="mt-1.5 text-[15px] text-[var(--dim)]">Archived chats are hidden from Recent and Search, but nothing is deleted.</p>
        <div className="mt-6 space-y-2.5">
          {chats.length === 0 && <p className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">No archived chats yet.</p>}
          {chats.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
              <button type="button" onClick={() => onChat(c.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold text-white">{displayTitle(c.title)}</span>
                <span className="block text-xs text-[var(--dim)]">{c.messageCount} messages · Updated {relDay(c.updatedAt)}</span>
              </button>
              <button type="button" onClick={() => onUnarchive(c.id)} className="flex items-center gap-1.5 rounded-full border border-[var(--accent)]/50 px-3.5 py-1.5 text-[13px] font-bold text-[var(--accent-soft)]"><ArchiveRestore size={14} /> Unarchive</button>
              {confirmId === c.id ? (
                <>
                  <button type="button" onClick={() => onDelete(c.id)} className="rounded-full bg-red-500 px-3.5 py-1.5 text-[13px] font-bold text-white">Yes, delete</button>
                  <button type="button" onClick={() => setConfirmId(null)} className="rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-[13px] font-bold text-white">Cancel</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmId(c.id)} className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-[13px] font-bold text-red-300">Delete</button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RoadmapModal({ projectId, chatId, onClose, invalidate, onErr, onCreated }: {
  projectId: number | null; chatId: number | null; onClose: () => void;
  invalidate: () => void; onErr: (e: Error) => void; onCreated: (id: number) => void;
}) {
  const [goal, setGoal] = useState("");
  const [existing, setExisting] = useState<{ id: number; title: string; done: number; total: number } | null>(null);
  const create = useMutation({
    mutationFn: (forceNew: boolean) => api.createRoadmap({ projectId, chatId, goal: goal.trim(), forceNew }),
    onSuccess: (r) => {
      invalidate();
      if (r.status === "existing" && r.existing) { setExisting(r.existing); return; }
      onCreated(r.id);
    },
    onError: onErr,
  });
  const examples = [L("Python from zero to job level","Python zero se job level tak","Python शून्य से नौकरी स्तर तक"), L("Class 10 Biology, full chapter-wise","Class 10 Biology poora chapter-wise","कक्षा 10 जीवविज्ञान, पूरा अध्याय-वार"), L("Learn React with projects","React seekhna hai projects ke saath","प्रोजेक्ट के साथ React सीखना है")];
  // Junk goal ("nothing", "test", "hi"...) par roadmap nahi banta — pehle
  // aisa roadmap ban gaya tha, isliye ab saaf message ke saath rok hai.
  const junkGoal = /^(nothing|kuch nahi|kuch|none|test|testing|hi|hello|hey|ok|okay|yes|no|nahi|na|asdf+|qwerty|xyz|abc|123|roadmap|plan)$/i.test(goal.trim());
  return (
    <Modal title={L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")} onClose={onClose}>
      <p className="text-[14.5px] leading-relaxed text-zinc-200">
        {L("Just write what you want to learn. The AI turns it into a","Kya seekhna hai, bas likh do. AI usko","क्या सीखना है, बस लिख दें। AI उसे")} <strong className="text-white">{L("chapter-style roadmap","chapters jaisa roadmap","अध्याय जैसा रोडमैप")}</strong> {L("— Topic 1, 2, 3 with 1.1, 1.2 subtopics inside. Click any subtopic and its own branch opens, with lesson + exercises.","bana dega — Topic 1, 2, 3 aur unke andar 1.1, 1.2 subtopics. Kisi subtopic par click karte hi uski apni branch khulegi, lesson + exercises ke saath.","बना देगा — विषय 1, 2, 3 और उनके अंदर 1.1, 1.2 उपविषय। किसी उपविषय पर क्लिक करते ही उसकी अपनी शाखा खुलेगी, पाठ + अभ्यास के साथ।")}
      </p>
      <label className="mt-4 block text-sm font-semibold text-white" htmlFor="roadmap-goal">{L("What do you want to learn?","Kya seekhna hai?","क्या सीखना है?")}</label>
      <input {...FIELDS.createRoadmap.goal} id="roadmap-goal" aria-label="Roadmap goal" autoFocus value={goal}
        onChange={(e) => { setGoal(e.target.value); setExisting(null); }}
        onKeyDown={(e) => { if (e.key === "Enter" && goal.trim().length >= 2 && !junkGoal && !create.isPending) create.mutate(false); }}
        placeholder={L("e.g. Python from zero to job level","jaise: Python zero se job level tak","जैसे: Python शून्य से नौकरी स्तर तक")} className={`${inputCls} mt-2`} />
      <div className="mt-3 flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button key={ex} type="button" onClick={() => { setGoal(ex); setExisting(null); }}
            className="rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-[13px] font-medium text-zinc-200">{ex}</button>
        ))}
      </div>
      {goal.trim().length < 2 && <p className="mt-3 text-sm text-[var(--dim)]">{L("Type a topic, then the roadmap will be made.","Topic likho, phir roadmap banega.","विषय लिखें, फिर रोडमैप बनेगा।")}</p>}
      {junkGoal && <p className="mt-3 text-sm font-medium text-amber-300">{L("That doesn't look like a topic — write what you want to learn, like Python or Biology.","Ye topic nahi lag raha — kya seekhna hai woh likho, jaise Python ya Biology.","यह विषय नहीं लग रहा — क्या सीखना है वह लिखें, जैसे Python या Biology।")}</p>}
      {existing ? (
        <div className="mt-4 rounded-2xl border border-[var(--accent)]/40 bg-[#232b10] p-4">
          <p className="text-[14.5px] leading-relaxed text-zinc-100">
            {L("You already have a","Pehle se","आपके पास पहले से")} <strong className="text-white">{existing.title}</strong> {L("roadmap","roadmap hai","रोडमैप है")}
            {existing.total > 0 && <> ({existing.done}/{existing.total} {L("done","done","पूरे")})</>}.
            {L("Open that one, or make a new one? You can always make a new one — the old one stays.","Wahi kholein, ya naya banayein? Naya banana hamesha allowed hai — purana bhi rahega.","वही खोलें, या नया बनाएँ? नया बनाना हमेशा संभव है — पुराना भी रहेगा।")}
          </p>
          <div className="mt-3.5 flex flex-col gap-2.5">
            <button type="button" disabled={create.isPending} onClick={() => create.mutate(true)} className={`${limeBtn} w-full`}>
              {create.isPending ? <>{L("Making new roadmap…","Naya roadmap ban raha hai…","नया रोडमैप बन रहा है…")}</> : <><MapIcon size={16} /> {L("Make new","Naya banao","नया बनाएँ")}</>}
            </button>
            <button type="button" disabled={create.isPending} onClick={() => onCreated(existing.id)} className={`${ghostBtn} w-full`}>
              {L("Open existing","Wahi kholo","वही खोलें")} — {existing.title}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={goal.trim().length < 2 || junkGoal || create.isPending} onClick={() => create.mutate(false)} className={`${limeBtn} mt-5 w-full`}>
          {create.isPending ? <>{L("Making roadmap… a few seconds","Roadmap ban raha hai… kuch seconds","रोडमैप बन रहा है… कुछ सेकंड")}</> : <><MapIcon size={15} /> {L("Make roadmap","Roadmap banao","रोडमैप बनाएँ")}</>}
        </button>
      )}
    </Modal>
  );
}

function RoadmapView({ data, roadmapId, refreshing, invalidate, onErr, onNotice, busyNode, busyNodeId, onOpenNode, onProject, onDeleted, onExit }: {
  data: State; roadmapId: number; refreshing: boolean; invalidate: () => void; onErr: (e: Error) => void; onNotice: (t: string) => void;
  busyNode: boolean; busyNodeId?: number | null; onOpenNode: (nodeId: number) => void;
  onProject: (id: number) => void; onDeleted: () => void; onExit: () => void;
}) {
  const roadmap = data.roadmaps.find((r) => r.id === roadmapId);
  const nodes = data.roadmapNodes.filter((n) => n.roadmapId === roadmapId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Folder navigation: null = roadmap level (topic folders), code = inside that topic folder.
  const [openTopicCode, setOpenTopicCode] = useState<string | null>(null);
  const [folderDir, setFolderDir] = useState<"in" | "back">("in");
  const enterFolder = (code: string | null) => { setFolderDir(code ? "in" : "back"); setOpenTopicCode(code); };
  // Green card sirf click par: selection follows the user's click, never pre-highlighted.
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const toggle = useMutation({
    mutationFn: (a: { nodeId: number; done: boolean }) => api.toggleNodeDone(a),
    onSuccess: (_r, a) => { invalidate(); if (a.done) onNotice(L("Done! Ticked — next subtopic is ready.","Done! Tick lag gaya — agla subtopic ready hai.","हो गया! टिक लग गया — अगला उपविषय तैयार है।")); },
    onError: onErr,
  });
  const del = useMutation({
    mutationFn: () => api.deleteRoadmap({ roadmapId }),
    onSuccess: () => { invalidate(); onDeleted(); onNotice(L("Roadmap deleted.","Roadmap delete ho gaya.","रोडमैप हटा दिया गया।")); }, onError: onErr,
  });
  if (!roadmap && refreshing) return <p role="status" className="p-8 text-[var(--dim)]">Loading roadmap…</p>;
  if (!roadmap) return <p className="p-8 text-[var(--dim)]">{L("Roadmap not found — choose another from the sidebar.","Roadmap nahi mila — sidebar se doosra chuno.","रोडमैप नहीं मिला — साइडबार से दूसरा चुनें।")}</p>;
  const project = roadmap.projectId ? data.projects.find((x) => x.id === roadmap.projectId) : undefined;
  const learnable = nodes.filter((n) => n.code.includes(".") && !nodes.some((c) => c.parentNodeId === n.id));
  const doneCount = learnable.filter((n) => n.done).length;
  const nextNode = learnable.find((n) => !n.done);
  const topics = nodes.filter((n) => !n.code.includes("."));
  const childrenOf = (code: string) => nodes.filter((n) => n.code.startsWith(`${code}.`) && n.code.split(".").length === code.split(".").length + 1);
  const descendantsOf = (code: string) => nodes.filter((n) => n.code.startsWith(`${code}.`));
  const openTopic = openTopicCode ? topics.find((t) => t.code === openTopicCode) : undefined;

  const openLesson = (nodeId: number) => { setSelectedId(nodeId); onOpenNode(nodeId); };

  const nodeRow = (n: (typeof nodes)[number], depth: number) => {
    const selected = selectedId === n.id;
    return (
      <div key={n.id} style={{ marginLeft: depth * 18 }}>
        <div role="button" tabIndex={0} aria-label={`Open lesson ${n.code} ${n.title}`}
          onClick={() => { if (!busyNode) openLesson(n.id); }}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && !busyNode) { e.preventDefault(); openLesson(n.id); } }}
          className={`card-hover flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 ${
          selected ? "border-[var(--accent)]/70 bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/40"
        }`}>
          <button type="button" aria-label={`Mark ${n.code} ${n.title} ${n.done ? "not done" : "done"}`}
            aria-pressed={n.done} onClick={(e) => { e.stopPropagation(); toggle.mutate({ nodeId: n.id, done: !n.done }); }}
            className="tap flex shrink-0 items-center justify-center rounded-full text-[var(--accent)]">
            {n.done ? <CheckCircle2 key="done" size={24} className="tick-pop" /> : <Circle size={24} className="text-[var(--dim)]" />}
          </button>
          <div className={`min-w-0 flex-1 text-left ${busyNode ? "opacity-50" : ""}`}>
            <span className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12px] font-bold text-[var(--accent-soft)]">{n.code}</span>
              {/* Done = sirf tick. Text normal readable rehta hai, koi cut/strikethrough nahi. */}
              <span className="font-semibold text-white">{n.title}</span>
              {n.branchChatId && <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent-soft)]"><Leaf size={12} /> {L("Lesson open","Lesson khula hai","पाठ खुला है")}</span>}
            </span>
            {busyNodeId === n.id
              ? <span className="mt-0.5 block text-[13.5px] font-semibold text-[var(--accent-soft)]">{L("Preparing lesson…","Lesson taiyaar ho raha hai…","पाठ तैयार हो रहा है…")}</span>
              : n.summary && <span className={`mt-0.5 block text-[13.5px] text-zinc-300`}>{n.summary}</span>}
          </div>
          <ChevronRight size={16} className="chevron-slide shrink-0 text-[var(--dim)]" />
        </div>
        <div className="mt-2 space-y-2">
          {childrenOf(n.code).map((c) => nodeRow(c, depth + 1))}
        </div>
      </div>
    );
  };

  const backBtn = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} aria-label={label}
      className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[13px] font-semibold text-zinc-200">
      <ArrowLeft size={14} /> {label}
    </button>
  );

  return (
    <div className="flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto max-w-3xl">
        {/* Breadcrumb: har level clickable, back ek level bahar le jata hai */}
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--dim)]">
          {openTopic
            ? backBtn(L("Roadmap folder","Roadmap folder","रोडमैप फ़ोल्डर"), () => enterFolder(null))
            : backBtn(L("Back","Bahar","वापस"), onExit)}
          {project && (
            <>
              <button type="button" onClick={() => onProject(project.id)} className="font-semibold text-zinc-300 hover:text-white">{project.name}</button>
              <span>›</span>
            </>
          )}
          <button type="button" onClick={() => enterFolder(null)}
            className={`flex items-center gap-1.5 hover:text-white ${openTopic ? "font-semibold text-zinc-300" : "font-semibold text-white"}`}>
            <FolderOpen size={14} className="text-[var(--accent)]" /> {roadmap.title}
          </button>
          {openTopic && (
            <>
              <span>›</span>
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <FolderOpen size={14} className="text-[var(--accent)]" /> {openTopic.code} {openTopic.title}
              </span>
            </>
          )}
        </div>

        <div key={openTopicCode ?? "root"} className={folderDir === "in" ? "folder-in" : "folder-back"}>
        {!openTopic ? (
          <>
            {roadmap.imageUrl && (
              <div className="relative mt-4 overflow-hidden rounded-3xl border border-[var(--border)]">
                <img src={roadmap.imageUrl} alt="" className="h-40 w-full object-cover sm:h-48" />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 rounded-full bg-black/55 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-sm">Roadmap</span>
              </div>
            )}
            <h1 className="mt-4 flex items-start gap-3 text-3xl font-extrabold tracking-tight text-white">
              {(() => { const t = roadmapTile(roadmap.title); return (
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.4)] ${t.cls}`}><t.Icon size={20} strokeWidth={2.3} /></span> ); })()}
              {roadmap.title}
            </h1>
            <p className="mt-2 text-sm text-[var(--dim)]">{L("Click a topic folder to go inside — subtopics are there, each with its own AI lesson.","Topic folder par click karke andar jao — andar subtopics hain, har subtopic ke andar AI lesson hai.","विषय फ़ोल्डर पर क्लिक करके अंदर जाएँ — अंदर उपविषय हैं, हर उपविषय के अंदर AI पाठ है।")}</p>
            <div className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="flex items-center justify-between text-sm">
                <span className="font-semibold text-white">{doneCount}/{learnable.length} {L("subtopics done","subtopics done","उपविषय पूरे")}</span>
                <span className="font-mono text-[var(--dim)]">{learnable.length ? Math.round((doneCount / learnable.length) * 100) : 0}%</span>
              </p>
              <span className="mt-2.5 block h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                <span className="progress-fill block h-full rounded-full bg-[var(--accent)]" style={{ width: `${learnable.length ? (doneCount / learnable.length) * 100 : 0}%` }} />
              </span>
              {nextNode ? (
                <button type="button" disabled={busyNode}
                  onClick={() => { enterFolder(nextNode.code.split(".")[0] ?? null); openLesson(nextNode.id); }}
                  className="mt-3.5 flex items-center gap-2 rounded-full border border-[var(--accent)]/60 bg-[#232b10] px-4 py-2 text-sm font-bold text-[var(--accent-soft)] hover:bg-[#2a3312] disabled:opacity-50">
                  {busyNode ? <>{L("Preparing lesson…","Lesson taiyaar ho raha hai…","पाठ तैयार हो रहा है…")}</> : <>{L("Continue","Continue","जारी रखें")}: {nextNode.code} {nextNode.title} <ChevronRight size={15} /></>}
                </button>
              ) : learnable.length > 0 ? (
                <p className="mt-3 text-sm font-semibold text-[var(--accent-soft)]">{L("Whole roadmap done! Reopen any folder for revision.","Poora roadmap done! Ab revision ke liye koi bhi folder dobara kholo.","पूरा रोडमैप पूरा! पुनरावृत्ति के लिए कोई भी फ़ोल्डर दोबारा खोलें।")}</p>
              ) : null}
            </div>

            <div className="mt-6 space-y-3">
              {topics.map((topic, ti) => {
                const kids = descendantsOf(topic.code).filter((n) => !nodes.some((c) => c.parentNodeId === n.id));
                const done = kids.filter((n) => n.done).length;
                const selected = selectedId === topic.id;
                return (
                  <button key={topic.id} type="button"
                    aria-label={`Open topic folder ${topic.code} ${topic.title}`}
                    onClick={() => { setSelectedId(topic.id); enterFolder(topic.code); }}
                    style={{ animationDelay: `${ti * 50}ms` }}
                    className={`card-hover rise group flex w-full items-center gap-3.5 rounded-3xl border px-5 py-4 text-left ${
                      selected ? "border-[var(--accent)] bg-[#232b10]" : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/50"
                    }`}>
                    {kids.length > 0
                      ? <ProgressRing done={done} total={kids.length} size={48} />
                      : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]"><Folder size={22} /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12px] font-bold text-[var(--accent-soft)]">{topic.code}</span>
                        <span className="font-bold text-white">{topic.title}</span>
                      </span>
                      {topic.summary && <span className="mt-0.5 block truncate text-[13.5px] text-[var(--dim)]">{topic.summary}</span>}
                      <span className="mt-1 block text-xs font-semibold text-[var(--dim)]">
                        {kids.length} {L("subtopics","subtopics","उपविषय")}{kids.length ? ` · ${done}/${kids.length} ${L("done","done","पूरे")}` : ""}
                      </span>
                    </span>
                    <ChevronRight size={17} className="chevron-slide shrink-0 text-[var(--dim)]" />
                  </button>
                );
              })}
              {topics.length === 0 && <p className="text-[var(--dim)]">{L("This roadmap is empty — make a new one.","Roadmap khaali hai — naya banao.","यह रोडमैप खाली है — नया बनाएँ।")}</p>}
            </div>

            <div className="mt-8">
              {confirmDelete ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-red-300">Lessons and lesson chats will also be deleted. This cannot be undone.</span>
                  <button type="button" disabled={del.isPending} onClick={() => del.mutate()} className="rounded-full bg-red-500 px-4 py-2.5 font-bold text-white disabled:opacity-60">{del.isPending ? "Deleting…" : L("Yes, delete roadmap","Pakka roadmap delete karo","हाँ, रोडमैप हटाएँ")}</button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className={ghostBtn}>{L("Cancel","Cancel","रद्द करें")}</button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-2 rounded-full border border-[var(--border)] px-4 py-2.5 font-semibold text-[var(--dim)]">
                  <Trash2 size={15} /> {L("Delete roadmap","Delete roadmap","रोडमैप हटाएँ")}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 flex items-start gap-3 text-3xl font-extrabold tracking-tight text-white">
              <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]"><FolderOpen size={21} /></span>
              <span>{openTopic.code} {openTopic.title}</span>
            </h1>
            {openTopic.summary && <p className="mt-2 text-sm text-[var(--dim)]">{openTopic.summary}</p>}
            <p className="mt-2 text-sm text-[var(--dim)]">{L("Click a subtopic — its AI lesson opens inside, and you can ask extra questions there. Tick it when done.","Subtopic par click karo — andar AI lesson khulega, wahi extra sawal bhi poochh sakte ho. Tick lagao jab ho jaye.","उपविषय पर क्लिक करें — अंदर AI पाठ खुलेगा, वहीं अतिरिक्त सवाल भी पूछ सकते हैं। पूरा होने पर टिक लगाएँ।")}</p>
            <div className="mt-5 space-y-2">
              {childrenOf(openTopic.code).map((c) => nodeRow(c, 0))}
              {childrenOf(openTopic.code).length === 0 && (
                <div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center">
                  <FolderOpen size={26} className="mx-auto text-[var(--accent)]" />
                  <p className="mt-3 text-sm text-[var(--dim)]">{L("This folder has no subtopics.","Is folder me subtopics nahi hain.","इस फ़ोल्डर में उपविषय नहीं हैं।")}</p>
                  <button type="button" onClick={() => enterFolder(null)} className={`${ghostBtn} mx-auto mt-4`}><ArrowLeft size={15} /> {L("Roadmap folder","Roadmap folder","रोडमैप फ़ोल्डर")}</button>
                </div>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}

function PricingView() {
  const [yearly, setYearly] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const free = [L(`${FREE_QUESTIONS_PER_DAY} questions a day`,`Roz ${FREE_QUESTIONS_PER_DAY} sawal`,`रोज़ ${FREE_QUESTIONS_PER_DAY} सवाल`), L("Sub-chat branches","Sub-chat branches","सब-चैट ब्रांच"), L("Roadmap lessons + exercises","Roadmap lessons + exercises","रोडमैप पाठ + अभ्यास"), L("Projects with your files","Projects with your files","आपकी फ़ाइलों के साथ प्रोजेक्ट"), L("Answers in your language","Tumhari bhasha me jawab","आपकी भाषा में जवाब")];
  const pro = [L("Higher daily question limit","Zyada daily sawal limit","अधिक दैनिक सवाल सीमा"), L("Everything in Free","Free wala sab kuch","Free की सब सुविधाएँ"), L("Details confirmed at launch","Details launch par confirm hongi","विवरण लॉन्च पर तय होंगे")];
  return (
    <div className="min-w-0 flex-1 overflow-y-auto scroll-slim px-4 pb-10 pt-6 sm:px-8">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">{L("Simple pricing, ","Simple pricing, ","सरल मूल्य, ")}<span className="text-[var(--accent)]">{L("student-friendly","student-friendly","छात्रों के लिए")}</span></h1>
        <p className="mt-3 text-[15px] text-[var(--dim)]">
          <span className="font-semibold text-amber-300">{`${FREE_BETA_LINE} · Paid plans not live yet`}</span>{" "}
          {L("This is only a plan preview; no money will be charged.","Ye sirf plan ka preview hai, koi paisa nahi katega.","यह सिर्फ़ प्लान का पूर्वावलोकन है, कोई पैसा नहीं कटेगा।")}
        </p>

        <div className="relative mt-6 grid w-[320px] max-w-full grid-cols-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-card)]" role="group" aria-label="Billing period">
          <span aria-hidden className="seg-thumb absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full border border-[var(--accent)]/50 bg-[#2a3312]"
            style={{ transform: yearly ? "translateX(100%)" : "translateX(0)" }} />
          <button type="button" onClick={() => setYearly(false)} aria-pressed={!yearly}
            className={`relative z-10 min-h-0 whitespace-nowrap rounded-full px-2 py-2 text-center text-[15px] font-bold ${!yearly ? "text-[var(--accent-soft)]" : "text-[var(--dim)]"}`}>{L("Monthly","Monthly","मासिक")}</button>
          <button type="button" onClick={() => setYearly(true)} aria-pressed={yearly}
            className={`relative z-10 min-h-0 whitespace-nowrap rounded-full px-2 py-2 text-center text-[15px] font-bold ${yearly ? "text-[var(--accent-soft)]" : "text-[var(--dim)]"}`}>{L("Yearly −37%","Yearly −37%","वार्षिक −37%")}</button>
        </div>

        <div className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="card-hover min-w-0 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="text-lg font-bold text-white">{L("Free","Free","मुफ़्त")}</h2>
            <p className="mt-2 text-4xl font-extrabold text-white">₹0</p>
            <p className="mt-1 text-sm text-[var(--dim)]">{L("free during beta","beta me free","बीटा में मुफ़्त")}</p>
            <ul className="mt-5 space-y-2.5 text-[15px] text-zinc-200">
              {free.map((f) => <li key={f} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-[var(--accent)]" />{f}</li>)}
            </ul>
            <p className="mt-6 rounded-full bg-[var(--surface2)] px-4 py-2.5 text-center font-semibold text-[var(--dim)]">{L("You are on this plan","Tum abhi isi plan par ho","आप अभी इसी प्लान पर हैं")}</p>
          </div>

          <div className="card-hover relative min-w-0 rounded-3xl border border-[var(--accent)]/60 bg-[var(--surface)] p-6">
            <span className="absolute -top-3 left-6 rounded-full border border-[var(--accent)]/50 bg-[#2a3312] px-3 py-1 text-xs font-extrabold text-[var(--accent-soft)]">{L("POPULAR","POPULAR","लोकप्रिय")}</span>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white"><Crown size={18} className="text-[var(--accent)]" /> Pro</h2>
            <p className="mt-2 text-4xl font-extrabold text-white">
              <span key={yearly ? "y" : "m"} className="price-in">{yearly ? "₹1,499" : "₹199"}</span>
              <span className="text-base font-semibold text-[var(--dim)]"> / {yearly ? L("year","year","वर्ष") : L("month","month","माह")}</span>
            </p>
            <p className="mt-1 text-sm text-[var(--dim)]">{yearly ? L("≈ ₹125/month — 37% saving","≈ ₹125/month — 37% bachat","≈ ₹125/माह — 37% बचत") : L("Yearly works out to ≈ ₹125/month","Yearly me ≈ ₹125/month padega","वार्षिक में ≈ ₹125/माह पड़ेगा")}</p>
            <ul className="mt-5 space-y-2.5 text-[15px] text-zinc-200">
              {pro.map((f) => <li key={f} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-[var(--accent)]" />{f}</li>)}
            </ul>
            <button type="button" onClick={() => setCheckout(true)} className={`${limeBtn} mt-6 w-full`}>
              {L("Upgrade to Pro","Upgrade to Pro","Pro में अपग्रेड करें")}
            </button>
          </div>
        </div>
        <p className="mt-5 text-sm text-[var(--dim)]">{L("Prices are demo and may change before launch. “Twigora” is also a working name; trademark check is pending.","Prices demo hain aur launch se pehle badal sakte hain. Naam “Twigora” bhi working name hai, trademark check baki hai.","मूल्य डेमो हैं और लॉन्च से पहले बदल सकते हैं। नाम “Twigora” भी कार्यशील नाम है, ट्रेडमार्क जाँच बाकी है।")}</p>
      </div>

      {checkout && (
        <Modal title={L("Checkout — not live yet","Checkout — abhi live nahi","चेकआउट — अभी लाइव नहीं")} onClose={() => setCheckout(false)}>
          <p className="text-[15px] leading-relaxed text-zinc-200">
            {L("Payment is not connected yet — so we will not ask for","Bhai, payment abhi judaa nahi hai — isliye yahan","भुगतान अभी जुड़ा नहीं है — इसलिए यहाँ")} <strong className="text-white">{L("any card details","koi card detail nahi mangenge","कोई कार्ड विवरण नहीं माँगेंगे")}</strong> {L("and no money will be charged.","aur koi paisa nahi katega.","और कोई पैसा नहीं कटेगा।")}
          </p>
          <div className="mt-4 space-y-2.5 rounded-2xl bg-[var(--surface2)] p-4 text-sm leading-relaxed text-[var(--dim)]">
            <p>{L("Paid plans are coming soon. You can keep using Twigora free for now.","Paid plan jald aa raha hai. Abhi Twigora free me use karte raho.","पेड प्लान जल्द आ रहा है। अभी Twigora मुफ़्त में इस्तेमाल करते रहें।")}</p>
            <p>{L("After that, real subscriptions run via UPI / card and Pro features unlock on the account.","Uske baad UPI / card se real subscription chalega, aur Pro features account par unlock honge.","उसके बाद UPI / कार्ड से असली सदस्यता चलेगी, और Pro सुविधाएँ खाते पर खुलेंगी।")}</p>
            <p>{L("Until then, try everything on the Free plan — sub-chats too.","Tab tak Free plan me sab kuch try karo — sub-chats bhi.","तब तक मुफ़्त प्लान में सब कुछ आज़माएँ — सब-चैट भी।")}</p>
          </div>
          <button type="button" onClick={() => setCheckout(false)} className={`${limeBtn} mt-5 w-full`}>{L("Got it, continue on Free","Samajh gaya, Free me continue karo","समझ गया, मुफ़्त में जारी रखें")}</button>
        </Modal>
      )}
    </div>
  );
}
