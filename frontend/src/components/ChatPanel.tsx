import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Send, Loader2, Sparkles, Copy, Check, Plus, ThumbsUp, ThumbsDown,
  Mic, MicOff, PanelLeftClose, PanelLeftOpen, RotateCcw, MessageSquare, MapPin, Plane,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { WeatherCard } from "./modules/WeatherCard";
import { FlightCard } from "./chat/FlightCard";
import { HotelCard } from "./chat/HotelCard";

/* ─── Types ──────────────────────────────────────────────────────── */
interface Message {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  id?: number;
}

interface ChatSession {
  id: string;
  title: string;
  type: "chat" | "plan" | "trip";
  date: string;
}

/* ─── Helpers ────────────────────────────────────────────────────── */
let _id = 0;
const nextId = () => ++_id;

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  return { copied, copy };
}

function groupByDate(sessions: ChatSession[]) {
  const today = new Date();
  const yest = new Date(today); yest.setDate(today.getDate() - 1);
  const groups: Record<string, ChatSession[]> = {
    Today: [], Yesterday: [], "Previous 7 days": [], Older: [],
  };
  sessions.forEach((s) => {
    const d = new Date(s.date);
    if (d.toDateString() === today.toDateString()) groups["Today"].push(s);
    else if (d.toDateString() === yest.toDateString()) groups["Yesterday"].push(s);
    else if (today.getTime() - d.getTime() < 7 * 86400000) groups["Previous 7 days"].push(s);
    else groups["Older"].push(s);
  });
  return groups;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/* ─── Cursor ─────────────────────────────────────────────────────── */
const Cursor = () => (
  <span className="inline-block w-[6px] h-[15px] rounded-[1px] ml-0.5 align-middle bg-[#D97757] dark:bg-[#E8906E] animate-blink" />
);

/* ─── Avatars ────────────────────────────────────────────────────── */
const AIAvatar = () => (
  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.22)] dark:border-[rgba(232,144,110,0.2)]">
    <Sparkles className="w-3.5 h-3.5 text-[#D97757] dark:text-[#E8906E]" />
  </div>
);

const UserAvatar: React.FC<{ initial?: string }> = ({ initial = "U" }) => (
  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold select-none bg-[rgba(217,119,87,0.15)] dark:bg-[rgba(232,144,110,0.15)] text-[#C4623E] dark:text-[#F0A882] border border-[rgba(217,119,87,0.25)] dark:border-[rgba(232,144,110,0.22)]">
    {initial}
  </div>
);

/* ─── Message actions ────────────────────────────────────────────── */
const MessageActions: React.FC<{ content: string }> = ({ content }) => {
  const { copied, copy } = useCopy(content);
  const [liked, setLiked] = useState<null | "up" | "down">(null);
  return (
    <div className="flex items-center gap-0.5 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
      <button onClick={copy} title="Copy" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
        {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
      <button onClick={() => setLiked(liked === "up" ? null : "up")} title="Good response"
        className={`p-1.5 rounded-md transition-colors hover:bg-muted ${liked === "up" ? "text-[#D97757] dark:text-[#E8906E]" : "text-muted-foreground hover:text-foreground"}`}>
        <ThumbsUp className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => setLiked(liked === "down" ? null : "down")} title="Bad response"
        className={`p-1.5 rounded-md transition-colors hover:bg-muted ${liked === "down" ? "text-[#D97757] dark:text-[#E8906E]" : "text-muted-foreground hover:text-foreground"}`}>
        <ThumbsDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

/* ─── Message bubble ─────────────────────────────────────────────── */
const MessageBubble: React.FC<{ 
  msg: Message; 
  userName?: string; 
  userInitial?: string;
  onBook: (id: string, type: 'flight' | 'hotel') => void;
  agentStatus: string | null;
}> = ({
  msg, userName, userInitial = "U", onBook, agentStatus
}) => {
  const isUser = msg.role === "user";

  // Parsing for Rich Components
  const renderRichComponents = () => {
    // Match tags and extract JSON. Greedily match up to ]]
    const flightMatch = msg.content.match(/\[FLIGHTS:([\s\S]*?\])\]/);
    const hotelMatch = msg.content.match(/\[HOTELS:([\s\S]*?\])\]/);
    
    const normalizeMarkdown = (text: string) => {
      if (!text) return "";
      let formatted = text
        .replace(/\[FLIGHTS:[\s\S]*?\]\]/g, '')
        .replace(/\[HOTELS:[\s\S]*?\]\]/g, '')
        // Strip markdown code fences if they wrap the whole content
        .replace(/^```markdown\s+([\s\S]*?)\s+```$/g, '$1')
        .replace(/^```\s+([\s\S]*?)\s+```$/g, '$1')
        // Ensure double newlines before headers if they follow text
        .replace(/([^\n])\n(#+\s)/g, '$1\n\n$2')
        // Ensure space after header markers if missing
        .replace(/^(#+)([^\s#])/gm, '$1 $2')
        .trim();
      return formatted;
    };

    const cleanContent = normalizeMarkdown(msg.content);
    let flights = null;
    let hotels = null;

    if (flightMatch) {
      try { flights = JSON.parse(flightMatch[1]); } catch(e) {}
    }
    if (hotelMatch) {
      try { hotels = JSON.parse(hotelMatch[1]); } catch(e) {}
    }

    return (
      <>
        <div className="smarttrip-md">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanContent}</ReactMarkdown>
          {msg.isStreaming && (
            cleanContent ? <Cursor /> : (
              <span className="flex flex-col gap-1.5 mt-1">
                {agentStatus && <span className="text-[10px] text-muted-foreground animate-pulse italic">{agentStatus}</span>}
                <span className="flex items-center gap-1.5">
                  {[0, 120, 240].map((d) => (
                    <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </span>
              </span>
            )
          )}
        </div>
        {flights && <FlightCard flights={flights} onBook={(id) => onBook(id, 'flight')} />}
        {hotels && <HotelCard hotels={hotels} onBook={(id) => onBook(id, 'hotel')} />}
      </>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} group`}
    >
      {isUser ? <UserAvatar initial={userInitial} /> : <AIAvatar />}
      <div className={`flex flex-col max-w-[82%] ${isUser ? "items-end" : "items-start"}`}>
        <span className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-0.5">
          {isUser ? (userName ?? "You") : "SmartTrip AI"}
        </span>
        {isUser ? (
          <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm leading-relaxed bg-[#D97757] dark:bg-[#C4623E] text-white">
            {msg.content}
          </div>
        ) : (
          <div className="text-sm leading-relaxed text-foreground w-full">
            {renderRichComponents()}
            {!msg.isStreaming && <MessageActions content={msg.content} />}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/* ─── Suggestions ────────────────────────────────────────────────── */
const SUGGESTIONS = [
  "Best time to visit Japan?",
  "7-day Europe itinerary on a budget",
  "Visa requirements for Southeast Asia",
  "Hidden gems in Rajasthan",
];

/* ─── Welcome state ──────────────────────────────────────────────── */
const WelcomeState: React.FC<{
  userName?: string;
  onSuggest: (t: string) => void;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  isTyping: boolean;
  isListening: boolean;
  onMic: () => void;
}> = ({ userName, onSuggest, inputRef, value, onChange, onSend, isTyping, isListening, onMic }) => {
  const first = userName?.split(" ")[0];
  return (
    <div className="flex flex-col items-center justify-center min-h-full px-6 py-16 gap-10 text-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)]">
          <Sparkles className="w-6 h-6 text-[#D97757] dark:text-[#E8906E]" />
        </div>
        <div>
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground" style={{ fontFamily: "'Lora', Georgia, serif" }}>
            {greeting()}{first ? `, ${first}` : ""}
          </h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-xs leading-relaxed mx-auto">
            I'm your AI travel concierge. Ask me anything about trips, flights, itineraries, or local tips.
          </p>
        </div>
      </div>

      {/* Input card */}
      <div className="w-full max-w-2xl">
        <div className="rounded-2xl border border-border bg-card focus-within:border-[rgba(217,119,87,0.45)] dark:focus-within:border-[rgba(232,144,110,0.4)] transition-colors shadow-sm">
          <textarea
            ref={inputRef}
            rows={3}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
            }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); } }}
            placeholder="Where do you want to go? Ask me anything…"
            className="w-full bg-transparent px-5 pt-5 pb-3 text-base text-foreground placeholder:text-muted-foreground/50 outline-none resize-none leading-relaxed"
            disabled={isTyping}
          />
          <div className="flex items-center justify-between px-4 pb-3 pt-1 border-t border-border/40">
            <button onClick={onMic} title={isListening ? "Stop listening" : "Voice input"}
              className={`p-2 rounded-lg transition-colors ${isListening ? "bg-[rgba(217,119,87,0.15)] text-[#D97757] dark:text-[#E8906E] animate-pulse" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button onClick={onSend} disabled={!value.trim() || isTyping}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] text-white disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-all">
              {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 justify-center mt-4">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => onSuggest(s)}
              className="text-xs px-3 py-1.5 rounded-full border border-border hover:border-[rgba(217,119,87,0.4)] text-muted-foreground hover:text-foreground hover:bg-[rgba(217,119,87,0.06)] dark:hover:bg-[rgba(232,144,110,0.08)] transition-all duration-150">
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─── Sidebar ────────────────────────────────────────────────────── */
const Sidebar: React.FC<{
  sessions: ChatSession[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  user: any;
}> = ({ sessions, currentId, onSelect, onNew, user }) => {
  const groups = groupByDate(sessions);
  const initial = (user?.username?.[0] ?? user?.full_name?.[0] ?? user?.name?.[0] ?? "U").toUpperCase();

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-3 pt-1 pb-2 shrink-0">
        <button onClick={onNew}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition-colors border border-border">
          <Plus className="w-4 h-4 text-[#D97757] dark:text-[#E8906E] shrink-0" />
          New conversation
        </button>
      </div>

      <ScrollArea className="flex-1 px-2 py-1">
        {Object.entries(groups).map(([label, list]) =>
          list.length === 0 ? null : (
            <div key={label} className="mb-4">
              <p className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider opacity-60">{label}</p>
              <div className="space-y-0.5">
                {list.map((s) => (
                  <button key={s.id} onClick={() => onSelect(s.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-[13px] truncate transition-colors leading-snug flex items-center gap-2 ${
                      currentId === s.id
                        ? "bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] text-[#C4623E] dark:text-[#F0A882] font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground font-normal"
                    }`}>
                    {s.type === "plan" ? (
                      <MapPin className={`w-3.5 h-3.5 shrink-0 ${currentId === s.id ? "text-[#D97757] dark:text-[#E8906E]" : "opacity-40"}`} />
                    ) : s.type === "trip" ? (
                      <Plane className={`w-3.5 h-3.5 shrink-0 ${currentId === s.id ? "text-[#D97757] dark:text-[#E8906E]" : "opacity-40"}`} />
                    ) : (
                      <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${currentId === s.id ? "text-[#D97757] dark:text-[#E8906E]" : "opacity-40"}`} />
                    )}
                    <span className="truncate">{s.title || "Untitled"}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        )}
        {sessions.length === 0 && (
          <p className="text-xs text-muted-foreground text-center mt-8 opacity-50 px-4 leading-relaxed">
            Start a conversation to see your history here
          </p>
        )}
      </ScrollArea>

      <div className="px-3 pb-4 pt-2 border-t border-border mt-1 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold bg-[rgba(217,119,87,0.15)] text-[#C4623E] dark:text-[#F0A882] border border-[rgba(217,119,87,0.25)] shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-foreground truncate leading-tight">{user?.username ?? user?.full_name ?? user?.name ?? "Traveler"}</p>
            <p className="text-[10px] text-muted-foreground truncate">SmartTrip AI</p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─── Main export ────────────────────────────────────────────────── */
export const ChatPanel = () => {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [agentStatus, setAgentStatus] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  /* Speech recognition */
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.continuous = false; r.interimResults = false; r.lang = "en-US";
    r.onstart = () => setIsListening(true);
    r.onend = () => setIsListening(false);
    r.onresult = (e: any) => setUserInput((p) => p ? `${p} ${e.results[0][0].transcript}` : e.results[0][0].transcript);
    recognitionRef.current = r;
  }, []);

  const toggleMic = () => { if (isListening) recognitionRef.current?.stop(); else recognitionRef.current?.start(); };

  /* Sessions */
  const fetchSessions = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/chat/sessions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setSessions(await res.json());
    } catch {}
  };

  useEffect(() => { fetchSessions(); }, [token]);

  /* WebSocket */
  useEffect(() => {
    if (!token || (!currentSessionId && messages.length === 0)) return;
    const baseApiUrl = import.meta.env.VITE_API_BASE_URL; // e.g. http://localhost:5000/api
    const wsProto = baseApiUrl.startsWith('https') ? 'wss' : 'ws';
    const wsBase = baseApiUrl.replace(/^https?:\/\//, '');
    const url = `${wsProto}://${wsBase}/chat/ws?token=${token}${currentSessionId ? `&session_id=${currentSessionId}` : ""}`;
    const ws = new WebSocket(url);
    ws.onopen = () => setIsConnected(true);
    ws.onclose = () => { setIsConnected(false); setIsTyping(false); };
    ws.onerror = () => setIsTyping(false);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "history") {
        setMessages((prev) => {
            // Keep optimistic message if history is empty (new session)
            if (data.messages.length === 0 && prev.length >= 1 && prev[prev.length - 1].role === "user") {
               return prev;
            }
            return data.messages.map((m: Message) => ({ ...m, id: nextId() }));
        });
      } else if (data.type === "start") {
        setIsTyping(true);
        setAgentStatus("Thinking...");
        setMessages((p) => [...p, { role: "assistant", content: "", isStreaming: true, id: nextId() }]);
      } else if (data.type === "status") {
        setAgentStatus(data.content);
      } else if (data.type === "token") {
        setAgentStatus(null);
        setMessages((p) => {
          const last = p[p.length - 1];
          if (last?.role === "assistant" && last.isStreaming)
            return [...p.slice(0, -1), { ...last, content: last.content + data.content }];
          return p;
        });
      } else if (data.type === "end") {
        setIsTyping(false);
        setMessages((p) => {
          const last = p[p.length - 1];
          if (last?.role === "assistant" && last.isStreaming)
            return [...p.slice(0, -1), { ...last, content: data.full_response, isStreaming: false }];
          return p;
        });
      } else if (data.type === "error") {
        setIsTyping(false);
        setAgentStatus(null);
        setMessages((p) => [...p, { role: "assistant", content: `⚠️ Error: ${data.content}`, id: nextId() }]);
      }
    };
    socketRef.current = ws;
    return () => ws.close();
  }, [token, currentSessionId, messages.length === 0]);

  /* Scroll */
  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  /* Send */
  const handleSend = () => {
    const text = userInput.trim();
    if (!text || isTyping) return;
    setIsTyping(true);
    const msg: Message = { role: "user", content: text, id: nextId() };
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      setMessages([msg]);
      // Wait for WS to open
      const interval = setInterval(() => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
          socketRef.current.send(JSON.stringify({ message: text }));
          clearInterval(interval);
        }
      }, 100);
      // Timeout guard
      setTimeout(() => clearInterval(interval), 5000);
    } else {
      setMessages((p) => [...p, msg]);
      socketRef.current.send(JSON.stringify({ message: text }));
    }
    setUserInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleBook = (id: string, type: 'flight' | 'hotel') => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    const msg = `Please book the ${type} with ID ${id} for me.`;
    setMessages((p) => [...p, { role: "user", content: msg, id: nextId() }]);
    socketRef.current.send(JSON.stringify({ message: msg }));
  };

  const startNew = () => {
    setCurrentSessionId(null); setMessages([]);
    socketRef.current?.close(); socketRef.current = null;
    setUserInput("");
  };

  const userInitial = (user?.username?.[0] ?? user?.full_name?.[0] ?? user?.name?.[0] ?? "U").toUpperCase();
  const hasMessages = messages.length > 0;

  return (
    <div className="flex w-full h-full bg-background text-foreground overflow-hidden">

      {/* Sidebar */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside key="sidebar"
            initial={{ width: 0, opacity: 0 }} animate={{ width: 248, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="shrink-0 border-r border-border bg-card overflow-hidden">
            <div className="w-[248px] h-full flex flex-col">
              <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-[rgba(217,119,87,0.1)] border border-[rgba(217,119,87,0.2)]">
                    <Sparkles className="w-3 h-3 text-[#D97757] dark:text-[#E8906E]" />
                  </div>
                  <span className="text-[13px] font-semibold text-foreground">SmartTrip AI</span>
                </div>
                <button onClick={() => setSidebarOpen(false)} title="Close sidebar"
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
              <Sidebar sessions={sessions} currentId={currentSessionId} onSelect={setCurrentSessionId} onNew={startNew} user={user} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <button onClick={() => setSidebarOpen(true)} title="Open sidebar"
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-[rgba(217,119,87,0.1)] border border-[rgba(217,119,87,0.2)]">
                <Sparkles className="w-3 h-3 text-[#D97757] dark:text-[#E8906E]" />
              </div>
              <span className="text-[13px] font-semibold text-foreground">AI Concierge</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasMessages && (
              <button onClick={startNew} title="New conversation"
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? "bg-emerald-500 animate-pulse" : !hasMessages && !currentSessionId ? "bg-blue-500 animate-pulse" : "bg-muted-foreground/40"}`} />
              <span className="text-[11px] text-muted-foreground font-medium hidden sm:block">
                {isConnected ? "Online" : !hasMessages && !currentSessionId ? "Ready" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {hasMessages ? (
            <>
              <ScrollArea className="flex-1">
                <div className="max-w-2xl mx-auto px-5 py-6 space-y-7">
                  <AnimatePresence initial={false}>
                    {messages.map((m, idx) => (
                      <MessageBubble 
                        key={m.id} 
                        msg={m} 
                        userName={user?.username ?? user?.full_name ?? user?.name} 
                        userInitial={userInitial} 
                        onBook={handleBook}
                        agentStatus={idx === messages.length - 1 ? agentStatus : null}
                      />
                    ))}
                  </AnimatePresence>
                  <div ref={scrollRef} />
                </div>
              </ScrollArea>

              {/* Follow-up input */}
              <div className="px-5 pb-5 pt-3 border-t border-border shrink-0">
                <div className="max-w-2xl mx-auto">
                  <div className="flex items-end gap-2 rounded-xl border border-border bg-card px-4 py-2.5 focus-within:border-[rgba(217,119,87,0.45)] dark:focus-within:border-[rgba(232,144,110,0.4)] transition-colors">
                    <textarea
                      ref={inputRef} rows={1} value={userInput}
                      onChange={(e) => {
                        setUserInput(e.target.value);
                        e.target.style.height = "auto";
                        e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                      placeholder="Reply or ask a follow-up…"
                      className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none resize-none leading-relaxed min-h-[22px]"
                      disabled={isTyping}
                    />
                    <div className="flex items-center gap-1.5 pb-0.5 shrink-0">
                      <button onClick={toggleMic} title={isListening ? "Stop" : "Voice input"}
                        className={`p-1.5 rounded-lg transition-colors ${isListening ? "text-[#D97757] dark:text-[#E8906E] animate-pulse" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                        {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={handleSend} disabled={!userInput.trim() || isTyping}
                        className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] text-white disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-all">
                        {isTyping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-muted-foreground text-center mt-2 opacity-60">
                    SmartTrip AI can make mistakes. Verify important travel info.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <ScrollArea className="flex-1">
              <WelcomeState
                userName={user?.username ?? user?.full_name ?? user?.name}
                onSuggest={(t) => { setUserInput(t); setTimeout(() => inputRef.current?.focus(), 50); }}
                inputRef={inputRef} value={userInput} onChange={setUserInput}
                onSend={handleSend} isTyping={isTyping} isListening={isListening} onMic={toggleMic}
              />
            </ScrollArea>
          )}
        </div>
      </main>
    </div>
  );
};

export default ChatPanel;