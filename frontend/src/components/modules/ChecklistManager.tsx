import React, { useState, useEffect, useRef } from 'react';
import {
  Plus, Sparkles, Trash2, Share2, Terminal,
  Shield, UploadCloud, History, Zap, Package,
  FileText, Shirt, Laptop, AlertCircle, CheckCircle,
  TrendingUp, Loader2, Compass
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ChecklistItem {
  id: string | number;
  text: string;
  completed: boolean;
  isAi?: boolean;
}

interface Category {
  name: string;
  items: ChecklistItem[];
}

interface LogEntry {
  time: string;
  msg: string;
  type: 'info' | 'success' | 'warn' | 'ai' | 'error';
}

// ─── Constants ────────────────────────────────────────────────────────────────
const ACCENT      = '#D97757';
const ACCENT_DARK = '#C4623E';
const ACCENT_SOFT = 'rgba(217,119,87,0.12)';
const ACCENT_BORDER = 'rgba(217,119,87,0.22)';

const AI_SUGGESTIONS: Record<string, string[]> = {
  Documents:    ['Flight tickets', 'Emergency contacts card', 'Vaccination records', 'Hotel confirmations', 'Travel itinerary'],
  Clothing:     ['T-shirts (3)', 'Jeans', 'Comfortable shoes', 'Light jacket', 'Underwear & socks', 'Formal outfit'],
  Electronics:  ['Phone charger', 'Power bank', 'Earbuds', 'Universal adapter', 'Laptop & charger'],
  Toiletries:   ['Toothbrush & paste', 'Deodorant', 'Sunscreen SPF 50', 'Face wash', 'Moisturizer', 'Razor'],
  Medications:  ['Prescription meds', 'Paracetamol', 'Antihistamines', 'Antacids', 'First-aid kit'],
  Miscellaneous:['Reusable bag', 'Travel pillow', 'Snacks', 'Umbrella', 'Cash in local currency'],
};

const LOG_STYLES: Record<LogEntry['type'], string> = {
  info:    'text-muted-foreground opacity-60',
  success: 'text-emerald-500 font-medium',
  warn:    'text-amber-500',
  ai:      'text-primary font-medium',
  error:   'text-red-500',
};

function ts() {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ─── Category icons ───────────────────────────────────────────────────────────
function CatIcon({ name }: { name: string }) {
  const cls = 'w-3.5 h-3.5';
  if (name === 'Documents')    return <FileText className={cls} />;
  if (name === 'Clothing')     return <Shirt className={cls} />;
  if (name === 'Electronics')  return <Laptop className={cls} />;
  if (name === 'Toiletries')   return <Shield className={cls} />;
  if (name === 'Medications')  return <AlertCircle className={cls} />;
  return <Package className={cls} />;
}

// ─── Thinking dots ────────────────────────────────────────────────────────────
function ThinkingDots({ color = 'currentColor' }: { color?: string }) {
  return (
    <span className="inline-flex gap-[3px] items-center">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="w-1 h-1 rounded-full animate-bounce"
          style={{ background: color, animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export const ChecklistManager = ({
  tripId,
  token,
}: {
  tripId: string | number | null;
  token: string;
}) => {
  const [categories, setCategories] = useState<Category[]>([
    { name: 'Documents',    items: [
      { id: 1, text: 'Passport & visas',   completed: false },
      { id: 2, text: 'Travel insurance',   completed: false },
    ]},
    { name: 'Clothing',     items: [] },
    { name: 'Electronics',  items: [] },
    { name: 'Toiletries',   items: [] },
    { name: 'Medications',  items: [] },
    { name: 'Miscellaneous', items: [] },
  ]);
  const [active, setActive]           = useState('Documents');
  const [newItem, setNewItem]         = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [logs, setLogs]               = useState<LogEntry[]>([
    { time: ts(), msg: 'Checklist initialized', type: 'success' },
    { time: ts(), msg: 'Ready for AI suggestions', type: 'info' },
  ]);
  const idRef    = useRef(100);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (msg: string, type: LogEntry['type'] = 'info') => {
    setLogs((p) => [...p.slice(-49), { time: ts(), msg, type }]);
  };

  // ── Cloud fetch ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!tripId || !token) return;
    const load = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/trips/${tripId}/packing-list`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.categories?.length) {
            const formatted: Category[] = data.categories.map((cat: any) => ({
              ...cat,
              items: cat.items.map((item: any, idx: number) =>
                typeof item === 'string'
                  ? { id: ++idRef.current, text: item, completed: false }
                  : item
              ),
            }));
            setCategories(formatted);
            setActive(formatted[0].name);
            addLog('Restored checklist from cloud', 'success');
          }
        }
      } catch {
        addLog('Cloud sync failed — offline mode active', 'warn');
      }
    };
    load();
  }, [tripId, token]);

  // ── AI suggest ───────────────────────────────────────────────────────────
  const generateSmartList = async () => {
    setIsGenerating(true);
    addLog(`Requesting AI suggestions for "${active}"…`, 'ai');

    const cat     = categories.find((c) => c.name === active);
    const existing = cat?.items.map((i) => i.text) ?? [];
    const fallback = AI_SUGGESTIONS[active] ?? [];

    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/suggest-checklist-items`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            category: active,
            existing: existing
        }),
      });
      const items: string[] = await res.json();

      let added = 0;
      setCategories((prev) =>
        prev.map((c) => {
          if (c.name !== active) return c;
          const set = new Set(c.items.map((i) => i.text.toLowerCase()));
          const newItems = items
            .filter((t) => !set.has(t.toLowerCase()))
            .map((text) => { added++; return { id: ++idRef.current, text, completed: false, isAi: true }; });
          return { ...c, items: [...c.items, ...newItems] };
        })
      );
      addLog(`Added ${added} AI suggestions to "${active}"`, 'success');
    } catch {
      const toAdd = fallback.filter(
        (s) => !cat?.items.find((i) => i.text.toLowerCase() === s.toLowerCase())
      );
      setCategories((prev) =>
        prev.map((c) =>
          c.name !== active ? c : {
            ...c,
            items: [...c.items, ...toAdd.slice(0, 4).map((text) => ({
              id: ++idRef.current, text, completed: false, isAi: true,
            }))],
          }
        )
      );
      addLog(`Added ${Math.min(4, toAdd.length)} fallback suggestions`, 'warn');
    } finally {
      setIsGenerating(false);
    }
  };

  // ── CRUD ─────────────────────────────────────────────────────────────────
  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    setCategories((prev) =>
      prev.map((c) =>
        c.name === active
          ? { ...c, items: [...c.items, { id: ++idRef.current, text, completed: false }] }
          : c
      )
    );
    addLog(`Added "${text}" to ${active}`, 'success');
    setNewItem('');
  };

  const toggleItem = (id: string | number) => {
    setCategories((prev) =>
      prev.map((c) => {
        const item = c.items.find((i) => i.id === id);
        if (item) addLog(item.completed ? `Unpacked: "${item.text}"` : `Packed: "${item.text}"`, item.completed ? 'warn' : 'success');
        return { ...c, items: c.items.map((i) => i.id === id ? { ...i, completed: !i.completed } : i) };
      })
    );
  };

  const removeItem = (id: string | number) => {
    setCategories((prev) =>
      prev.map((c) => {
        const item = c.items.find((i) => i.id === id);
        if (item) addLog(`Removed "${item.text}" from ${c.name}`, 'warn');
        return { ...c, items: c.items.filter((i) => i.id !== id) };
      })
    );
  };

  const addCategory = () => {
    const name = prompt('Category name:');
    if (!name?.trim()) return;
    if (categories.find((c) => c.name === name.trim())) {
      addLog(`Category "${name.trim()}" already exists`, 'warn');
      return;
    }
    setCategories((prev) => [...prev, { name: name.trim(), items: [] }]);
    setActive(name.trim());
    addLog(`Created category "${name.trim()}"`, 'success');
  };

  // ── Stats ────────────────────────────────────────────────────────────────
  const stats = (() => {
    let total = 0, done = 0;
    categories.forEach((c) => { total += c.items.length; done += c.items.filter((i) => i.completed).length; });
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  })();

  const activeCat   = categories.find((c) => c.name === active);
  const sortedItems = activeCat
    ? [...activeCat.items].sort((a, b) => Number(a.completed) - Number(b.completed))
    : [];

  // ─────────────────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="grid grid-cols-1 w-full min-h-[700px] border border-border bg-card rounded-xl overflow-hidden text-foreground shadow-sm">

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/20">
        <div className="flex items-center gap-4">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/20"
          >
            <Shirt className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-[18px] font-serif font-medium text-foreground leading-none">
              The Packing List
            </h2>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[11px] text-muted-foreground uppercase tracking-widest font-sans font-medium opacity-60">Inventory Synchronization</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border bg-background text-[12px] font-sans font-medium text-muted-foreground hover:bg-muted transition-colors">
            <Share2 className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={generateSmartList}
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-[12px] font-sans font-semibold text-primary-foreground bg-primary transition-all disabled:opacity-40 hover:opacity-90 active:scale-[0.98] shadow-sm"
          >
            {isGenerating
              ? <><ThinkingDots color="currentColor" /> Thinking…</>
              : <><Sparkles className="w-3.5 h-3.5" /> AI Suggest</>
            }
          </button>
        </div>
      </div>

      {/* ── Progress bar ────────────────────────────────────────────────── */}
      <div className="px-6 py-5 border-b border-border bg-muted/5 relative">
        <div className="flex items-end justify-between mb-2">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-serif font-medium text-foreground">
              {stats.done}
            </span>
            <span className="text-[12px] font-sans text-muted-foreground opacity-70">of {stats.total} essentials stowed</span>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase font-sans font-medium tracking-widest mb-1 text-primary">Readiness</p>
            <p className="text-xl font-serif font-medium text-foreground">{stats.pct}%</p>
          </div>
        </div>
        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${stats.pct}%` }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* ── Body: sidebar + content ──────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">

        {/* Sidebar */}
        <div className="w-60 min-w-[240px] border-r border-border bg-muted/10 p-4 flex flex-col gap-1 overflow-y-auto">
          <p className="text-[10px] uppercase font-sans font-medium tracking-[2px] text-muted-foreground px-2 mb-3 opacity-60">Categories</p>

          {categories.map((cat) => {
            const isActive = cat.name === active;
            return (
              <button
                key={cat.name}
                onClick={() => { setActive(cat.name); addLog(`Switched to "${cat.name}"`, 'info'); }}
                className={`flex items-center justify-between w-full px-4 py-3 rounded-xl text-[13px] transition-all border ${
                  isActive 
                    ? 'bg-card border-border shadow-sm text-primary font-medium' 
                    : 'bg-transparent border-transparent text-muted-foreground hover:bg-muted'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={isActive ? 'text-primary' : 'opacity-60'}><CatIcon name={cat.name} /></span>
                  <span className={isActive ? 'font-serif' : 'font-sans'}>{cat.name}</span>
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {cat.items.length}
                </span>
              </button>
            );
          })}

          <button
            onClick={addCategory}
            className="flex items-center gap-2 w-full px-4 py-3 rounded-xl border border-dashed border-border text-[11px] font-sans font-medium text-muted-foreground hover:bg-muted transition-colors mt-2"
          >
            <Plus className="w-3.5 h-3.5" /> New Silhouette
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col min-w-0 bg-background">

          {/* Add item row */}
          <div className="px-6 py-4 border-b border-border bg-muted/5">
            <div
              className="flex items-center gap-3 px-5 py-2.5 rounded-xl border border-border bg-background transition-all focus-within:border-primary/40 focus-within:shadow-md ring-0 focus-within:ring-4 focus-within:ring-primary/5"
            >
              <input
                className="flex-1 bg-transparent text-[14px] font-sans text-foreground placeholder:text-muted-foreground/40 outline-none"
                placeholder={`Add item to ${active}…`}
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addItem()}
              />
              <button
                onClick={addItem}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-primary-foreground bg-primary flex-shrink-0 transition-opacity hover:opacity-90 active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Items list */}
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-2">
            <AnimatePresence mode="popLayout">
              {sortedItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-4 py-24 opacity-20">
                  <Compass className="w-12 h-12 text-foreground" />
                  <div className="text-center">
                    <p className="text-[15px] font-serif italic text-foreground">Waiting for equipment…</p>
                  </div>
                </div>
              ) : (
                sortedItems.map((item) => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    key={item.id}
                    className={`group flex items-center gap-4 px-5 py-4 rounded-xl border transition-all ${
                      item.completed
                        ? 'opacity-30 border-border bg-transparent'
                        : 'border-border bg-background hover:bg-muted/30 hover:shadow-sm'
                    }`}
                  >
                    {/* Checkbox */}
                    <button
                      onClick={() => toggleItem(item.id)}
                      className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border-2 transition-all ${
                        item.completed 
                          ? 'bg-primary border-primary' 
                          : 'bg-transparent border-muted-foreground/40 hover:border-primary/60'
                      }`}
                    >
                      {item.completed && <CheckCircle className="w-3.5 h-3.5 text-primary-foreground" />}
                    </button>

                    <span className={`flex-1 text-[14px] font-sans ${item.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {item.text}
                    </span>

                    <div className="flex items-center gap-3">
                      {item.isAi && !item.completed && (
                        <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium bg-primary/10 text-primary border border-primary/20">
                          <Zap className="w-3 h-3" /> AI Suggest
                        </span>
                      )}
                      <button
                        onClick={() => removeItem(item.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
                      >
                        <Trash2 className="w-4 h-4 text-red-500/70" />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ── Activity stream ────────────────────────────────────────────────── */}
      <div className="border-t border-border bg-muted/20" style={{ maxHeight: 130 }}>
        <div className="flex items-center justify-between px-6 py-2.5 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Terminal className="w-4 h-4" />
            <span className="uppercase font-sans font-medium tracking-[1.5px] text-[10px]">Operation Logs</span>
          </div>
          <button
            onClick={() => setLogs([])}
            className="text-[10px] font-medium text-muted-foreground opacity-40 hover:opacity-100 transition-opacity uppercase tracking-wider"
          >
            Purge History
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-3 flex flex-col gap-1.5 bg-background/30" style={{ maxHeight: 90 }}>
          {isGenerating && (
            <div className="flex items-center gap-3 py-0.5 text-primary">
              <ThinkingDots color="currentColor" />
              <span className="text-[11px] font-mono opacity-80 animate-pulse">
                Synchronizing AI assets for "{active}"…
              </span>
            </div>
          )}
          {logs.map((log, i) => (
            <div key={i} className="flex items-baseline gap-3 text-[11px] font-mono leading-tight">
              <span className="text-muted-foreground opacity-30 flex-shrink-0">[{log.time}]</span>
              <span className={LOG_STYLES[log.type]}>
                {log.msg}
              </span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-2.5 border-t border-border/40 bg-muted/10">
        <div className="flex items-center gap-2">
          <div className="relative w-2 h-2">
            <div className="absolute inset-0 rounded-full animate-ping opacity-60" style={{ background: ACCENT }} />
            <div className="w-2 h-2 rounded-full" style={{ background: ACCENT }} />
          </div>
          <span className="text-[11px] text-muted-foreground">Synchronized</span>
        </div>
        <div className="flex items-center gap-4 opacity-40">
          <Shield className="w-3.5 h-3.5 text-muted-foreground" />
          <UploadCloud className="w-3.5 h-3.5 text-muted-foreground" />
          <History className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-[11px] text-muted-foreground">
            {stats.done}/{stats.total} packed
          </span>
        </div>
      </div>
    </div>
  );
};

export default ChecklistManager;