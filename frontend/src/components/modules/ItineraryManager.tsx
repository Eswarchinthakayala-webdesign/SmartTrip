import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Compass, Sparkles, Terminal, MapPin, Copy, Check, RotateCcw, FileDown } from "lucide-react";
import { Logo } from "../Logo";
import MDEditor from "@uiw/react-md-editor";
import { useTheme } from "@/lib/ThemeProvider";
import { toast } from "sonner";

interface ItineraryManagerProps {
  itinerary: string;
  isPlanning?: boolean;
}

/* ─── tiny hook: copy to clipboard ──────────────────────────────── */
function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return { copied, copy };
}

/* ─── streamed-char hook for the "AI typing" feel ───────────────── */
function useStreamedText(source: string, active: boolean) {
  const [displayed, setDisplayed] = useState("");
  const idxRef = useRef(0);

  useEffect(() => {
    if (!active || !source) return;
    idxRef.current = 0;
    setDisplayed("");
    const interval = setInterval(() => {
      idxRef.current += 6;
      if (idxRef.current >= source.length) {
        setDisplayed(source);
        clearInterval(interval);
      } else {
        setDisplayed(source.slice(0, idxRef.current));
      }
    }, 16);
    return () => clearInterval(interval);
  }, [source, active]);

  return active ? displayed : source;
}

/* ─── Log line component ─────────────────────────────────────────── */
const LogLine: React.FC<{ log: string; index: number }> = ({ log, index }) => {
  const color =
    log.includes("Agent")     ? "#79c0ff" :
    log.includes("Thinking")  ? "#d2a8ff" :
    log.includes("Tool:")     ? "#7ee787" :
    log.includes("Found:")    ? "#56d364" :
    log.includes("Error")     ? "#ff7b72" :
                                "#c9d1d9";

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex gap-2 mb-1.5 font-mono text-[12.5px] leading-relaxed"
    >
      <span style={{ color: "#484f58" }} className="select-none shrink-0">❯</span>
      <span style={{ color }}>{log}</span>
    </motion.div>
  );
};

/* ─── Blinking cursor ────────────────────────────────────────────── */
const Cursor = () => (
  <motion.span
    animate={{ opacity: [1, 0] }}
    transition={{ repeat: Infinity, duration: 0.6, ease: "steps(1)" }}
    className="inline-block w-[7px] h-[14px] bg-[#58a6ff] align-middle ml-0.5 rounded-[1px]"
  />
);

/* ─── Planning overlay ───────────────────────────────────────────── */
const PlanningView: React.FC<{ logs: string[] }> = ({ logs }) => (
  <div className="h-full flex flex-col items-center justify-center p-6 md:p-10 gap-8">
    {/* Pulsing logo area */}
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-14 h-14 flex items-center justify-center">
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ border: "1.5px solid hsl(var(--primary))", opacity: 0.25 }}
          animate={{ scale: [1, 1.6], opacity: [0.25, 0] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeOut" }}
        />
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ border: "1.5px solid hsl(var(--primary))", opacity: 0.15 }}
          animate={{ scale: [1, 2], opacity: [0.15, 0] }}
          transition={{ repeat: Infinity, duration: 1.8, delay: 0.4, ease: "easeOut" }}
        />
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{ background: "hsl(var(--primary) / 0.1)", border: "1px solid hsl(var(--primary) / 0.25)" }}
        >
          <Sparkles className="w-6 h-6" style={{ color: "hsl(var(--primary))" }} />
        </div>
      </div>

      <div className="text-center">
        <h3 className="text-base font-semibold text-foreground mb-0.5">
          Planning your journey
        </h3>
        <p className="text-xs text-muted-foreground">
          AI agents are orchestrating your perfect itinerary
        </p>
      </div>
    </div>

    <div className="w-full mt-6 space-y-2">
      <div className="flex items-center justify-between mb-4 border-b border-border/50 pb-2">
        <h4 className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">Execution Flow</h4>
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-1 h-1 rounded-full bg-primary"
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.3 }}
            />
          ))}
        </div>
      </div>
      <div className="space-y-2 max-h-[160px] overflow-hidden flex flex-col-reverse">
        {logs.length === 0 ? (
          <div className="text-[10px] font-mono text-muted-foreground italic animate-pulse">Initializing crew...</div>
        ) : (
          logs.slice(-4).reverse().map((log, i) => (
            <motion.div 
              key={`${i}-${log.slice(0, 10)}`}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="px-3 py-2 rounded-lg bg-muted/30 border border-border/50"
            >
              <div className="text-[10px] font-mono leading-relaxed text-foreground/80 break-words">
                {log}
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>


  </div>
);

/* ─── Empty state ────────────────────────────────────────────────── */
const EmptyState = () => (
  <div className="h-full flex flex-col items-center justify-center gap-5 p-12 text-center">
    <div
      className="w-16 h-16 rounded-2xl flex items-center justify-center"
      style={{ background: "hsl(var(--primary) / 0.08)", border: "1px solid hsl(var(--primary) / 0.15)" }}
    >
      <Logo size={36} showText={false} className="opacity-60" />
    </div>
    <div>
      <h3 className="text-base font-semibold text-foreground mb-1.5">No itinerary yet</h3>
      <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
        Submit your travel preferences in the Command Center and your AI-generated plan will appear here.
      </p>
    </div>
    <div className="flex items-center gap-2 text-xs text-muted-foreground/60 mt-2">
      <MapPin className="w-3 h-3" />
      <span>Powered by SmartTrip AI agents</span>
    </div>
  </div>
);

/* ─── Markdown styles injected globally (scoped via class) ───────── */


/* ─── Itinerary content view ─────────────────────────────────────── */
const ItineraryView: React.FC<{ itinerary: string; theme: string }> = ({ itinerary, theme }) => {
  const { copied, copy } = useCopy(itinerary);
  const displayed = useStreamedText(itinerary, true);
  const contentRef = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  const downloadPDF = () => {
    if (!contentRef.current) return;
    const element = contentRef.current;
    
    // @ts-ignore
    const opt = {
      margin: 10,
      filename: 'SmartTrip_Itinerary.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    
    toast.message("Exporting PDF...", {
      description: "Preparing your beautiful travel plan for download."
    });
    
    // @ts-ignore
    html2pdf().set(opt).from(element).save().then(() => {
        toast.success("PDF Downloaded", {
            description: "Your itinerary is ready for offline travel."
        });
    });
  };

  useEffect(() => {
    const t = setTimeout(() => setDone(true), (itinerary.length / 6) * 16 + 400);
    return () => clearTimeout(t);
  }, [itinerary]);

  return (
    <div className="h-auto pb-12 w-full" data-color-mode={theme === "dark" ? "dark" : "light"}>
      {/* Toolbar */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-6 py-2.5 shadow-sm bg-background border-b border-border"
      >
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ background: done ? "#3fb950" : "hsl(var(--primary))" }}
          />
          <span className="text-xs text-muted-foreground font-medium">
            {done ? "Plan complete" : "Generating…"}
          </span>
        </div>
        <div className="flex items-center gap-2">
            <button
            onClick={downloadPDF}
            disabled={!done}
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-all px-3 py-1.5 rounded-lg border border-primary/20 disabled:opacity-30"
            >
                <FileDown className="w-4 h-4" />
                <span>Download PDF</span>
            </button>
            <button
            onClick={copy}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2.5 py-1.5 rounded-md hover:bg-muted"
            >
            {copied
                ? <><Check className="w-3 h-3 text-green-500" /><span className="text-green-500">Copied</span></>
                : <><Copy className="w-3 h-3" /><span>Copy</span></>}
            </button>
        </div>
      </div>


      {/* Message bubble — Claude-style */}
      <div ref={contentRef} className="px-4 py-6 md:px-8 md:py-8 w-full max-w-[95%] xl:max-w-5xl mx-auto bg-background">
        {/* Assistant header */}
        <div className="flex items-center gap-2.5 mb-4">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
            style={{ background: "hsl(var(--primary) / 0.15)", border: "1px solid hsl(var(--primary) / 0.3)" }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: "hsl(var(--primary))" }} />
          </div>
          <span className="text-sm font-semibold text-foreground">SmartTrip AI</span>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-medium"
            style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))", border: "1px solid hsl(var(--primary) / 0.2)" }}
          >
            travel agent
          </span>
        </div>

        {/* Markdown response */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-2xl px-6 py-6 md:px-8 md:py-7"
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
          }}
        >
          <div className="smarttrip-md">
            <MDEditor.Markdown
              source={displayed}
              style={{ backgroundColor: "transparent", color: "inherit", fontFamily: "inherit" }}
              components={{
                table: ({ children, ...props }) => (
                  <div className="w-full overflow-x-auto mb-6 rounded-lg border border-[var(--md-border)] shadow-sm bg-card">
                    <table className="w-full text-left border-collapse m-0 min-w-[600px]" {...props}>
                      {children}
                    </table>
                  </div>
                )
              }}
            />
            {!done && <Cursor />}
          </div>
        </motion.div>

        {/* Footer meta */}
        {done && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex items-center gap-1 mt-3 px-1"
          >
            <span className="text-[11px] text-muted-foreground/50">Generated by SmartTrip AI · {new Date().toLocaleDateString()}</span>
          </motion.div>
        )}
      </div>
    </div>
  );
};

/* ─── Main export ────────────────────────────────────────────────── */
export const ItineraryManager: React.FC<ItineraryManagerProps> = ({ itinerary, isPlanning }) => {
  const { theme } = useTheme();
  const hasData = itinerary && itinerary.trim().length > 0;
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    if (!isPlanning) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch("http://localhost:5000/api/plan-logs");
        if (res.ok) {
          const data = await res.json();
          if (data.logs?.length > 0) setLogs(data.logs.slice(-9));
        }
      } catch (err) {
        console.error("Failed to fetch logs", err);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [isPlanning]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-3.5 shrink-0"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "hsl(var(--primary) / 0.1)", border: "1px solid hsl(var(--primary) / 0.2)" }}
          >
            <Compass className="w-4 h-4" style={{ color: "hsl(var(--primary))" }} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground leading-tight">AI Itinerary</h2>
            <p className="text-[11px] text-muted-foreground leading-tight">Personalized journey plan</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isPlanning && (
            <div className="flex items-center gap-1.5">
              <motion.div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "hsl(var(--primary))" }}
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
              />
              <span className="text-[11px] text-muted-foreground font-medium">Planning</span>
            </div>
          )}
          {hasData && !isPlanning && (
            <span
              className="text-[10px] px-2.5 py-1 rounded-full font-semibold tracking-wide uppercase"
              style={{
                background: "rgba(63,185,80,0.1)",
                color: "#3fb950",
                border: "1px solid rgba(63,185,80,0.2)",
              }}
            >
              Ready
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="w-full relative min-h-[500px]">
        <AnimatePresence mode="wait">
          {isPlanning ? (
            <motion.div
              key="planning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <PlanningView logs={logs} />
            </motion.div>
          ) : !hasData ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <EmptyState />
            </motion.div>
          ) : (
            <motion.div
              key="itinerary"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <ItineraryView itinerary={itinerary} theme={theme} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ItineraryManager;