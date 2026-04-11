import React, { useState, useEffect, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { motion, AnimatePresence } from "framer-motion";
import { 
    Loader2, 
    Zap, 
    Sparkles, 
    Plus, 
    History, 
    Package, 
    Trash2, 
    Terminal, 
    Shield,
    DollarSign,
    TrendingUp,
    ChevronRight,
    Search, 
    Download as DownloadIcon,
    Compass
} from "lucide-react";

// --- Components ---
const ThinkingDots = ({ color = "currentColor" }) => (
  <span className="inline-flex gap-1 ml-1.5">
    {[0, 1, 2].map((i) => (
      <motion.span
        key={i}
        animate={{ opacity: [0.3, 1, 0.3] }}
        transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        className="w-1 h-1 rounded-full"
        style={{ backgroundColor: color }}
      />
    ))}
  </span>
);
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Expense {
  id: string;
  amount: number;
  converted_amount?: number;
  currency?: string;
  category: string;
  description?: string;
  expense_date: string;
}

interface Analytics {
  totalSpend?: number;
  byDay?: { date: string; amount: number }[];
  byCategory?: { name: string; value: number }[];
}

interface LogEntry {
  time: string;
  msg: string;
  type: 'info' | 'success' | 'warn' | 'ai' | 'error';
}

// ─── Constants ────────────────────────────────────────────────────────────────
const ACCENT = 'hsl(var(--primary))';
const PIE_COLORS = ['hsl(var(--primary))', 'hsl(var(--primary) / 0.7)', '#10B981', '#3B82F6', '#8B5CF6', '#F59E0B'];

const CATEGORIES = [
  'Food', 'Transport', 'Accommodation',
  'Entertainment', 'Shopping', 'Flights', 'Miscellaneous',
];

const LOG_STYLES: Record<LogEntry['type'], string> = {
  info:    'text-muted-foreground opacity-60',
  success: 'text-emerald-500 font-medium',
  warn:    'text-amber-500',
  ai:      'text-primary font-medium',
  error:   'text-red-500',
};

function ts() {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-1 shadow-sm">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-sans font-medium opacity-60">
        {label}
      </span>
      <span className="text-2xl font-serif font-medium text-foreground tracking-tight">
        {value}
      </span>
      {sub && <span className="text-[11px] text-muted-foreground font-sans opacity-60">{sub}</span>}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export const ExpenseManager = ({
  tripId,
  token,
}: {
  tripId: string | number;
  token: string;
}) => {
  const [expenses, setExpenses]     = useState<Expense[]>([]);
  const [analytics, setAnalytics]   = useState<Analytics | null>(null);
  const [amount, setAmount]         = useState('');
  const [category, setCategory]     = useState('Food');
  const [description, setDescription] = useState('');
  const [aiInput, setAiInput]       = useState('');
  const [search, setSearch]         = useState('');
  const [isLoading, setIsLoading]   = useState(false);
  const [isLoggingAI, setIsLoggingAI] = useState(false);
  const [isSaving, setIsSaving]     = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Budget Dialog State
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false);
  const [tempBudget, setTempBudget] = useState('');

  const [logs, setLogs]             = useState<LogEntry[]>([
    { time: ts(), msg: 'Financial Intelligence Engine Online', type: 'success' },
    { time: ts(), msg: 'Ready for Agentic Log orchestration', type: 'info' },
  ]);

  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (msg: string, type: LogEntry['type'] = 'info') => {
    setLogs((p) => [...p.slice(-49), { time: ts(), msg, type }]);
  };

  // ── Data fetching ────────────────────────────────────────────────────────
  const fetchAll = async () => {
    if (!tripId || tripId === '1') return;
    setIsLoading(true);
    addLog('Polling financial ledger...', 'info');
    try {
      const [expRes, anaRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/expenses`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/analytics`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (expRes.ok) {
        const data = await expRes.json();
        setExpenses(Array.isArray(data) ? data : []);
        addLog(`Synchronized ${Array.isArray(data) ? data.length : 0} transaction nodes`, 'success');
      }
      if (anaRes.ok) {
        const data = await anaRes.json();
        setAnalytics(data);
        addLog('Analytics model recalculated', 'success');
      }
    } catch {
      addLog('Node Sync Fault — Check gateway connectivity', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [tripId]);

  // ── Add manual expense ───────────────────────────────────────────────────
  const addExpense = async () => {
    if (!amount || !tripId) return;
    setIsSaving(true);
    addLog(`Deploying ₹${amount} record under ${category}...`, 'info');
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amount: parseFloat(amount), category, description,
          date: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        addLog(`Record secured: ₹${amount} · ${category}`, 'success');
        setAmount(''); setDescription('');
        fetchAll();
      } else {
        addLog('Commit failure on transaction node', 'error');
      }
    } catch {
      addLog('Packet loss during manual log sequence', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // ── AI natural-language logging ──────────────────────────────────────────
  const handleAiLogging = async () => {
    if (!aiInput || !tripId) return;
    setIsLoggingAI(true);
    addLog(`AI Synthesis: Parsing natural text input...`, 'ai');
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/log-expense-nl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: aiInput }),
      });
      if (res.ok) {
        addLog('Mistral core successfully mapped transaction', 'success');
        setAiInput('');
        fetchAll();
      } else {
        addLog('AI mapping failure — ambiguity detected', 'warn');
      }
    } catch {
      addLog('Agentic connection fault', 'error');
    } finally {
      setIsLoggingAI(false);
    }
  };

  const handleExport = async () => {
      if (!tripId) return;
      setIsExporting(true);
      addLog('Generating secure PDF financial report...', 'info');
      try {
          const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/export-expenses`, {
              headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
              const blob = await res.blob();
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `SmartTrip_Report_${tripId}.pdf`;
              document.body.appendChild(a);
              a.click();
              window.URL.revokeObjectURL(url);
              addLog('PDF Report successfully exported to local storage', 'success');
          } else {
              addLog('Export module fault', 'error');
          }
      } catch (err) {
          addLog('Report delivery failure', 'error');
      } finally {
          setIsExporting(false);
      }
  };

  const handleUpdateBudget = async () => {
      if (!tempBudget || isNaN(Number(tempBudget))) return;
      
      addLog(`Updating mission budget to ₹${tempBudget}...`, 'info');
      try {
          const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/budget`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ budget: Number(tempBudget) })
          });
          if (res.ok) {
              addLog('Budget target updated successfully', 'success');
              fetchAll();
              setIsBudgetDialogOpen(false);
              setTempBudget('');
          }
      } catch (err) {
          addLog('Budget node update failed', 'error');
      }
  };

  // ── Delete ───────────────────────────────────────────────────────────────
  const deleteExpense = async (id: string) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/expenses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        addLog(`Transaction #${id.slice(0, 6)} purged`, 'warn');
        fetchAll();
      }
    } catch {
      addLog('Purge sequence failed', 'error');
    }
  };

  // ── Derived values ───────────────────────────────────────────────────────
  const total = analytics?.totalSpend ?? 0;
  const filtered = expenses.filter((e) =>
    !search ||
    e.category.toLowerCase().includes(search.toLowerCase()) ||
    (e.description ?? '').toLowerCase().includes(search.toLowerCase())
  );

  // ── Custom tooltip ───────────────────────────────────────────────────────
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-lg border border-border/50 bg-background px-3 py-2 shadow-lg text-[11px] font-mono border-l-4 border-l-[#D97757]">
        <span className="text-muted-foreground">{payload[0].name ?? payload[0].dataKey}: </span>
        <span className="text-foreground font-black">₹{Number(payload[0].value).toLocaleString('en-IN')}</span>
      </div>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col w-full border border-border rounded-xl overflow-hidden bg-background text-foreground shadow-sm"
    >

      {/* ── Budget Dialog ── */}
      <Dialog open={isBudgetDialogOpen} onOpenChange={setIsBudgetDialogOpen}>
          <DialogContent className="sm:max-w-[425px] rounded-xl border border-border bg-card">
              <DialogHeader>
                  <DialogTitle className="text-xl font-serif font-medium text-primary">Mission Budget Update</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                      <p className="text-[11px] font-sans font-medium uppercase tracking-[1.5px] text-muted-foreground opacity-60">Target Threshold (INR)</p>
                      <Input
                          type="number"
                          placeholder="e.g. 50,000"
                          value={tempBudget}
                          onChange={(e) => setTempBudget(e.target.value)}
                          className="rounded-xl border-border bg-muted/20 font-sans"
                      />
                  </div>
              </div>
              <DialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => setIsBudgetDialogOpen(false)} className="rounded-xl border border-border font-sans font-medium text-[12px]">Cancel</Button>
                  <Button 
                    onClick={handleUpdateBudget}
                    className="rounded-xl bg-primary hover:opacity-90 text-primary-foreground font-sans font-semibold text-[12px]"
                  >
                        Secure Budget Node
                  </Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-border bg-muted/10">
        <div className="flex items-center gap-4">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/20"
          >
            <DollarSign className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-[20px] font-serif font-medium text-foreground leading-none">Financial Ledger</p>
            <div className="flex items-center gap-2 mt-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[10px] text-muted-foreground font-sans font-medium uppercase tracking-[2px] opacity-60">Real-time Overhead Overwatch</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-background text-[12px] font-sans font-medium text-muted-foreground hover:bg-muted transition-all shadow-sm"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-primary" /> : <DownloadIcon className="w-4 h-4" />}
            Export
          </button>
          <button
            onClick={() => setIsBudgetDialogOpen(true)}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-[12px] font-sans font-semibold text-primary-foreground bg-primary transition-all hover:opacity-90 active:scale-95 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Budget Node
          </button>
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5 p-6 border-b border-border bg-muted/5">
        <StatCard
          label="Cumulative Expenditure"
          value={`₹${total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          sub={`${expenses.length} transaction entries`}
        />
        <StatCard
          label="Rolling 7-Day Window"
          value={`₹${expenses
            .filter((e) => {
              const d = new Date(e.expense_date);
              const now = new Date();
              return now.getTime() - d.getTime() < 7 * 86400000;
            })
            .reduce((s, e) => s + parseFloat(String(e.converted_amount ?? e.amount)), 0)
            .toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          sub="Synchronized analytics"
        />
        <StatCard
          label="Primary Overhead"
          value={
            analytics?.byCategory?.length
              ? analytics.byCategory.sort((a, b) => b.value - a.value)[0]?.name ?? '—'
              : '—'
          }
          sub="Highest sector spend"
        />
        <StatCard
          label="Liquidity Status"
          value={isLoading ? 'Computing…' : 'Optimized'}
          sub="Efficiency Index Active"
        />
      </div>

      {/* ── Charts + AI input ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 border-b border-border">

        {/* Bar chart */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-[10px] font-sans font-medium uppercase tracking-[2px] text-primary mb-6">Velocity Trend</p>
          {analytics?.byDay?.length ? (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byDay} barSize={10}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="date" hide />
                  <YAxis hide />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--primary) / 0.05)' }} />
                  <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-[11px] font-sans font-medium uppercase tracking-widest opacity-20">
              No Data Signal Found
            </div>
          )}
        </div>

        {/* Pie chart */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-[10px] font-sans font-medium uppercase tracking-[2px] text-primary mb-6">Sector Allocation</p>
          {analytics?.byCategory?.length ? (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.byCategory} cx="50%" cy="50%"
                    innerRadius={45} outerRadius={65} paddingAngle={6} dataKey="value"
                  >
                    {analytics.byCategory.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    iconType="circle" iconSize={8}
                    formatter={(v) => (
                      <span className="text-[10px] font-sans font-medium uppercase tracking-widest text-muted-foreground opacity-70">{v}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-[11px] font-sans font-medium uppercase tracking-widest opacity-20">
              Inventory Null
            </div>
          )}
        </div>

        {/* AI logging */}
        <div
          className="rounded-xl border border-primary/20 bg-primary/5 p-6 flex flex-col gap-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/20"
            >
              <Zap className="w-5 h-5 text-primary" />
            </div>
            <p className="text-[15px] font-serif font-medium text-foreground">AI Intelligence Unit</p>
          </div>
          <p className="text-[12px] text-muted-foreground leading-relaxed font-sans font-medium opacity-70">
            Speak naturally — <span className="italic text-primary">"Dinner for two at the Bistro"</span> — and we'll handle the logistics.
          </p>
          <textarea
            className="flex-1 min-h-[85px] resize-none rounded-xl border border-border bg-background px-4 py-3 text-[13px] font-sans text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-primary/40 transition-all shadow-inner"
            placeholder="I spent ₹850 on a taxi to the square…"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
          />
          <button
            onClick={handleAiLogging}
            disabled={isLoggingAI || !aiInput.trim()}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-[12px] font-sans font-semibold text-primary-foreground bg-primary transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40 shadow-sm"
          >
            {isLoggingAI ? (
              <><ThinkingDots color="currentColor" /> Synthesizing Data...</>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Log Entry
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── Manual entry + ledger ────────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row gap-0 flex-1 min-h-0">

        {/* Manual form */}
        <div className="xl:w-80 border-b xl:border-b-0 xl:border-r border-border p-6 bg-muted/5 flex flex-col gap-6">
          <p className="text-[10px] font-sans font-medium uppercase tracking-[2px] text-primary">Precision Logging</p>

          {/* Amount */}
          <div>
            <label className="text-[10px] font-sans font-medium uppercase tracking-widest text-muted-foreground block mb-2 opacity-60">Expenditure (₹)</label>
            <div className="flex items-center gap-2 px-4 h-11 rounded-xl border border-border bg-background focus-within:border-primary/40 focus-within:ring-4 focus-within:ring-primary/5 transition-all">
              <span className="text-[14px] font-medium text-primary">₹</span>
              <input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="flex-1 bg-transparent text-[14px] font-sans text-foreground outline-none placeholder:text-muted-foreground/30"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="text-[10px] font-sans font-medium uppercase tracking-widest text-muted-foreground block mb-2 opacity-60">Operation Sector</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full h-11 px-4 rounded-xl border border-border bg-background text-[13px] font-sans font-medium text-foreground outline-none focus:ring-0 focus:ring-offset-0 focus:border-primary/40 transition-all shadow-sm">
                <SelectValue placeholder="Select Sector" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border border-border bg-card">
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="font-sans font-medium text-[13px] focus:bg-primary/10 focus:text-foreground">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Note */}
          <div>
            <label className="text-[10px] font-sans font-medium uppercase tracking-widest text-muted-foreground block mb-2 opacity-60">Log Notation</label>
            <input
              type="text"
              placeholder="Uber to the gallery…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-border bg-background text-[13px] font-sans text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/5 transition-all shadow-sm placeholder:text-muted-foreground/30"
            />
          </div>

          <button
            onClick={addExpense}
            disabled={isSaving || !amount}
            className="flex items-center justify-center gap-2 w-full h-11 rounded-xl text-[12px] font-sans font-semibold text-primary-foreground bg-primary mt-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40 shadow-sm"
          >
            {isSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Recording…</> : <>
              <Plus className="w-4 h-4" /> Save Record
            </>}
          </button>
        </div>

        {/* Ledger */}
        <div className="flex-1 flex flex-col min-w-0 bg-background">
          <div className="flex items-center justify-between px-8 py-5 border-b border-border bg-muted/5">
            <p className="text-[10px] font-serif font-medium uppercase tracking-[2px] text-primary">Transaction Journal</p>
            <div className="flex items-center gap-3 px-4 h-9 rounded-xl border border-border bg-background focus-within:border-primary/40 focus-within:shadow-sm transition-all">
              <Search className="w-4 h-4 text-muted-foreground/40" />
              <input
                className="bg-transparent text-[12px] font-sans font-medium text-foreground outline-none placeholder:text-muted-foreground/30 w-48"
                placeholder="Search Protocol…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-3 custom-scrollbar" style={{ maxHeight: 310 }}>
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground opacity-50">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
                <p className="text-[11px] font-sans font-medium uppercase tracking-widest">Polling Ledger…</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-5 text-center grayscale opacity-20">
                <div className="w-20 h-20 rounded-full border border-dashed border-border flex items-center justify-center">
                  <Compass className="w-10 h-10 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xl font-serif font-medium text-foreground">Journal Empty</p>
                  <p className="text-[11px] font-sans mt-2 uppercase tracking-widest opacity-60">Awaiting your first logistical entry</p>
                </div>
              </div>
            ) : (
              filtered.map((exp, i) => (
                <div
                  key={exp.id ?? i}
                  className="group flex items-center justify-between px-6 py-4 rounded-xl border border-border bg-card hover:bg-muted/10 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-5">
                    {/* Category pill */}
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-[15px] font-serif font-medium bg-primary/5 text-primary border border-primary/10 shadow-inner"
                    >
                      {exp.category[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-[14px] font-sans font-medium text-foreground leading-none">
                        {exp.description || exp.category}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-sans font-medium uppercase tracking-widest bg-primary/5 text-primary border border-primary/20"
                        >
                          {exp.category}
                        </span>
                        <span className="text-[11px] text-muted-foreground opacity-40 font-sans font-medium uppercase tracking-widest flex items-center gap-2">
                          <History className="w-3.5 h-3.5" /> {new Date(exp.expense_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <p className="text-[18px] font-serif font-medium text-foreground leading-none">
                        ₹{parseFloat(String(exp.converted_amount ?? exp.amount))
                          .toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                      {exp.currency && exp.currency !== 'INR' && (
                        <p className="text-[10px] text-muted-foreground/40 font-sans font-medium uppercase tracking-widest mt-1.5 opacity-60">
                          {exp.amount} {exp.currency}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => deleteExpense(exp.id)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-500/70 transition-all active:scale-95"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── Activity stream ────────────────────────────────────────────────── */}
      <div className="border-t border-border bg-card px-8 py-4 flex flex-col font-mono">
        <div className="flex items-center justify-between mb-3 opacity-60">
          <div className="flex items-center gap-2 text-primary">
            <Terminal className="w-4 h-4" />
             <span className="text-[10px] font-sans font-medium uppercase tracking-[2px]">Log Sequential Stream</span>
          </div>
          <button
            onClick={() => setLogs([])}
            className="text-[10px] font-sans font-medium uppercase tracking-widest hover:text-primary transition-all"
          >
            Purge History
          </button>
        </div>
        <div className="overflow-y-auto custom-scrollbar-dark flex flex-col gap-1.5 opacity-50" style={{ maxHeight: 80 }}>
          {(isLoggingAI || isSaving || isLoading || isExporting) && (
            <div className="flex items-center gap-3 py-1 text-primary italic">
              <ThinkingDots color="currentColor" />
              <span className="text-[11px] font-sans font-medium uppercase tracking-widest">
                {isLoggingAI ? `Synthesizing Intelligence…` : isSaving ? 'Committing Record…' : isExporting ? 'Generating Document…' : 'Polling Ledger…'}
              </span>
            </div>
          )}
          {logs.map((log, i) => (
            <div key={i} className="flex items-baseline gap-4 py-0.5 leading-none">
              <span className="text-muted-foreground opacity-30 text-[10px] shrink-0 select-none">[{log.time}]</span>
              <span className={`text-[11px] font-sans ${LOG_STYLES[log.type]}`}>
                 {log.msg}
              </span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-8 py-3.5 border-t border-border bg-muted/10 opacity-60">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
          <span className="text-[10px] font-sans font-medium uppercase tracking-[2px] text-muted-foreground">Encryption Matrix Active</span>
        </div>
        <div className="flex items-center gap-6">
            <Shield className="w-3.5 h-3.5 text-muted-foreground/40" />
            <span className="text-[10px] font-sans font-medium text-muted-foreground/40 uppercase tracking-widest leading-none">
              AES-256 Integrated
            </span>
        </div>
      </div>
    </div>
  );
};

export default ExpenseManager;