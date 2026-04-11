import React, { useState, useEffect, useRef } from "react";
import {
  Users, MapPin, Share2, Plus, DollarSign,
  ThumbsUp, ThumbsDown, MessageSquare, Zap, Shield,
  UserPlus, Compass, CheckCircle2, Clock, ArrowRight,
  Copy, Wifi, WifiOff, ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Member {
  id: string; name: string; role: string;
  lat?: number; lng?: number; lastActive?: string;
}
interface Activity {
  id: string; title: string;
  votes: { up: number; down: number }; comments: number;
}
interface Expense {
  id: string; description: string; amount: number; payer: string; date: string;
}
interface Task {
  id: string; title: string; priority: string; status: string;
}
interface ChatMessage {
  id: string; user_id: string; user_name: string; content: string; created_at: string;
}
interface GroupManagerProps {
  tripId: string; token?: string; onRefresh?: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const ACCENT        = 'hsl(var(--primary))';
const ACCENT_CORAL  = 'hsl(var(--primary) / 0.8)';
const WARM_SAND     = 'hsl(var(--secondary))';
const BORDER_COLOR  = 'hsl(var(--border))';
const TEXT_PRIMARY  = 'hsl(var(--foreground))';
const TEXT_MUTED    = 'hsl(var(--muted-foreground))';

const PRIORITY_DOT: Record<string, string> = {
  high: 'hsl(var(--secondary-foreground) / 0.8)', // Adjusting for theme
  med: ACCENT, 
  low: 'hsl(var(--sidebar-primary) / 0.7)', 
};

function ts() {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-2">
      <p className="text-[10px] uppercase font-sans tracking-[0.5px] text-muted-foreground font-medium opacity-60">{title}</p>
      {action}
    </div>
  );
}

function AccentBtn({ onClick, children, className = '' }: { onClick?: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-sans font-medium text-white transition-all hover:opacity-90 active:scale-[0.98] ${className} bg-primary`}
      style={{ boxShadow: `0 0 0 1px hsl(var(--primary))` }}
    >
      {children}
    </button>
  );
}

function OutlineBtn({ onClick, children }: { onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-secondary text-[12px] font-sans font-medium text-secondary-foreground hover:bg-muted transition-colors"
      style={{ boxShadow: `0 0 0 1px hsl(var(--border))` }}
    >
      {children}
    </button>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export const GroupManager: React.FC<GroupManagerProps> = ({ tripId, token: propToken, onRefresh }) => {
  const authToken = propToken || localStorage.getItem('token');

  const [isGroup,      setIsGroup]      = useState(false);
  const [loading,      setLoading]      = useState(true);
  const [groupInfo,    setGroupInfo]    = useState<{ id: string; name: string; invite_code: string } | null>(null);
  const [members,      setMembers]      = useState<Member[]>([]);
  const [expenses,     setExpenses]     = useState<Expense[]>([]);
  const [activities,   setActivities]   = useState<Activity[]>([]);
  const [tasks,        setTasks]        = useState<Task[]>([]);
  const [isSharing,    setIsSharing]    = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput,    setChatInput]    = useState('');
  const [taskModal,    setTaskModal]    = useState(false);
  const [expModal,     setExpModal]     = useState(false);
  const [joinCode,     setJoinCode]     = useState('');
  const [pendingTask,  setPendingTask]  = useState({ title: '', priority: 'med' });
  const [pendingExp,   setPendingExp]   = useState({ description: '', amount: '' });

  const wsRef      = useRef<WebSocket | null>(null);
  const chatWsRef  = useRef<WebSocket | null>(null);
  const scrollRef  = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchGroupData();
    return () => { wsRef.current?.close(); chatWsRef.current?.close(); };
  }, [tripId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // ── API ────────────────────────────────────────────────────────────────────
  const fetchGroupData = async () => {
    if (!tripId || !authToken || authToken === 'null') { setLoading(false); return; }
    try {
      const res  = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/info/${tripId}`, { headers: { Authorization: `Bearer ${authToken}` } });
      const data = await res.json();
      if (data.is_group) {
        setIsGroup(true);
        setGroupInfo({ id: data.group_id, name: data.name, invite_code: data.invite_code });
        setMembers(data.members || []);
        const [actsR, expR, taskR, chatR] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/trip-activities/${tripId}`,      { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/expenses-list/${tripId}`,         { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/tasks/${data.group_id}`,          { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/chat-history/${data.group_id}`,   { headers: { Authorization: `Bearer ${authToken}` } }),
        ]);
        if (actsR.ok)  setActivities(await actsR.json());
        if (expR.ok)   setExpenses(await expR.json());
        if (taskR.ok)  setTasks(await taskR.json());
        if (chatR.ok)  setChatMessages(await chatR.json());
        connectChatWS(data.group_id);
      } else {
        setIsGroup(false);
      }
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const connectChatWS = (groupId: string) => {
    chatWsRef.current?.close();
    const wsBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
    const ws = new WebSocket(`${wsBaseUrl}/groups/ws/chat/${groupId}?token=${authToken}`);
    ws.onmessage = (e) => {
      const d = JSON.parse(e.data);
      if (d.type === 'chat_message') setChatMessages((p) => [...p, d]);
    };
    chatWsRef.current = ws;
  };

  const sendChat = () => {
    if (!chatInput.trim() || !chatWsRef.current) return;
    chatWsRef.current.send(JSON.stringify({ content: chatInput }));
    setChatInput('');
  };

  const createGroup = async () => {
    try {
      const res  = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ trip_id: tripId, name: 'Expedition Squad' }),
      });
      const data = await res.json();
      if (data.status === 'success') { toast.success('Group created!'); onRefresh?.(); fetchGroupData(); }
    } catch { toast.error('Failed to create group.'); }
  };

  const joinGroup = async () => {
    if (!joinCode.trim()) return;
    try {
      const res  = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ invite_code: joinCode }),
      });
      const data = await res.json();
      if (data.status === 'success' || data.status === 'already_member') { toast.success('Joined group!'); onRefresh?.(); fetchGroupData(); }
      else toast.error('Invalid invite code.');
    } catch { toast.error('Error joining group.'); }
  };

  const addTask = async () => {
    if (!pendingTask.title) return;
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/tasks/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ group_id: groupInfo?.id, title: pendingTask.title, priority: pendingTask.priority }),
      });
      setTaskModal(false);
      setPendingTask({ title: '', priority: 'med' });
      fetchGroupData();
    } catch { toast.error('Failed to add task.'); }
  };

  const toggleTask = async (taskId: string) => {
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/tasks/${taskId}/toggle`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${authToken}` },
      });
      setTasks((p) => p.map((t) => t.id === taskId ? { ...t, status: t.status === 'done' ? 'pending' : 'done' } : t));
    } catch { /* silent */ }
  };

  const handleVote = async (actId: string, vote: number) => {
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ group_id: groupInfo?.id, activity_id: actId, vote }),
      });
      const r = await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/trip-activities/${tripId}`, { headers: { Authorization: `Bearer ${authToken}` } });
      if (r.ok) setActivities(await r.json());
    } catch { /* silent */ }
  };

  const addExpense = async () => {
    const amount = parseFloat(pendingExp.amount);
    if (!pendingExp.description || isNaN(amount)) return;
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL}/groups/expense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          group_id: groupInfo?.id, trip_id: tripId,
          description: pendingExp.description, amount,
          splits: members.map((m) => ({ user_id: m.id, amount: amount / members.length })),
        }),
      });
      setExpModal(false);
      setPendingExp({ description: '', amount: '' });
      toast.success('Expense split equally.');
      fetchGroupData();
    } catch { toast.error('Failed to log expense.'); }
  };

  const toggleLocation = () => {
    if (isSharing) {
      wsRef.current?.close(); setIsSharing(false); toast.info('Location sharing stopped.');
    } else {
      if (!navigator.geolocation) { toast.error('Geolocation not supported.'); return; }
      const wsBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
      const ws = new WebSocket(`${wsBaseUrl}/groups/ws/location/${groupInfo?.id}?token=${authToken}`);
      ws.onopen = () => { setIsSharing(true); toast.success('Location sharing active.'); };
      ws.onmessage = (e) => {
        const d = JSON.parse(e.data);
        if (d.type === 'location_update')
          setMembers((p) => p.map((m) => m.id === d.user_id ? { ...m, lat: d.lat, lng: d.lng, lastActive: 'Just now' } : m));
      };
      const iv = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN)
          navigator.geolocation.getCurrentPosition((pos) => ws.send(JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })));
        else clearInterval(iv);
      }, 30000);
      wsRef.current = ws;
    }
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="h-64 flex items-center justify-center gap-2 text-muted-foreground text-[13px]">
      {[0, 150, 300].map((d) => (
        <span key={d} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: ACCENT, animationDelay: `${d}ms` }} />
      ))}
      <span style={{ fontFamily: 'var(--font-mono)' }}>Loading group data…</span>
    </div>
  );

  // ── No group: onboarding ───────────────────────────────────────────────────
  if (!isGroup) return (
    <div className="w-full max-w-2xl mx-auto py-12 flex flex-col gap-10">
      {/* Hero */}
      <div className="rounded-[32px] border border-border bg-card p-12 text-center flex flex-col items-center gap-6 shadow-sm">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-primary/10 border border-primary/20">
          <Users className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h2 className="text-[32px] font-serif font-medium text-foreground leading-tight">Travel is better together</h2>
          <p className="text-[17px] font-sans text-muted-foreground mt-3 max-w-md leading-relaxed">
            Invite your squad to share the itinerary, split costs, and vote on the next adventure in real time.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm mt-4">
          <AccentBtn onClick={createGroup} className="flex-1 justify-center py-3">
            <Zap className="w-4 h-4" /> Start Expedition
          </AccentBtn>
          <div className="flex flex-1 items-center gap-2 px-3 h-12 rounded-xl border border-border bg-muted/30 focus-within:border-primary/50 transition-colors ring-1 ring-transparent focus-within:ring-primary/10 pb-0.5">
            <input
              className="flex-1 bg-transparent text-[14px] font-sans text-foreground placeholder:text-muted-foreground/40 outline-none"
              placeholder="Enter Invite Code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && joinGroup()}
            />
            <button onClick={joinGroup} className="flex-shrink-0 p-1 hover:bg-card rounded-md transition-colors">
              <ArrowRight className="w-4 h-4 text-muted-foreground hover:text-primary transition-colors" />
            </button>
          </div>
        </div>
      </div>

      {/* Feature pills */}
      <div className="grid grid-cols-3 gap-4 px-4">
        {[
          { icon: DollarSign, label: 'Fair Splitting' },
          { icon: MapPin,     label: 'Live Tracking'  },
          { icon: ThumbsUp,   label: 'Squad Voting'   },
        ].map(({ icon: Icon, label }) => (
          <div key={label} className="group flex flex-col items-center gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-muted/50 group-hover:bg-muted transition-colors ring-1 ring-transparent group-hover:ring-border">
              <Icon className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-[12px] text-muted-foreground font-sans font-medium uppercase tracking-[0.05em]">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );

  // ─── Group dashboard ───────────────────────────────────────────────────────
  const groupTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const tasksDone  = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="w-full flex flex-col gap-5 pb-10">

      {/* ── Top bar ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-4 rounded-xl border border-border bg-card shadow-sm ">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/20">
            <Compass className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-[15px] font-serif font-medium text-foreground leading-none">{groupInfo?.name}</p>
            <p className="text-[12px] font-sans text-muted-foreground mt-1">{members.length} Explorers</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Invite code */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-border bg-muted/30">
            <span className="text-[10px] text-muted-foreground uppercase font-medium tracking-[0.5px]">Invite</span>
            <span className="text-[13px] font-mono font-medium text-foreground">
              {groupInfo?.invite_code}
            </span>
            <button 
              onClick={() => { navigator.clipboard.writeText(groupInfo?.invite_code ?? ''); toast.success('Copied!'); }}
              className="p-1 hover:bg-card rounded-md transition-colors"
            >
              <Copy className="w-3.5 h-3.5 text-muted-foreground hover:text-primary transition-colors" />
            </button>
          </div>

          {/* Location toggle */}
          <button
            onClick={toggleLocation}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-[12px] font-sans font-medium transition-all"
            style={isSharing
              ? { background: 'hsl(var(--success) / 0.1)', color: 'hsl(var(--success))', boxShadow: '0 0 0 1px hsl(var(--success) / 0.3)' }
              : { background: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground))', boxShadow: '0 0 0 1px hsl(var(--border))' }
            }
          >
            {isSharing ? <Wifi className="w-4 h-4 animate-pulse" /> : <WifiOff className="w-4 h-4" />}
            {isSharing ? 'Live Tracking' : 'Go Live'}
          </button>
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Explorers',    value: String(members.length),                 sub: 'Active Group' },
          { label: 'Total Spend',  value: `₹${groupTotal.toLocaleString('en-IN')}`, sub: `${expenses.length} Records` },
          { label: 'Milestones',   value: `${tasksDone}/${tasks.length}`,          sub: 'Completed' },
          { label: 'Polls',        value: String(activities.length),              sub: 'Pending Vote' },
        ].map(({ label, value, sub }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-5 shadow-sm ">
            <p className="text-[10px] uppercase font-sans font-medium tracking-[0.5px] text-muted-foreground mb-2 opacity-70">{label}</p>
            <p className="text-2xl font-serif font-medium text-foreground tracking-tight">{value}</p>
            <p className="text-[11px] font-sans text-muted-foreground mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* ── Body ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">

        {/* Sidebar: Members */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <SectionHeader
            title="SQUAD"
            action={
              <button className="p-1 hover:bg-muted rounded-md transition-colors text-muted-foreground">
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            }
          />
          <div className="flex flex-col gap-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-3 px-3 py-3 rounded-xl border border-border bg-card hover:bg-muted/50 hover:shadow-sm transition-all cursor-default group"
              >
                <div className="relative">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[14px] font-serif font-medium shadow-sm transition-transform group-hover:scale-105 bg-background text-primary border border-border"
                  >
                    {m.name[0].toUpperCase()}
                  </div>
                  {isSharing && m.lat && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-card rounded-full shadow-sm" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-serif font-medium text-foreground truncate">{m.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5 opacity-60">
                    <Clock className="w-2.5 h-2.5 text-muted-foreground" />
                    <p className="text-[10px] font-sans text-muted-foreground">
                      {m.lastActive?.includes('T') ? 'Recently active' : (m.lastActive ?? 'Idle')}
                    </p>
                  </div>
                </div>
                {m.role === 'admin' && <Shield className="w-3.5 h-3.5 text-primary opacity-60" />}
                {m.lat && <MapPin className="w-3.5 h-3.5 text-emerald-500" />}
              </div>
            ))}
          </div>
        </div>

        {/* Right: expenses + voting + tasks + chat */}
        <div className="lg:col-span-3 flex flex-col gap-5">

          {/* ── Expenses + Voting ─────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

            {/* Expenses */}
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm  flex flex-col">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border/60 bg-muted/30">
                <div className="flex items-center gap-2.5 text-[13px] font-sans font-medium text-foreground">
                  <DollarSign className="w-4 h-4 text-primary" /> Shared Expenses
                </div>
                <button
                  onClick={() => setExpModal(true)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm active:scale-95 transition-transform bg-primary"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 flex flex-col gap-4">
                {expenses.length === 0 ? (
                  <p className="text-[13px] font-sans text-muted-foreground text-center py-8">No records yet</p>
                ) : (
                  <>
                    <div className="flex flex-col gap-3">
                      {expenses.map((e) => (
                        <div key={e.id} className="flex items-start justify-between group">
                          <div>
                            <p className="text-[14px] font-serif font-medium text-foreground">{e.description}</p>
                            <p className="text-[11px] font-sans text-muted-foreground mt-0.5">{e.payer} · {e.date}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[14px] font-mono font-medium text-foreground">
                              ₹{e.amount.toLocaleString('en-IN')}
                            </p>
                            <p className="text-[10px] font-sans text-primary font-medium uppercase tracking-wider">Split</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-border">
                      <span className="text-[12px] font-sans text-muted-foreground">Squad Total</span>
                      <span className="text-[16px] font-serif font-medium text-primary">
                        ₹{groupTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Activity voting */}
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm  flex flex-col">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border/60 bg-muted/30">
                <div className="flex items-center gap-2.5 text-[13px] font-sans font-medium text-foreground">
                  <ThumbsUp className="w-4 h-4 text-emerald-500" /> Squad Polls
                </div>
                {activities.length > 0 && (
                  <span
                    className="text-[10px] px-2.5 py-0.5 rounded-full font-medium"
                    style={{ background: 'hsl(var(--success) / 0.1)', color: 'hsl(var(--success))' }}
                  >
                    {activities.length} Active
                  </span>
                )}
              </div>
              <div className="p-5 flex flex-col gap-5">
                {activities.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-[13px] font-sans text-muted-foreground">No active polls</p>
                    <p className="text-[11px] font-sans text-muted-foreground/60 mt-1 italic">Vibe checks populate from itinerary</p>
                  </div>
                ) : activities.map((act) => {
                  const total = (act.votes?.up ?? 0) + (act.votes?.down ?? 0) + 0.01;
                  const upPct = Math.round((act.votes?.up ?? 0) / total * 100);
                  return (
                    <div key={act.id} className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-[13px] font-serif font-medium text-foreground leading-snug flex-1 prose-sm prose-p:leading-snug prose-strong:font-bold prose-strong:text-primary">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {act.title}
                          </ReactMarkdown>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button 
                            onClick={() => handleVote(act.id, 1)} 
                            className="flex items-center gap-1 group p-0.5 hover:bg-muted rounded-md transition-colors"
                          >
                            <ThumbsUp className="w-3.5 h-3.5 text-muted-foreground group-hover:text-emerald-500" />
                            <span className="text-[11px] font-mono text-muted-foreground">{act.votes?.up ?? 0}</span>
                          </button>
                          <button 
                            onClick={() => handleVote(act.id, -1)} 
                            className="flex items-center gap-1 group p-0.5 hover:bg-muted rounded-md transition-colors"
                          >
                            <ThumbsDown className="w-3.5 h-3.5 text-muted-foreground group-hover:text-rose-500" />
                            <span className="text-[11px] font-mono text-muted-foreground">{act.votes?.down ?? 0}</span>
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden flex">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${upPct}%` }} className="h-full bg-emerald-500 rounded-full" />
                        <motion.div initial={{ width: 0 }} animate={{ width: `${100 - upPct}%` }} className="h-full bg-rose-400 rounded-full" />
                      </div>
                      <div className="flex justify-between">
                         <p className="text-[10px] font-sans text-muted-foreground italic">{act.comments} thoughts shared</p>
                         <p className="text-[10px] font-sans font-medium text-emerald-500">{upPct}% Approval</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Tasks ─────────────────────────────────────────── */}
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm ">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/60 bg-muted/30">
              <div className="flex items-center gap-2.5 text-[13px] font-sans font-medium text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary" /> Squad Milestones
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-sans font-medium text-muted-foreground">{tasksDone}/{tasks.length} Resolved</span>
                <button
                  onClick={() => setTaskModal(true)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm active:scale-95 transition-transform bg-primary"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {tasks.length === 0 ? (
                <div className="col-span-full text-center py-10 border border-dashed border-border rounded-2xl">
                  <p className="text-[13px] font-sans text-muted-foreground">No milestones set for this leg</p>
                </div>
              ) : tasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => toggleTask(task.id)}
                  className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                    task.status === 'done'
                      ? 'border-emerald-500/20 bg-emerald-500/5 opacity-70'
                      : 'border-border bg-background hover:bg-muted/50 hover:shadow-md'
                  }`}
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm"
                    style={{ background: PRIORITY_DOT[task.priority] ?? '#888' }}
                  />
                  <span className={`text-[13px] font-sans font-medium flex-1 ${task.status === 'done' ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                    {task.title}
                  </span>
                  {task.status === 'done'
                    ? <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    : <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/30 flex-shrink-0" />
                  }
                </button>
              ))}
            </div>
          </div>

          {/* ── Chat ──────────────────────────────────────────── */}
          <div className="rounded-xl border border-border bg-card overflow-hidden flex flex-col shadow-sm " style={{ height: 420 }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 bg-muted/30">
              <div className="flex items-center gap-2.5 text-[14px] font-serif font-medium text-foreground">
                <MessageSquare className="w-4 h-4 text-primary" /> Squad Radio
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                <span className="text-[11px] font-sans font-medium text-muted-foreground">Open Channel</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5 bg-background/50">
              {chatMessages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 opacity-20">
                  <Compass className="w-12 h-12 text-foreground" />
                  <p className="text-[14px] font-serif italic text-foreground">Whispers in the wind…</p>
                </div>
              ) : chatMessages.map((msg) => (
                <div key={msg.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-serif font-medium text-primary">{msg.user_name}</span>
                    <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-tighter">
                      {format(new Date(msg.created_at), 'HH:mm')}
                    </span>
                  </div>
                  <div className="inline-block self-start">
                    <p className="text-[14px] font-sans text-foreground bg-muted/30 border border-border rounded-2xl rounded-tl-none px-4 py-2.5 shadow-sm leading-relaxed max-w-[90%]">
                      {msg.content}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={scrollRef} />
            </div>

            <div className="px-5 py-4 border-t border-border bg-card">
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-border bg-background focus-within:border-primary/40 transition-all shadow-inner focus-within:shadow-md ring-0 focus-within:ring-4 focus-within:ring-primary/5">
                <input
                  className="flex-1 bg-transparent text-[14px] font-sans text-foreground placeholder:text-muted-foreground/40 outline-none"
                  placeholder="Dispatch a message to the squad…"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                />
                <button 
                  onClick={sendChat} 
                  className="p-1.5 bg-primary rounded-lg text-white hover:opacity-90 active:scale-90 transition-all"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Dialogs ─────────────────────────────────────────────── */}

      {/* Task dialog */}
      <Dialog open={taskModal} onOpenChange={setTaskModal}>
        <DialogContent className="sm:max-w-[420px] bg-background border border-border/50 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[14px] font-medium">New group task</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-3">
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Title</Label>
              <input
                className="w-full h-9 px-3 rounded-lg border border-border/50 bg-muted/20 text-[13px] text-foreground outline-none focus:border-border/80 transition-colors placeholder:text-muted-foreground/40"
                placeholder="e.g. Book airport transfer"
                value={pendingTask.title}
                onChange={(e) => setPendingTask({ ...pendingTask, title: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Priority</Label>
              <Select value={pendingTask.priority} onValueChange={(v) => setPendingTask({ ...pendingTask, priority: v })}>
                <SelectTrigger className="h-9 text-[13px] rounded-lg border-border/50 bg-muted/20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="med">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <button onClick={() => setTaskModal(false)} className="px-4 py-1.5 rounded-lg border border-border/50 text-[12px] text-muted-foreground hover:bg-muted/50 transition-colors">
              Cancel
            </button>
            <AccentBtn onClick={addTask}>Create task</AccentBtn>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Expense dialog */}
      <Dialog open={expModal} onOpenChange={setExpModal}>
        <DialogContent className="sm:max-w-[420px] bg-background border border-border/50 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[14px] font-medium">Log shared expense</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-3">
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Description</Label>
              <input
                className="w-full h-9 px-3 rounded-lg border border-border/50 bg-muted/20 text-[13px] text-foreground outline-none focus:border-border/80 transition-colors placeholder:text-muted-foreground/40"
                placeholder="e.g. Group dinner"
                value={pendingExp.description}
                onChange={(e) => setPendingExp({ ...pendingExp, description: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Amount (₹)</Label>
              <div className="flex items-center gap-1.5 px-3 h-9 rounded-lg border border-border/50 bg-muted/20 focus-within:border-border/80 transition-colors">
                <span className="text-[12px] text-muted-foreground">₹</span>
                <input
                  type="number"
                  className="flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/40"
                  placeholder="0"
                  value={pendingExp.amount}
                  onChange={(e) => setPendingExp({ ...pendingExp, amount: e.target.value })}
                />
              </div>
            </div>
            {members.length > 0 && (
              <p className="text-[11px] text-muted-foreground">
                Split equally among {members.length} members
                {pendingExp.amount && !isNaN(parseFloat(pendingExp.amount)) && (
                  <> · <span className="font-medium">₹{(parseFloat(pendingExp.amount) / members.length).toFixed(2)}</span> each</>
                )}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <button onClick={() => setExpModal(false)} className="px-4 py-1.5 rounded-lg border border-border/50 text-[12px] text-muted-foreground hover:bg-muted/50 transition-colors">
              Cancel
            </button>
            <button
              onClick={addExpense}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[12px] font-medium text-white transition-opacity hover:opacity-85"
              style={{ background: '#3b82f6' }}
            >
              Split expense
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GroupManager;