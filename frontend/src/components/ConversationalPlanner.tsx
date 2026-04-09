import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Send, Sparkles, Loader2, Plane, Copy, Check, ThumbsUp, ThumbsDown, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/* ─── Types ──────────────────────────────────────────────────────── */
interface PlanningMessage {
  role: "user" | "assistant" | "system";
  content: string;
  isStreaming?: boolean;
  id?: number;
}

/* ─── Copy hook ──────────────────────────────────────────────────── */
function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  return { copied, copy };
}

/* ─── Blinking cursor ────────────────────────────────────────────── */
const Cursor = () => (
  <span className="inline-block w-[6px] h-[15px] rounded-[1px] ml-0.5 align-middle bg-[#D97757] dark:bg-[#E8906E] animate-blink" />
);

/* ─── AI Avatar ──────────────────────────────────────────────────── */
const AIAvatar = () => (
  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.22)] dark:border-[rgba(232,144,110,0.2)]">
    <Sparkles className="w-3.5 h-3.5 text-[#D97757] dark:text-[#E8906E]" />
  </div>
);

/* ─── User Avatar ────────────────────────────────────────────────── */
const UserAvatar: React.FC<{ initial?: string }> = ({ initial = "U" }) => (
  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold select-none bg-[rgba(217,119,87,0.15)] dark:bg-[rgba(232,144,110,0.15)] text-[#C4623E] dark:text-[#F0A882] border border-[rgba(217,119,87,0.25)] dark:border-[rgba(232,144,110,0.22)]">
    {initial}
  </div>
);

/* ─── Message action bar ─────────────────────────────────────────── */
const MessageActions: React.FC<{ content: string }> = ({ content }) => {
  const { copied, copy } = useCopy(content);
  const [liked, setLiked] = useState<null | "up" | "down">(null);
  return (
    <div className="flex items-center gap-0.5 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
      <button
        onClick={copy}
        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        title="Copy"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
      <button
        onClick={() => setLiked(liked === "up" ? null : "up")}
        className={`p-1.5 rounded-md transition-colors hover:bg-muted ${liked === "up" ? "text-[#D97757] dark:text-[#E8906E]" : "text-muted-foreground hover:text-foreground"}`}
        title="Good response"
      >
        <ThumbsUp className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={() => setLiked(liked === "down" ? null : "down")}
        className={`p-1.5 rounded-md transition-colors hover:bg-muted ${liked === "down" ? "text-[#D97757] dark:text-[#E8906E]" : "text-muted-foreground hover:text-foreground"}`}
        title="Bad response"
      >
        <ThumbsDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

/* ─── Suggestion chips ───────────────────────────────────────────── */
const SUGGESTIONS = [
  "I want to visit Goa for 5 days under ₹50,000",
  "Plan a Europe trip in October",
  "Beach holiday for 2 people, budget ₹1L",
  "Adventure trip to Manali in December",
];

/* ─── Welcome / empty state ──────────────────────────────────────── */
const WelcomeState: React.FC<{ onSuggest: (t: string) => void; userName?: string }> = ({
  onSuggest,
  userName,
}) => (
  <div className="flex flex-col items-center justify-center h-full gap-6 px-4 py-8 text-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)]">
        <Plane className="w-5 h-5 text-[#D97757] dark:text-[#E8906E]" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-foreground">
          {userName ? `Hi, ${userName.split(" ")[0]}` : "Hello"} — let's plan your trip ✈️
        </h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-xs leading-relaxed">
          Tell me where you want to go, your budget, and travel dates. I'll build the perfect itinerary.
        </p>
      </div>
    </div>
    <div className="flex flex-wrap gap-2 justify-center max-w-sm">
      {SUGGESTIONS.map((s) => (
        <button
          key={s}
          onClick={() => onSuggest(s)}
          className="text-xs px-3 py-1.5 rounded-full border border-border hover:border-[rgba(217,119,87,0.4)] dark:hover:border-[rgba(232,144,110,0.35)] text-muted-foreground hover:text-foreground hover:bg-[rgba(217,119,87,0.06)] dark:hover:bg-[rgba(232,144,110,0.08)] transition-all duration-150 text-left"
        >
          {s}
        </button>
      ))}
    </div>
  </div>
);

/* ─── System pill ────────────────────────────────────────────────── */
const SystemPill: React.FC<{ content: string }> = ({ content }) => (
  <div className="flex justify-center my-2">
    <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-[rgba(217,119,87,0.25)] dark:border-[rgba(232,144,110,0.2)] bg-[rgba(217,119,87,0.07)] dark:bg-[rgba(232,144,110,0.07)] text-[#C4623E] dark:text-[#F0A882] text-xs font-medium">
      <Plane className="w-3.5 h-3.5 animate-bounce" />
      {content}
    </div>
  </div>
);

/* ─── Single message ─────────────────────────────────────────────── */
const MessageRow: React.FC<{ msg: PlanningMessage; userInitial?: string }> = ({
  msg,
  userInitial = "U",
}) => {
  if (msg.role === "system") return <SystemPill content={msg.content} />;

  const isUser = msg.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} group`}
    >
      {isUser ? <UserAvatar initial={userInitial} /> : <AIAvatar />}

      <div className={`flex flex-col max-w-[82%] ${isUser ? "items-end" : "items-start"}`}>
        {/* Role label */}
        <span className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-0.5">
          {isUser ? "You" : "Trip Architect"}
        </span>

        {/* User bubble */}
        {isUser ? (
          <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm leading-relaxed bg-[#D97757] dark:bg-[#C4623E] text-white">
            {msg.content}
          </div>
        ) : (
          /* Assistant — prose only, no bubble */
          <div className="text-sm leading-relaxed text-foreground w-full">
            <div className="smarttrip-md">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              {msg.isStreaming && (msg.content ? <Cursor /> : (
                <span className="flex items-center gap-1.5 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: "120ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: "240ms" }} />
                </span>
              ))}
            </div>
            {!msg.isStreaming && <MessageActions content={msg.content} />}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/* ─── Main export ────────────────────────────────────────────────── */
let _msgId = 0;
const nextId = () => ++_msgId;

export function ConversationalPlanner({
  onPlanGenerated,
}: {
  onPlanGenerated: (plan: any) => void;
}) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<PlanningMessage[]>([]);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /* Load history */
  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/plan-chat/history", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.messages?.length > 0) {
            setMessages(data.messages.map((m: PlanningMessage) => ({ ...m, id: nextId() })));
          }
        }
      } catch (err) {
        console.error("History fetch error", err);
      }
    };
    load();
  }, [token]);

  /* Auto scroll */
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /* Send */
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isGenerating) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text, id: nextId() }]);
    setIsGenerating(true);

    try {
      const res = await fetch("http://localhost:5000/api/plan-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply, id: nextId() },
      ]);

      if (data.is_complete && data.prefs) {
        setMessages((prev) => [
          ...prev,
          {
            role: "system",
            content: "All set! Orchestrating your trip now…",
            id: nextId(),
          },
        ]);
        onPlanGenerated(data.prefs);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "system", content: "Connection error. Please try again.", id: nextId() },
      ]);
    } finally {
      setIsGenerating(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleSuggest = (text: string) => {
    setInput(text);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const hasMessages = messages.length > 0;
  const userInitial =
    (user?.username?.[0] ?? user?.name?.[0] ?? "U").toUpperCase();

  return (
    <div className="flex flex-col h-[calc(100vh-280px)] min-h-[500px] w-full max-w-4xl mx-auto rounded-2xl overflow-hidden border border-border bg-background">

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)]">
            <Plane className="w-4 h-4 text-[#D97757] dark:text-[#E8906E]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground leading-tight">Trip Architect</h3>
            <p className="text-[11px] text-muted-foreground leading-tight">AI-powered travel planner</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasMessages && (
            <button
              onClick={() => setMessages([])}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="New conversation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] text-muted-foreground font-medium">Listening</span>
          </div>
        </div>
      </div>

      {/* ── Messages / Welcome ── */}
      <ScrollArea className="flex-1 min-h-0">
        {hasMessages ? (
          <div className="px-5 py-6 max-w-2xl mx-auto space-y-7">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <MessageRow
                  key={msg.id ?? msg.content.slice(0, 20)}
                  msg={msg}
                  userInitial={userInitial}
                />
              ))}
            </AnimatePresence>

            {/* Typing indicator */}
            {isGenerating && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <AIAvatar />
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-0.5">
                    Trip Architect
                  </span>
                  <div className="flex items-center gap-1.5 pt-1">
                    {[0, 120, 240].map((d) => (
                      <span
                        key={d}
                        className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce"
                        style={{ animationDelay: `${d}ms` }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            <div ref={scrollRef} />
          </div>
        ) : (
          <WelcomeState onSuggest={handleSuggest} userName={user?.name ?? user?.username} />
        )}
      </ScrollArea>

      {/* ── Input ── */}
      <div className="shrink-0 px-5 pb-4 pt-3 border-t border-border">
        <form onSubmit={handleSend} className="max-w-2xl mx-auto">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 focus-within:border-[rgba(217,119,87,0.5)] dark:focus-within:border-[rgba(232,144,110,0.4)] transition-colors">
            <input
              ref={inputRef}
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="E.g., 5 days in Goa, budget ₹50,000, departing Mumbai…"
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none leading-relaxed"
              disabled={isGenerating}
            />
            <button
              type="submit"
              disabled={!input.trim() || isGenerating}
              className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] text-white transition-all duration-150 disabled:opacity-35 disabled:cursor-not-allowed active:scale-95"
            >
              {isGenerating
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Send className="w-3.5 h-3.5" />}
            </button>
          </div>
        </form>
        <p className="text-[10.5px] text-muted-foreground text-center mt-2.5 max-w-2xl mx-auto">
          SmartTrip AI will ask follow-up questions to refine your plan before generating.
        </p>
      </div>
    </div>
  );
}

export default ConversationalPlanner;