import React, { useState, useRef, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Send, Loader2, Sparkles, Plane, MapPin, Calendar, Wallet,
  Mic, MicOff, RotateCcw, Copy, Check, ThumbsUp, ThumbsDown
} from "lucide-react";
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
const MessageActions: React.FC<{ content: string; isSystem?: boolean }> = ({ content, isSystem }) => {
  const { copied, copy } = useCopy(content);
  const [liked, setLiked] = useState<null | "up" | "down">(null);
  
  if (isSystem) return null;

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

/* ─── System pill ────────────────────────────────────────────────── */
const SystemPill: React.FC<{ content: string }> = ({ content }) => (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-center my-6">
    <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-[rgba(217,119,87,0.2)] bg-[rgba(217,119,87,0.05)] dark:bg-[rgba(232,144,110,0.05)] text-[#C4623E] dark:text-[#F0A882] text-[10px] font-bold uppercase tracking-widest shadow-sm">
      <Sparkles className="w-3 h-3 animate-pulse" />
      {content}
    </div>
  </motion.div>
);

/* ─── Message bubble ─────────────────────────────────────────────── */
const MessageBubble: React.FC<{ msg: PlanningMessage; userInitial?: string; userName?: string }> = ({
  msg, userInitial = "U", userName
}) => {
  if (msg.role === "system") return <SystemPill content={msg.content} />;

  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} group`}
    >
      {isUser ? <UserAvatar initial={userInitial} /> : <AIAvatar />}
      <div className={`flex flex-col max-w-[82%] ${isUser ? "items-end" : "items-start"}`}>
        <span className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-0.5">
          {isUser ? (userName ?? "Traveler") : "Trip Architect"}
        </span>
        {isUser ? (
          <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm leading-relaxed bg-[#D97757] dark:bg-[#C4623E] text-white">
            {msg.content}
          </div>
        ) : (
          <div className="text-sm leading-relaxed text-foreground w-full">
            <div className="smarttrip-md">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {msg.content
                  .replace(/^```markdown\s+([\s\S]*?)\s+```$/g, '$1')
                  .replace(/^```\s+([\s\S]*?)\s+```$/g, '$1')
                  .replace(/([^\n])\n(#+\s)/g, '$1\n\n$2')
                  .replace(/^(#+)([^\s#])/gm, '$1 $2')
                  .trim()}
              </ReactMarkdown>
              {msg.isStreaming && (
                msg.content ? <Cursor /> : (
                  <span className="flex items-center gap-1.5 mt-1">
                    {[0, 120, 240].map((d) => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </span>
                )
              )}
            </div>
            {!msg.isStreaming && <MessageActions content={msg.content} isSystem={msg.role === "system"} />}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/* ─── Suggestions ────────────────────────────────────────────────── */
const SUGGESTIONS = [
  "5 days in Goa for ₹50,000",
  "Europe trip in October",
  "Manali adventure trip",
  "Spiritual tour of Chennai",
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
          <Plane className="w-6 h-6 text-[#D97757] dark:text-[#E8906E]" />
        </div>
        <div>
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground" style={{ fontFamily: "'Lora', Georgia, serif" }}>
            {greeting()}{first ? `, ${first}` : ""}
          </h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm leading-relaxed mx-auto">
            I'm your Trip Architect. Tell me your destination or ideas, and I'll orchestrate specialized agents to build your perfect journey.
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
            placeholder="Where do you want to go? Build your itinerary…"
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

/* ─── Main export ────────────────────────────────────────────────── */
export function ConversationalPlanner({
  onPlanGenerated,
}: {
  onPlanGenerated: (plan: any) => void;
}) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<PlanningMessage[]>([]);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  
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
    r.onresult = (e: any) => setInput((p) => p ? `${p} ${e.results[0][0].transcript}` : e.results[0][0].transcript);
    recognitionRef.current = r;
  }, []);

  const toggleMic = () => { if (isListening) recognitionRef.current?.stop(); else recognitionRef.current?.start(); };

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/plan-chat/history`, {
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

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isGenerating) return;

    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setMessages((prev) => [...prev, { role: "user", content: text, id: nextId() }]);
    setIsGenerating(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/plan-chat`, {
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
            content: "Protocols confirmed. Initiating orchestration sequence...",
            id: nextId(),
          },
        ]);
        onPlanGenerated(data.prefs);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "system", content: "Architecture engine offline. Retrying link...", id: nextId() },
      ]);
    } finally {
      setIsGenerating(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleSuggest = (text: string) => {
    setInput(text);
    setTimeout(() => {
        if (inputRef.current) {
            inputRef.current.style.height = 'auto';
            inputRef.current.style.height = inputRef.current.scrollHeight + 'px';
            inputRef.current.focus();
        }
    }, 50);
  };

  const userInitial = (user?.username?.[0] || user?.full_name?.[0] || user?.name?.[0] || "U").toUpperCase();
  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-full bg-background text-foreground overflow-hidden rounded-2xl border border-border">
      {/* Main Container */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0 z-10 bg-background/80 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-[rgba(217,119,87,0.1)] border border-[rgba(217,119,87,0.2)]">
              <Plane className="w-3 h-3 text-[#D97757] dark:text-[#E8906E]" />
            </div>
            <span className="text-[13px] font-semibold text-foreground">Trip Architect</span>
          </div>

          <div className="flex items-center gap-2">
             {hasMessages && (
              <button onClick={() => setMessages([])} title="Start new plan"
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors flex items-center gap-1">
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="text-[11px] font-medium hidden sm:block">Reset Plan</span>
              </button>
            )}
            <div className="flex items-center gap-1.5 ml-2 border-l border-border pl-3">
              <span className={`w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse`} />
              <span className="text-[11px] text-muted-foreground font-medium hidden sm:block">
                Architect Online
              </span>
            </div>
          </div>
        </div>

        {/* Chat Body */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
           {hasMessages ? (
             <>
               <ScrollArea className="flex-1">
                 <div className="max-w-2xl mx-auto px-5 py-6 space-y-7">
                   <AnimatePresence initial={false}>
                     {messages.map((m) => (
                       <MessageBubble key={m.id} msg={m} userName={user?.username ?? user?.full_name ?? user?.name} userInitial={userInitial} />
                     ))}
                     {isGenerating && (
                       <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 flex-row group">
                         <AIAvatar />
                         <div className="flex flex-col max-w-[82%] items-start">
                           <span className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-0.5">Trip Architect</span>
                           <div className="flex items-center gap-1.5 mt-2 px-1">
                              {[0, 120, 240].map((d) => (
                                <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#D97757] dark:bg-[#E8906E] animate-bounce" style={{ animationDelay: `${d}ms` }} />
                              ))}
                           </div>
                         </div>
                       </motion.div>
                     )}
                   </AnimatePresence>
                   <div ref={scrollRef} />
                 </div>
               </ScrollArea>
 
               {/* Follow-up input */}
               <div className="px-5 pb-5 pt-3 border-t border-border shrink-0">
                 <div className="max-w-2xl mx-auto">
                   <div className="flex items-end gap-2 rounded-xl border border-border bg-card px-4 py-2.5 focus-within:border-[rgba(217,119,87,0.45)] dark:focus-within:border-[rgba(232,144,110,0.4)] transition-colors">
                     <textarea
                       ref={inputRef} rows={1} value={input}
                       onChange={(e) => {
                         setInput(e.target.value);
                         e.target.style.height = "auto";
                         e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                       }}
                       onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                       placeholder="Provide more trip details…"
                       className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none resize-none leading-relaxed min-h-[22px]"
                       disabled={isGenerating}
                     />
                     <div className="flex items-center gap-1.5 pb-0.5 shrink-0">
                       <button onClick={toggleMic} title={isListening ? "Stop" : "Voice input"}
                         className={`p-1.5 rounded-lg transition-colors ${isListening ? "text-[#D97757] dark:text-[#E8906E] animate-pulse" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                         {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                       </button>
                       <button onClick={handleSend} disabled={!input.trim() || isGenerating}
                         className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] text-white disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-all">
                         {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                       </button>
                     </div>
                   </div>
                   <div className="flex items-center justify-between mt-2 px-1">
                      <p className="text-[10.5px] text-muted-foreground opacity-60">
                         Provide Destination, Budget, Dates, Travelers, and Interests.
                      </p>
                      <div className="flex gap-2">
                          <MapPin className={`w-3.5 h-3.5 ${messages.length > 2 ? 'text-emerald-500' : 'text-muted-foreground/40'}`} />
                          <Calendar className={`w-3.5 h-3.5 ${messages.length > 4 ? 'text-emerald-500' : 'text-muted-foreground/40'}`} />
                          <Wallet className={`w-3.5 h-3.5 ${messages.length > 6 ? 'text-emerald-500' : 'text-muted-foreground/40'}`} />
                      </div>
                   </div>
                 </div>
               </div>
             </>
           ) : (
             <ScrollArea className="flex-1">
               <WelcomeState
                 userName={user?.username ?? user?.full_name ?? user?.name}
                 onSuggest={handleSuggest}
                 inputRef={inputRef} value={input} onChange={setInput}
                 onSend={handleSend} isTyping={isGenerating} isListening={isListening} onMic={toggleMic}
               />
             </ScrollArea>
           )}
        </div>
      </main>
    </div>
  );
}

export default ConversationalPlanner;
