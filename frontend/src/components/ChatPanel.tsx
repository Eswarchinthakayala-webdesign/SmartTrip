import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { Send, Loader2, Sparkles, Copy, Check, ThumbsUp, ThumbsDown, RotateCcw, MessageSquare, Plus, Clock, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";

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
    last_at: string;
    trip_id: string | null;
}

/* ─── AI avatar ──────────────────────────────────────────────────── */
const AIAvatar = () => (
  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.22)] dark:border-[rgba(232,144,110,0.2)]">
    <Sparkles className="w-3.5 h-3.5 text-[#D97757] dark:text-[#E8906E]" />
  </div>
);

const UserAvatar: React.FC<{ name?: string }> = ({ name }) => {
  const initials = name ? name[0].toUpperCase() : "U";
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 bg-primary/15 text-primary border border-primary/20">
      {initials}
    </div>
  );
};

/* ─── Message bubble ─────────────────────────────────────────────── */
const MessageBubble: React.FC<{ msg: Message; userName?: string }> = ({ msg, userName }) => {
  const isUser = msg.role === "user";
  return (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {isUser ? <UserAvatar name={userName} /> : <AIAvatar />}
      <div className={`max-w-[85%] ${isUser ? "text-right" : "text-left"}`}>
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">
            {isUser ? (userName || 'You') : 'SmartTrip AI'}
        </p>
        <div className={`text-sm leading-relaxed p-4 rounded-2xl ${isUser ? 'bg-primary text-primary-foreground' : 'bg-muted/30 border border-border/50'}`}>
            <div className="smarttrip-md">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
            </div>
        </div>
      </div>
    </motion.div>
  );
};

export const ChatPanel = () => {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  
  const socketRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgIdCounter = useRef(0);

  const fetchSessions = async () => {
    try {
        const res = await fetch("http://localhost:5000/api/chat/sessions", {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            setSessions(data);
            if (data.length > 0 && !currentSessionId) {
                setCurrentSessionId(data[0].id);
            }
        }
    } catch (err) { console.error(err); }
  };

  useEffect(() => { if (token) fetchSessions(); }, [token]);

  useEffect(() => {
    if (!token) return;
    
    const wsUrl = `ws://localhost:5000/ws/chat?token=${token}${currentSessionId ? `&session_id=${currentSessionId}` : ''}`;
    const socket = new WebSocket(wsUrl);
    
    socket.onopen = () => setIsConnected(true);
    socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'history') {
            setMessages(data.messages);
        } else if (data.type === 'start') {
            setIsTyping(true);
            setMessages(prev => [...prev, { role: 'assistant', content: "", isStreaming: true }]);
        } else if (data.type === 'token') {
            setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last && last.role === 'assistant' && last.isStreaming) {
                    return [...prev.slice(0, -1), { ...last, content: last.content + data.content }];
                }
                return prev;
            });
        } else if (data.type === 'end') {
            setIsTyping(false);
            setMessages(prev => {
                const last = prev[prev.length - 1];
                return [...prev.slice(0, -1), { ...last, content: data.full_response, isStreaming: false }];
            });
            fetchSessions(); // Refresh session titles/order
        }
    };
    socket.onclose = () => setIsConnected(false);
    socketRef.current = socket;

    return () => socket.close();
  }, [token, currentSessionId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!userInput.trim() || isTyping) return;
    setMessages(prev => [...prev, { role: 'user', content: userInput }]);
    socketRef.current?.send(JSON.stringify({ message: userInput }));
    setUserInput("");
    if (window.innerWidth >= 768) {
        setTimeout(() => inputRef.current?.focus(), 10);
    }
  };

  const startNewChat = () => {
    setCurrentSessionId(null);
    setMessages([]);
  };

  return (
    <div className="flex h-full bg-background border border-border/50 rounded-2xl overflow-hidden shadow-sm relative">
      
      {/* ── Mobile Overlay ── */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[60] md:hidden"
          />
        )}
      </AnimatePresence>

      {/* ── Sidebar (Draggable/Animated) ── */}
      <motion.div 
        initial={false}
        animate={{ 
          width: isSidebarOpen ? (window.innerWidth < 768 ? 260 : 288) : 0, 
          opacity: isSidebarOpen ? 1 : (window.innerWidth < 768 ? 0 : 1),
          x: isSidebarOpen ? 0 : (window.innerWidth < 768 ? -260 : 0)
        }}
        transition={{ type: "spring", stiffness: 350, damping: 35 }}
        className={`
          border-r border-border/50 bg-muted/10 flex flex-col shrink-0 overflow-hidden z-[70]
          absolute md:relative h-full top-0 left-0
          ${isSidebarOpen ? 'shadow-2xl md:shadow-none' : ''}
        `}
      >
        <div className="p-4 border-b border-border/50 flex items-center justify-between">
            <Button onClick={startNewChat} className="flex-1 justify-start gap-2 bg-primary/10 text-primary hover:bg-primary/20 border-none shadow-none font-bold uppercase tracking-widest text-[10px]">
                <Plus className="w-4 h-4" /> New Chat
            </Button>
            <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 hover:bg-muted rounded-lg">
                <ChevronRight className="w-4 h-4 rotate-180" />
            </button>
        </div>
        <ScrollArea className="flex-1">
            <div className="p-3 space-y-1">
                <p className="px-2 pb-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Recent Sessions</p>
                {sessions.map(s => (
                    <button 
                        key={s.id} 
                        onClick={() => {
                            setCurrentSessionId(s.id);
                            if (window.innerWidth < 768) setIsSidebarOpen(false);
                        }}
                        className={`w-full group flex items-start gap-3 p-3 rounded-xl transition-all text-left ${currentSessionId === s.id ? 'bg-primary/5 border-primary/20 text-primary' : 'hover:bg-muted/50 text-muted-foreground'}`}
                    >
                        <MessageSquare className={`w-4 h-4 shrink-0 mt-0.5 ${currentSessionId === s.id ? 'text-primary' : 'text-muted-foreground/50'}`} />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate leading-none mb-1">{s.title || 'Untitled Chat'}</p>
                            <div className="flex items-center gap-1.5 opacity-60">
                                <Clock className="w-3 h-3" />
                                <span className="text-[10px] font-medium uppercase tracking-tight">
                                    {new Date(s.last_at).toLocaleDateString()}
                                </span>
                            </div>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ${currentSessionId === s.id ? 'opacity-100' : ''}`} />
                    </button>
                ))}
            </div>
        </ScrollArea>
      </motion.div>

      {/* ── Chat Content ── */}
      <div className="flex-1 flex flex-col bg-background relative min-w-0">
        <div className="h-14 border-b border-border/50 flex items-center justify-between px-4 md:px-6 shrink-0">
            <div className="flex items-center gap-2 md:gap-3">
                <button 
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground"
                >
                    {isSidebarOpen ? <ChevronRight className="w-4 h-4 rotate-180 hidden md:block" /> : <MessageSquare className="w-4 h-4" />}
                    {isSidebarOpen && <MessageSquare className="w-4 h-4 md:hidden" />}
                </button>
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-primary/10 rounded-lg shrink-0">
                        <Sparkles className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-bold text-sm tracking-tight truncate">AI Concierge</h3>
                        <div className="flex items-center gap-1 md:hidden">
                            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-muted'}`} />
                            <span className="text-[10px] font-bold text-muted-foreground uppercase">Online</span>
                        </div>
                    </div>
                    <span className={`w-2 h-2 rounded-full ml-1 hidden md:block ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-muted'}`} />
                </div>
            </div>
            <div className="flex items-center gap-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest hidden sm:flex">
                <span>Mistral Large</span>
                <span className="opacity-30">|</span>
                <span>Contextual Engine</span>
            </div>
        </div>

        <ScrollArea className="flex-1 p-4 md:p-6">
            <div className="max-w-3xl mx-auto space-y-8">
                {messages.length === 0 && !isTyping && (
                    <div className="flex flex-col items-center justify-center py-12 md:py-20 text-center opacity-40">
                        <Sparkles className="w-10 h-10 md:w-12 md:h-12 mb-4 text-primary" />
                        <h2 className="text-lg md:text-xl font-bold mb-2 uppercase tracking-tighter">Your AI Travel Partner</h2>
                        <p className="text-xs md:text-sm max-w-[260px] md:max-w-sm">Ask about your current trip, find hidden gems, or get travel advice in real-time.</p>
                    </div>
                )}
                {messages.map((m, i) => (
                    <MessageBubble key={i} msg={m} userName={user?.username} />
                ))}
                <div ref={scrollRef} />
            </div>
        </ScrollArea>

        <div className="p-4 md:p-6 pt-0 shrink-0">
            <form onSubmit={handleSend} className="max-w-3xl mx-auto">
                <div className="relative group z-10">
                    <textarea 
                        ref={inputRef}
                        autoFocus
                        rows={1}
                        value={userInput}
                        onChange={e => {
                            setUserInput(e.target.value);
                            e.target.style.height = 'auto';
                            e.target.style.height = e.target.scrollHeight + 'px';
                        }}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSend();
                                e.currentTarget.style.height = 'auto';
                            }
                        }}
                        placeholder="Message your concierge..."
                        className="w-full bg-card border border-border/50 hover:border-primary/30 focus:border-primary/50 focus:ring-4 focus:ring-primary/5 rounded-2xl px-4 md:px-5 py-3.5 md:py-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all pr-12 md:pr-14 resize-none max-h-32 overflow-y-auto"
                        disabled={isTyping}
                    />
                    <button 
                        type="submit"
                        disabled={!userInput.trim() || isTyping}
                        className="absolute right-2 md:right-3 top-1/2 -translate-y-1/2 w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm hover:scale-105 active:scale-95 disabled:opacity-30 transition-all"
                    >
                        {isTyping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-4 h-4" />}
                    </button>
                </div>
                <p className="text-[9px] md:text-[10px] text-center text-muted-foreground mt-3 font-medium opacity-60 uppercase tracking-widest">
                    AI can make mistakes. Verify important info.
                </p>
            </form>
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;