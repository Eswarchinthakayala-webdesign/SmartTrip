/**
 * ItineraryManager.tsx
 * ====================
 * Claude AI-themed itinerary display with:
 *  - Full dark / light mode (CSS-variable driven)
 *  - Scrollable, structured execution log with color-coded levels
 *  - Animated "Thinking…" indicator
 *  - Agent status grid with active / complete / pending states
 *  - Streamed markdown rendering with blinking cursor
 *  - Copy + PDF export toolbar
 */

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Compass,
  Sparkles,
  MapPin,
  Copy,
  Check,
  FileDown,
  Layers,
  Cpu,
  ShieldCheck,
  PenLine,
  Circle,
  Cloud,
} from "lucide-react";
import MDEditor from "@uiw/react-md-editor";
import { useTheme } from "@/lib/ThemeProvider";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

type AgentStatus = "pending" | "running" | "done" | "error";
type LogLevel   = "info" | "agent" | "tool" | "think" | "warn" | "error" | "done";

interface LogEntry {
  id: number;
  text: string;
  level: LogLevel;
}

interface AgentState {
  key: string;
  name: string;
  role: string;
  icon: React.ReactNode;
  status: AgentStatus;
}

interface ItineraryManagerProps {
  itinerary: string;
  isPlanning?: boolean;
  tripId?: string | number | null;
  token?: string;
}

// ─────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────

const LOG_POLL_MS    = 1_500;
const LOG_API        = `${import.meta.env.VITE_API_BASE_URL}/plan-logs`;
const STREAM_STEP    = 8;   // chars revealed per tick
const STREAM_TICK_MS = 14;

const AGENT_DEFS: Omit<AgentState, "status">[] = [
  { key: "planner",   name: "Travel Planner",  role: "Day-wise itinerary",    icon: <Compass   size={13} /> },
  { key: "logistics", name: "Logistics",        role: "Costs & transport",     icon: <Layers    size={13} /> },
  { key: "weather",   name: "Weather AI",       role: "Met & Packing",        icon: <Cloud     size={13} /> },
  { key: "safety",    name: "Safety Scout",     role: "Advisories & Laws",   icon: <ShieldCheck size={13} /> },
  { key: "editor",    name: "Master Editor",    role: "Final document",        icon: <PenLine   size={13} /> },
];

// ─────────────────────────────────────────────────────────
// CSS variables injected into <head> once
// ─────────────────────────────────────────────────────────
const GLOBAL_STYLES = `
.st-root {
  --st-accent:        hsl(var(--primary));
  --st-accent-bg:     hsl(var(--primary) / 0.1);
  --st-accent-border: hsl(var(--primary) / 0.2);
  --st-green:         #10b981;
  --st-blue:          #3b82f6;
  --st-purple:        #8b5cf6;
  --st-red:           #ef4444;
}
:root[class~="dark"] .st-root,
.dark .st-root {
  --st-accent:        hsl(var(--primary));
  --st-accent-bg:     hsl(var(--primary) / 0.12);
  --st-accent-border: hsl(var(--primary) / 0.30);
  --st-green:         #34d399;
  --st-blue:          #60a5fa;
  --st-purple:        #a78bfa;
  --st-red:           #f87171;
}

/* Scrollbars */
.st-log-body::-webkit-scrollbar, 
.st-itin-body::-webkit-scrollbar { width: 4px; }
.st-log-body::-webkit-scrollbar-track,
.st-itin-body::-webkit-scrollbar-track { background: transparent; }
.st-log-body::-webkit-scrollbar-thumb,
.st-itin-body::-webkit-scrollbar-thumb { background: hsl(var(--border)); border-radius: 10px; }

/* Premium Markdown Styles */
.st-md-content,
.st-md-content .wmde-markdown,
.st-md-content .wmde-markdown-color {
  background: transparent !important;
  color: hsl(var(--foreground)) !important;
  font-family: 'Inter', -apple-system, sans-serif !important;
  font-size: 14px !important;
  line-height: 1.8 !important;
  width: 100% !important;
  max-width: none !important;
}

.st-md-content .wmde-markdown h1 {
  font-family: 'Lora', 'Georgia', serif !important;
  font-size: 24px !important;
  font-weight: 500 !important;
  color: var(--st-accent) !important;
  margin-bottom: 24px !important;
  border-bottom: 1px solid hsl(var(--border)) !important;
  padding-bottom: 12px !important;
  display: flex !important;
  align-items: center !important;
  gap: 12px !important;
  width: 100% !important;
}

.st-md-content .wmde-markdown h2 {
  font-family: 'Lora', 'Georgia', serif !important;
  font-size: 19px !important;
  font-weight: 500 !important;
  margin-top: 32px !important;
  margin-bottom: 16px !important;
  color: var(--st-accent) !important;    
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  width: 100% !important;
}

.st-md-content .wmde-markdown blockquote {
  border-left: 4px solid var(--st-accent) !important;
  background: var(--st-accent-bg) !important;
  padding: 16px 20px !important;
  border-radius: 8px !important;
  margin: 20px 0 !important;
  font-style: italic !important;
  width: 100% !important;
}

.st-md-content .wmde-markdown table {
  width: 100% !important;
  min-width: 100% !important;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  margin: 24px 0 !important;
  border: 1px solid hsl(var(--border)) !important;
  border-radius: 12px !important;
  overflow: hidden !important;
  table-layout: auto !important;
}

.st-md-content .wmde-markdown th {
  background: hsl(var(--muted)) !important;
  color: hsl(var(--muted-foreground)) !important;
  font-weight: 600 !important;
  text-transform: uppercase !important;
  letter-spacing: 0.05em !important;
  font-size: 11px !important;
  padding: 12px 16px !important;
  text-align: left !important;
}

.st-md-content .wmde-markdown td {
  padding: 12px 16px !important;
  border-bottom: 1px solid hsl(var(--border)) !important;
}

.st-md-content .wmde-markdown tr:last-child td {
  border-bottom: none !important;
}

.st-md-content .wmde-markdown strong {
  
  font-weight: 600 !important;
}

.st-md-content .wmde-markdown hr {
  border: none !important;
  border-top: 1px solid hsl(var(--border)) !important;
  margin: 32px 0 !important;
}

/* Hide header link icons */
.st-md-content .anchor, 
.st-md-content .octicon-link,
.st-md-content .wmde-markdown a[aria-hidden="true"] {
  display: none !important;
}
`;

function injectStyles() {
  if (document.getElementById("st-styles")) return;
  const tag = document.createElement("style");
  tag.id = "st-styles";
  tag.textContent = GLOBAL_STYLES;
  document.head.appendChild(tag);
}

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────

function classifyLog(text: string): LogLevel {
  const t = text.toLowerCase();
  if (t.includes("error") || t.includes("failed"))             return "error";
  if (t.includes("warn") || t.includes("retry"))               return "warn";
  if (t.includes("complete") || t.includes("passed") || t.includes("done")) return "done";
  if (t.includes("tool:") || t.includes("search →"))          return "tool";
  if (t.includes("thinking") || t.includes("synthesizing") || t.includes("calculating")) return "think";
  if (t.includes("agent") || t.includes("awakening") || t.includes("planner") ||
      t.includes("logistics") || t.includes("safety") || t.includes("editor")) return "agent";
  return "info";
}

function deriveAgentStatuses(logs: string[]): Record<string, AgentStatus> {
  const st: Record<string, AgentStatus> = {
    planner: "pending", logistics: "pending", weather: "pending", safety: "pending", editor: "pending",
  };
  logs.forEach((t) => {
    const l = t.toLowerCase();
    // Broadened matching for more robust status tracking
    if (l.includes("planner")) st.planner = (l.includes("complet") || l.includes("done") || l.includes("passed")) ? "done" : "running";
    if ((l.includes("logistics") || l.includes("cost")) && !l.includes("breakdown")) {
       st.logistics = (l.includes("complet") || l.includes("done") || l.includes("passed")) ? "done" : "running";
    }
    if (l.includes("weather") || l.includes("meteorological")) {
       st.weather = (l.includes("complet") || l.includes("done") || l.includes("passed")) ? "done" : "running";
    }
    if (l.includes("safety scout") || l.includes("alert") || l.includes("customs")) {
       st.safety = (l.includes("complet") || l.includes("done") || l.includes("passed")) ? "done" : "running";
    }
    if (l.includes("master editor") || l.includes("editor agent") || l.includes("synthesis")) {
       st.editor = (l.includes("final") || l.includes("achieved") || l.includes("complete")) ? "done" : "running";
    }
    // Hard override for overall completion
    if (l.includes("validation passed") || l.includes("orchestration complete") || l.includes("mission complete")) {
      Object.keys(st).forEach((k) => (st[k] = "done"));
    }
  });
  return st;
}

// ─────────────────────────────────────────────────────────
// Hooks
// ─────────────────────────────────────────────────────────

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);
  return { copied, copy };
}

function useStreamedText(source: string, skip: boolean = false) {
  const [displayed, setDisplayed] = useState("");
  const [streaming, setStreaming] = useState(false);
  const idxRef = useRef(0);

  useEffect(() => {
    if (!source) return;
    
    // Clean LLM markdown wrappers
    let cleanSource = source.trim();
    if (cleanSource.startsWith("```markdown")) cleanSource = cleanSource.replace(/^```markdown/i, "").trim();
    else if (cleanSource.startsWith("```")) cleanSource = cleanSource.replace(/^```/i, "").trim();
    if (cleanSource.endsWith("```")) cleanSource = cleanSource.replace(/```$/i, "").trim();

    if (skip) {
      setDisplayed(cleanSource);
      setStreaming(false);
      return;
    }

    idxRef.current = 0;
    setDisplayed("");
    setStreaming(true);
    const iv = setInterval(() => {
      idxRef.current = Math.min(idxRef.current + STREAM_STEP, cleanSource.length);
      setDisplayed(cleanSource.slice(0, idxRef.current));
      if (idxRef.current >= cleanSource.length) {
        clearInterval(iv);
        setStreaming(false);
      }
    }, STREAM_TICK_MS);
    return () => clearInterval(iv);
  }, [source, skip]);

  return { displayed, streaming };
}

// ─────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────

/** Blinking cursor */
const Cursor = () => (
  <motion.span
    aria-hidden
    animate={{ opacity: [1, 0] }}
    transition={{ repeat: Infinity, duration: 0.65, ease: "steps(1)" }}
    style={{
      display: "inline-block",
      width: 6,
      height: 13,
      background: "var(--st-accent)",
      borderRadius: 1,
      verticalAlign: "middle",
      marginLeft: 3,
    }}
  />
);

/** Thinking animation row */
const ThinkingRow: React.FC<{ text: string }> = ({ text }) => (
  <motion.div
    initial={{ opacity: 0, y: 4 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -4 }}
    className="flex items-center gap-2 px-3 py-1.5 rounded-md mb-2"
    style={{
      background: "rgba(124,58,237,0.07)",
      border: "0.5px solid rgba(124,58,237,0.18)",
    }}
  >
    <div className="flex gap-1">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--st-purple)" }}
          animate={{ scale: [0.8, 1.15, 0.8], opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.18 }}
        />
      ))}
    </div>
    <span style={{ fontSize: 11, fontFamily: "var(--font-mono, monospace)", color: "var(--st-purple)" }}>
      {text}
    </span>
  </motion.div>
);

/** Single log line */
const LogLine: React.FC<{ entry: LogEntry }> = ({ entry }) => {
  const colorMap: Record<LogLevel, string> = {
    info:  "hsl(var(--muted-foreground))",
    agent: "var(--st-blue)",
    tool:  "var(--st-green)",
    think: "var(--st-purple)",
    warn:  "var(--st-accent)",
    error: "var(--st-red)",
    done:  "var(--st-green)",
  };

  if (entry.level === "think") return <ThinkingRow text={entry.text} />;

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.18 }}
      className="flex gap-2 mb-1"
      style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 11.5, lineHeight: 1.7 }}
    >
      <span style={{ color: "hsl(var(--muted-foreground))", opacity: 0.5, flexShrink: 0, userSelect: "none" }}>›</span>
      <span style={{ color: colorMap[entry.level], wordBreak: "break-word" }}>{entry.text}</span>
    </motion.div>
  );
};

/** Agent status card */
const AgentCard: React.FC<{ agent: AgentState }> = ({ agent }) => {
  const styles: Record<AgentStatus, { border: string; bg: string; dot: string; animation?: string }> = {
    pending: {
      border: "0.5px solid hsl(var(--border))",
      bg: "hsl(var(--card))",
      dot: "hsl(var(--muted-foreground))",
    },
    running: {
      border: "0.5px solid var(--st-accent-border)",
      bg: "var(--st-accent-bg)",
      dot: "var(--st-accent)",
      animation: "running",
    },
    done: {
      border: "0.5px solid rgba(22,163,74,0.25)",
      bg: "rgba(22,163,74,0.06)",
      dot: "var(--st-green)",
    },
    error: {
      border: "0.5px solid rgba(220,38,38,0.25)",
      bg: "rgba(220,38,38,0.06)",
      dot: "var(--st-red)",
    },
  };
  const s = styles[agent.status];

  return (
    <div
      className="rounded-lg p-2.5 transition-all duration-300"
      style={{ border: s.border, background: s.bg }}
    >
      <motion.div
        style={{ width: 6, height: 6, borderRadius: "50%", background: s.dot, marginBottom: 6 }}
        animate={agent.status === "running" ? { opacity: [1, 0.3, 1] } : {}}
        transition={{ repeat: Infinity, duration: 1.2 }}
      />
      <div style={{ fontSize: 10, fontWeight: 500, color: "hsl(var(--foreground))", lineHeight: 1.3 }}>
        {agent.name}
      </div>
      <div style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>
        {agent.role}
      </div>
      {agent.status === "running" && (
        <div
          className="mt-1.5 h-0.5 rounded-full overflow-hidden"
          style={{ background: "hsl(var(--border))" }}
        >
          <motion.div
            style={{ height: "100%", background: "var(--st-accent)", borderRadius: 2 }}
            animate={{ x: ["-100%", "100%"] }}
            transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
          />
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Planning view
// ─────────────────────────────────────────────────────────

const PlanningView: React.FC<{ logs: LogEntry[]; rawLogs: string[] }> = ({ logs, rawLogs }) => {
  const logBodyRef = useRef<HTMLDivElement>(null);
  const agentStatuses = deriveAgentStatuses(rawLogs);
  const isComplete = Object.values(agentStatuses).every((s) => s === "done");

  const agents: AgentState[] = AGENT_DEFS.map((a) => ({
    ...a,
    status: agentStatuses[a.key] as AgentStatus,
  }));

  // Auto-scroll log to bottom
  useEffect(() => {
    if (logBodyRef.current) {
      logBodyRef.current.scrollTop = logBodyRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      {/* Status bar */}
      <div
        className="flex items-center gap-2.5 px-3 py-2 rounded-lg shrink-0"
        style={{
          background: isComplete ? "rgba(22,163,74,0.07)" : "var(--st-accent-bg)",
          border: `0.5px solid ${isComplete ? "rgba(22,163,74,0.25)" : "var(--st-accent-border)"}`,
        }}
      >
        <motion.div
          style={{ width: 7, height: 7, borderRadius: "50%", background: isComplete ? "var(--st-green)" : "var(--st-accent)", flexShrink: 0 }}
          animate={isComplete ? {} : { opacity: [1, 0.3, 1] }}
          transition={{ repeat: Infinity, duration: 1.4 }}
        />
        <span style={{ fontSize: 12, fontWeight: 500, color: isComplete ? "var(--st-green)" : "var(--st-accent)" }}>
          {isComplete ? "Orchestration complete" : "Orchestrating AI agents…"}
        </span>
        {!isComplete && (
          <div className="flex gap-1 ml-auto">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                style={{ width: 4, height: 4, borderRadius: "50%", background: "var(--st-accent)" }}
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.25 }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Agent cards */}
      <div className="grid grid-cols-5 gap-2 shrink-0">
        {agents.map((a) => <AgentCard key={a.key} agent={a} />)}
      </div>

      {/* Log panel */}
      <div
        className="flex flex-col flex-1 rounded-xl overflow-hidden min-h-0"
        style={{ border: "1px solid hsl(var(--border))" }}
      >
        {/* Log header */}
        <div
          className="flex items-center justify-between px-3 py-2 shrink-0"
          style={{
            borderBottom: "0.5px solid hsl(var(--border))",
            background: "hsl(var(--muted))",
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div
              style={{ width: 6, height: 6, borderRadius: "50%", background: isComplete ? "var(--st-green)" : "var(--st-green)", flexShrink: 0 }}
              animate={isComplete ? {} : { opacity: [1, 0.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.2 }}
            />
            <span style={{ fontSize: 10, fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(var(--muted-foreground))" }}>
              Execution log
            </span>
          </div>
          <span style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>
            {logs.length} events
          </span>
        </div>

        {/* Scrollable log body */}
        <div
          ref={logBodyRef}
          className="st-log-body flex-1 overflow-y-auto p-3"
        >
          <AnimatePresence initial={false}>
            {logs.length === 0 ? (
              <div style={{ fontSize: 11, fontFamily: "monospace", color: "hsl(var(--muted-foreground))", fontStyle: "italic" }}>
                Waiting for crew initialization…<Cursor />
              </div>
            ) : (
              logs.map((entry) => <LogLine key={entry.id} entry={entry} />)
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

const GroupDecisionBoard: React.FC<{ tripId: string; token?: string }> = ({ tripId, token: propToken }) => {
  const [group, setGroup] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const authToken = propToken || localStorage.getItem("token");

  useEffect(() => {
    const fetchGroupData = async () => {
      if (!authToken || authToken === "null" || authToken === "undefined") return;
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/info/${tripId}`, {
          headers: { "Authorization": `Bearer ${authToken}` }
        });
        const data = await res.json();
        if (data.is_group) {
          setGroup(data);
          // Fetch activities for this trip's group (voting needs IDs)
          // For simplicity, we fetch them from the backend
          const actsRes = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/trip-activities/${tripId}`, {
             headers: { "Authorization": `Bearer ${localStorage.getItem("token")}` }
          });
          const actsData = await actsRes.json();
          setActivities(actsData);
        }
      } catch (err) {}
    };
    fetchGroupData();
  }, [tripId]);

  const handleVote = async (activityId: string, vote: number) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/vote`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ group_id: group.group_id, activity_id: activityId, vote })
      });
      toast.success("Vote recorded!");
      // Refresh
    } catch (err) {}
  };

  if (!group) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="mt-8 px-10"
    >
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <Users size={18} className="text-primary" />
          <h3 className="text-sm font-sans font-semibold uppercase tracking-[2px] opacity-70">Squad Consensus: Decision Board</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.length > 0 ? activities.map(act => (
            <div key={act.id} className="p-4 rounded-xl bg-card border border-border flex items-center justify-between shadow-sm">
              <div className="flex-1 prose-xs prose-p:leading-tight prose-strong:font-bold">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {act.title}
                </ReactMarkdown>
                <p className="text-[10px] text-muted-foreground uppercase font-sans font-semibold tracking-widest opacity-60 m-0">
                  {act.day_number ? `Day ${act.day_number}` : "Unscheduled"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleVote(act.id, 1)}
                  className="p-2.5 hover:bg-emerald-500/10 hover:text-emerald-500 rounded-lg transition-all border border-transparent hover:border-emerald-500/20"
                >
                  <ThumbsUp size={14} />
                </button>
                <button 
                  onClick={() => handleVote(act.id, -1)}
                  className="p-2.5 hover:bg-rose-500/10 hover:text-rose-500 rounded-lg transition-all border border-transparent hover:border-rose-500/20"
                >
                  <ThumbsDown size={14} />
                </button>
              </div>
            </div>
          )) : (
            <div className="col-span-2 py-8 text-center text-xs font-sans font-medium text-muted-foreground italic border border-dashed border-border rounded-xl opacity-60">
              Parsing group activities… consensus in progress.
            </div>
          )}
        </div>
        
        <div className="mt-4 flex items-center gap-2 justify-end">
          <span className="text-[10px] text-muted-foreground">Invite code: <b>{group.invite_code}</b></span>
          <button className="text-[10px] font-bold text-orange-500 hover:underline">Manage Group</button>
        </div>
      </div>
    </motion.div>
  );
};

// ─────────────────────────────────────────────────────────
// Itinerary view
// ─────────────────────────────────────────────────────────

const ItineraryView: React.FC<{ itinerary: string; colorMode: "dark" | "light"; skipAnimation?: boolean; tripId?: string | number | null; token?: string }> = ({
  itinerary,
  colorMode,
  skipAnimation = false,
  tripId,
  token
}) => {
  const { copied, copy } = useCopy(itinerary);
  const { displayed, streaming } = useStreamedText(itinerary, skipAnimation);
  const contentRef = useRef<HTMLDivElement>(null);

  const downloadPDF = useCallback(() => {
    toast.message("Exporting PDF…", { description: "Preparing your travel plan." });
    // @ts-ignore — html2pdf loaded externally
    if (typeof html2pdf !== "undefined" && contentRef.current) {
      // @ts-ignore
      html2pdf()
        .set({
          margin: 10,
          filename: "SmartTrip_Itinerary.pdf",
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(contentRef.current)
        .save()
        .then(() => toast.success("PDF downloaded"));
    } else {
      toast.error("PDF library not loaded");
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div
        className="flex items-center justify-between px-4 py-2 shrink-0"
        style={{
          borderBottom: "0.5px solid hsl(var(--border))",
          background: "hsl(var(--muted))",
        }}
      >
        <div className="flex items-center gap-2">
          <motion.div
            style={{ width: 6, height: 6, borderRadius: "50%", background: streaming ? "var(--st-accent)" : "var(--st-green)" }}
            animate={streaming ? { opacity: [1, 0.3, 1] } : {}}
            transition={{ repeat: Infinity, duration: 1.2 }}
          />
          <span style={{ fontSize: 11, fontWeight: 500, color: "hsl(var(--muted-foreground))" }}>
            {streaming ? "Generating…" : "Plan complete"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={downloadPDF}
            disabled={streaming}
            className="flex items-center gap-1.5 rounded-md transition-colors disabled:opacity-30"
            style={{
              fontSize: 11,
              fontWeight: 500,
              padding: "4px 10px",
              background: "var(--st-accent-bg)",
              border: "0.5px solid var(--st-accent-border)",
              color: "var(--st-accent)",
              cursor: streaming ? "not-allowed" : "pointer",
            }}
          >
            <FileDown size={12} />
            Export PDF
          </button>
          <button
            onClick={copy}
            className="flex items-center gap-1.5 rounded-md transition-colors"
            style={{
              fontSize: 11,
              padding: "4px 10px",
              background: "transparent",
              border: "0.5px solid hsl(var(--border))",
              color: copied ? "var(--st-green)" : "hsl(var(--muted-foreground))",
              cursor: "pointer",
            }}
          >
            {copied ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
          </button>
        </div>
      </div>

      {/* Scrollable itinerary body */}
      <div className="st-itin-body flex-1 overflow-y-auto pb-10" data-color-mode={colorMode}>
        {/* AI assistant header */}
        <div className="flex items-center gap-2 mb-6 px-6 pt-6">
          <div
            className="flex items-center justify-center rounded-full shrink-0"
            style={{
              width: 28, height: 28,
              background: "var(--st-accent-bg)",
              border: "0.5px solid var(--st-accent-border)",
            }}
          >
            <Sparkles size={14} style={{ color: "var(--st-accent)" }} />
          </div>
          <span style={{ fontSize: 14, fontWeight: 500 }}>SmartTrip AI</span>
          <span
            className="rounded-full"
            style={{
              fontSize: 10,
              fontWeight: 500,
              padding: "2px 10px",
              background: "var(--st-accent-bg)",
              color: "var(--st-accent)",
              border: "0.5px solid var(--st-accent-border)",
            }}
          >
            travel agent
          </span>
        </div>

        {/* Markdown card - Expanded to full width with consistent prose styling */}
        <motion.div
          ref={contentRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="w-full px-6 md:px-10"
        >
          <div 
            className="w-full rounded-2xl p-6 md:p-10"
            style={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
            }}
          >
            <div className="st-md-content w-full prose prose-sm dark:prose-invert prose-orange smarttrip-md max-w-none">
              <MDEditor.Markdown
                source={displayed}
                style={{ 
                  backgroundColor: "transparent", 
                  color: "inherit", 
                  fontFamily: "inherit",
                  width: "100%",
                  maxWidth: "100%" 
                }}
                components={{
                  table: ({ children, ...props }) => (
                    <div className="w-full overflow-x-auto my-8 rounded-2xl border border-border/50 bg-muted/5">
                      <table className="w-full text-left border-collapse m-0" style={{ width: "100%" }} {...props}>{children}</table>
                    </div>
                  ),
                }}
              />
              {streaming && <Cursor />}
            </div>
          </div>
        </motion.div>

        {/* Group Decision Board (if in group) */}
        {!streaming && tripId && (
          <GroupDecisionBoard tripId={tripId.toString()} token={token} />
        )}

        {/* Footer */}
        {!streaming && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
            className="flex items-center gap-1.5 mt-3 px-1"
          >
            <MapPin size={10} style={{ color: "hsl(var(--muted-foreground))", opacity: 0.5 }} />
            <span style={{ fontSize: 10.5, color: "hsl(var(--muted-foreground))", opacity: 0.6 }}>
              Generated by SmartTrip AI · {new Date().toLocaleDateString()}
            </span>
          </motion.div>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center h-full gap-4 p-12 text-center">
    <div
      className="flex items-center justify-center rounded-2xl"
      style={{
        width: 48, height: 48,
        background: "hsl(var(--muted))",
        border: "0.5px solid hsl(var(--border))",
      }}
    >
      <Compass size={22} style={{ color: "hsl(var(--muted-foreground))", opacity: 0.6 }} />
    </div>
    <div>
      <h3 style={{ fontSize: 14, fontWeight: 500 }} className="mb-1.5">No itinerary yet</h3>
      <p style={{ fontSize: 12.5, color: "hsl(var(--muted-foreground))", lineHeight: 1.6, maxWidth: 240 }}>
        Submit your travel preferences and your AI-generated plan will appear here.
      </p>
    </div>
    <div
      className="flex items-center gap-1.5 rounded-full"
      style={{
        fontSize: 11,
        padding: "5px 12px",
        background: "hsl(var(--muted))",
        border: "0.5px solid hsl(var(--border))",
        color: "hsl(var(--muted-foreground))",
      }}
    >
      <MapPin size={10} />
      Powered by SmartTrip AI agents
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────

export const ItineraryManager: React.FC<ItineraryManagerProps> = ({
  itinerary,
  isPlanning = false,
  tripId,
  token
}) => {
  const { theme } = useTheme();
  const colorMode: "dark" | "light" = theme === "dark" ? "dark" : "light";
  const hasData = itinerary.trim().length > 0;
  const [activeTab, setActiveTab] = useState<"planning" | "itinerary">("planning");

  // Structured log state
  const [rawLogs, setRawLogs]     = useState<string[]>([]);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const logIdRef = useRef(0);
  const lastItineraryRef = useRef("");
  const [isFirstView, setIsFirstView] = useState(true);

  useEffect(() => {
    if (itinerary && itinerary !== lastItineraryRef.current) {
      setIsFirstView(true);
      lastItineraryRef.current = itinerary;
    } else if (itinerary && itinerary === lastItineraryRef.current) {
      setIsFirstView(false);
    }
  }, [itinerary]);

  useEffect(() => { injectStyles(); }, []);

  // Poll for logs while planning
  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await fetch(LOG_API);
        if (!res.ok) return;
        const data = await res.json() as { logs?: string[] };
        const incoming = data.logs ?? [];
        if (incoming.length === 0) return;

        setRawLogs(incoming);
        setLogEntries((prev) => {
          const prevCount = prev.length;
          const newRaw = incoming.slice(prevCount);
          if (newRaw.length === 0) return prev;
          const newEntries: LogEntry[] = newRaw.map((t) => ({
            id: ++logIdRef.current,
            text: t,
            level: classifyLog(t),
          }));
          return [...prev, ...newEntries];
        });
      } catch (err) {
        console.error("[ItineraryManager] Log poll error:", err);
      }
    };

    if (isPlanning) {
      const iv = setInterval(fetchLogs, LOG_POLL_MS);
      return () => clearInterval(iv);
    } else {
      // Grace poll: one final check when planning ends to catch the final "complete" logs
      fetchLogs();
    }
  }, [isPlanning]);

  // Switch to itinerary tab when data arrives
  useEffect(() => {
    if (hasData && !isPlanning) setActiveTab("itinerary");
  }, [hasData, isPlanning]);

  const tabs: { key: "planning" | "itinerary"; label: string }[] = [
    { key: "planning",   label: "Planning" },
    { key: "itinerary",  label: "Itinerary" },
  ];

  return (
    <div
      className="st-root flex flex-col h-full rounded-xl overflow-hidden"
      style={{ border: "0.5px solid hsl(var(--border))", background: "hsl(var(--background))" }}
    >
      {/* ── Header ── */}
      <div
        className="flex items-center justify-between px-4 py-3 shrink-0"
        style={{
          borderBottom: "0.5px solid hsl(var(--border))",
          background: "hsl(var(--card))",
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center justify-center rounded-xl shrink-0"
            style={{
              width: 32, height: 32,
              background: "var(--st-accent-bg)",
              border: "0.5px solid var(--st-accent-border)",
            }}
          >
            <Compass size={16} style={{ color: "var(--st-accent)" }} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.2 }}>AI Itinerary</div>
            <div style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", lineHeight: 1.2 }}>Personalized journey plan</div>
          </div>
        </div>
        <div>
          {isPlanning ? (
            <motion.div
              className="flex items-center gap-1.5 rounded-full"
              style={{
                fontSize: 10, fontWeight: 500, padding: "3px 9px",
                background: "var(--st-accent-bg)",
                border: "0.5px solid var(--st-accent-border)",
                color: "var(--st-accent)",
              }}
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            >
              <Circle size={5} fill="currentColor" />
              Planning
            </motion.div>
          ) : hasData ? (
            <span
              className="rounded-full"
              style={{
                fontSize: 10, fontWeight: 500, padding: "3px 9px",
                background: "rgba(22,163,74,0.08)",
                color: "var(--st-green)",
                border: "0.5px solid rgba(22,163,74,0.2)",
              }}
            >
              Ready
            </span>
          ) : null}
        </div>
      </div>

      {/* ── Tabs ── */}
      <div
        className="flex shrink-0"
        style={{ borderBottom: "0.5px solid hsl(var(--border))", background: "hsl(var(--card))" }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding: "9px 16px",
              fontSize: 12,
              fontWeight: 500,
              background: "transparent",
              border: "none",
              borderBottom: activeTab === t.key ? `2px solid var(--st-accent)` : "2px solid transparent",
              color: activeTab === t.key ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
              cursor: "pointer",
              transition: "color 0.15s, border-color 0.15s",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Body ── */}
      <div className="flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {activeTab === "planning" ? (
            <motion.div
              key="planning"
              className="h-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <PlanningView logs={logEntries} rawLogs={rawLogs} />
            </motion.div>
          ) : !hasData ? (
            <motion.div
              key="empty"
              className="h-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <EmptyState />
            </motion.div>
          ) : (
            <motion.div
              key="itinerary"
              className="h-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              <ItineraryView 
                itinerary={itinerary} 
                colorMode={colorMode} 
                skipAnimation={!isFirstView}
                tripId={tripId}
                token={token}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ItineraryManager;
