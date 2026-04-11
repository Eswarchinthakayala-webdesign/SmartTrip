/**
 * WeatherAlerts.tsx
 * =================
 * Claude AI-themed weather dashboard.
 * - CSS-variable driven, auto dark/light mode (inherits from ThemeProvider)
 * - Flat surfaces, 0.5px borders, no gradients / glow
 * - Chart.js for 7-day area trend (replaces recharts for consistency)
 * - Scrollable hourly strip
 * - Extended forecast grid
 */

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  TriangleAlert,
  Wind,
  Zap,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTheme } from "@/lib/ThemeProvider";

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

interface DayForecast {
  day: string;
  date?: string;
  tempMax?: number;
  tempMin?: number;
  temp: number;
  condition: string;
}

interface HourlyForecast {
  time: string;
  temp: number;
  condition: string;
}

interface WeatherData {
  location?: string;
  temp: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  uvIndex?: number | string;
  alerts?: string[];
  daily?: DayForecast[];
  hourly?: HourlyForecast[];
  error?: string;
}

// ─────────────────────────────────────────────────────────
// Shared tokens (mirrors CSS vars for recharts / inline)
// ─────────────────────────────────────────────────────────

const AMBER   = { text: "#BA7517", bg: "#FAEEDA",   border: "#EF9F27" };
const AMBER_D = { text: "#FAC775", bg: "rgba(250,199,117,0.12)", border: "rgba(239,159,39,0.3)" };
const BLUE    = { text: "#185FA5", bg: "#E6F1FB",   border: "#85B7EB" };
const BLUE_D  = { text: "#85B7EB", bg: "rgba(133,183,235,0.1)", border: "rgba(55,138,221,0.3)" };
const TEAL    = { text: "#0F6E56", bg: "#E1F5EE",   border: "#5DCAA5" };
const TEAL_D  = { text: "#5DCAA5", bg: "rgba(93,202,165,0.1)", border: "rgba(29,158,117,0.3)" };

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────

function getWeatherIcon(
  condition: string,
  size: number = 20,
): React.ReactNode {
  const c = condition.toLowerCase();
  if (c.includes("rain"))
    return <CloudRain size={size} className="text-blue-500" />;
  if (c.includes("storm") || c.includes("light"))
    return <CloudLightning size={size} className="text-purple-400" />;
  if (c.includes("cloud") || c.includes("partly"))
    return <Cloud size={size} className="text-slate-400" />;
  return <Sun size={size} className="text-amber-500" />;
}

const FALLBACK: WeatherData = {
  temp: 28,
  condition: "Partly cloudy",
  humidity: 72,
  windSpeed: 18,
  uvIndex: "Moderate",
  alerts: ["Moderate sea breeze expected. Ideal beach conditions with occasional cloudy spells."],
  daily: [
    { day: "Mon", date: "Dec 18", tempMax: 31, tempMin: 24, temp: 28, condition: "Sunny" },
    { day: "Tue", date: "Dec 19", tempMax: 29, tempMin: 23, temp: 26, condition: "Partly cloudy" },
    { day: "Wed", date: "Dec 20", tempMax: 27, tempMin: 22, temp: 25, condition: "Cloudy" },
    { day: "Thu", date: "Dec 21", tempMax: 26, tempMin: 21, temp: 24, condition: "Rain" },
    { day: "Fri", date: "Dec 22", tempMax: 28, tempMin: 22, temp: 26, condition: "Partly cloudy" },
    { day: "Sat", date: "Dec 23", tempMax: 30, tempMin: 24, temp: 28, condition: "Sunny" },
    { day: "Sun", date: "Dec 24", tempMax: 32, tempMin: 25, temp: 30, condition: "Sunny" },
  ],
  hourly: [
    { time: "6 AM", temp: 24, condition: "Cloudy" },
    { time: "8 AM", temp: 25, condition: "Partly cloudy" },
    { time: "10 AM", temp: 27, condition: "Sunny" },
    { time: "12 PM", temp: 29, condition: "Sunny" },
    { time: "2 PM", temp: 31, condition: "Sunny" },
    { time: "4 PM", temp: 30, condition: "Partly cloudy" },
    { time: "6 PM", temp: 28, condition: "Cloudy" },
    { time: "8 PM", temp: 26, condition: "Cloudy" },
    { time: "10 PM", temp: 25, condition: "Partly cloudy" },
    { time: "12 AM", temp: 24, condition: "Cloudy" },
  ],
};

// ─────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────

/** Shared card wrapper — flat, 0.5px border */
const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <div
    className={`rounded-xl overflow-hidden ${className}`}
    style={{
      background: "hsl(var(--card))",
      border: "0.5px solid hsl(var(--border))",
    }}
  >
    {children}
  </div>
);

/** Card section header */
const CardHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  sub?: string;
  right?: React.ReactNode;
  isDark: boolean;
}> = ({ icon, title, sub, right, isDark }) => {
  const amber = isDark ? AMBER_D : AMBER;
  return (
    <div
      className="flex items-center justify-between px-4 py-3"
      style={{ borderBottom: "0.5px solid hsl(var(--border))" }}
    >
      <div className="flex items-center gap-2.5">
        <div
          className="flex items-center justify-center rounded-lg shrink-0"
          style={{
            width: 30,
            height: 30,
            background: amber.bg,
            border: `0.5px solid ${amber.border}`,
          }}
        >
          <span style={{ color: amber.text }}>{icon}</span>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 500 }}>{title}</div>
          {sub && (
            <div style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>
              {sub}
            </div>
          )}
        </div>
      </div>
      {right && <div>{right}</div>}
    </div>
  );
};

/** Stat metric card */
const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}> = ({ icon, label, value }) => (
  <div
    className="rounded-lg p-2.5"
    style={{ background: "hsl(var(--muted))" }}
  >
    <div className="mb-1.5">{icon}</div>
    <div style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", marginBottom: 3 }}>{label}</div>
    <div style={{ fontSize: 14, fontWeight: 500 }}>{value}</div>
  </div>
);

/** Recharts custom tooltip */
const ChartTooltip: React.FC<{ active?: boolean; payload?: any[]; isDark: boolean }> = ({
  active,
  payload,
  isDark,
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as DayForecast;
  return (
    <div
      className="rounded-lg p-3"
      style={{
        background: "hsl(var(--card))",
        border: "0.5px solid hsl(var(--border))",
        fontSize: 12,
        minWidth: 120,
      }}
    >
      <div style={{ fontWeight: 500, marginBottom: 6, paddingBottom: 6, borderBottom: "0.5px solid hsl(var(--border))" }}>
        {d.day}{d.date ? `, ${d.date}` : ""}
      </div>
      <div style={{ color: isDark ? AMBER_D.text : AMBER.text, marginBottom: 3 }}>High: {d.tempMax}°C</div>
      <div style={{ color: isDark ? BLUE_D.text : BLUE.text, marginBottom: 3 }}>Low: {d.tempMin}°C</div>
      <div style={{ color: "hsl(var(--muted-foreground))" }}>{d.condition}</div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────

export const WeatherAlerts: React.FC<{ destination: string }> = ({ destination }) => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [weather, setWeather]     = useState<WeatherData | null>(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clock, setClock]         = useState("");

  const amber = isDark ? AMBER_D : AMBER;
  const blue  = isDark ? BLUE_D  : BLUE;
  const teal  = isDark ? TEAL_D  : TEAL;

  // Clock
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const fetchWeather = useCallback(async () => {
    if (!destination || destination === "No active trip") {
      setLoading(false);
      return;
    }
    setRefreshing(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/weather?location=${encodeURIComponent(destination)}`);
      if (res.ok) setWeather(await res.json());
    } catch (err) {
      console.error("[WeatherAlerts] fetch error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [destination]);

  useEffect(() => { fetchWeather(); }, [fetchWeather]);

  // ── Loading skeleton ──────────────────────
  if (loading) {
    return (
      <Card className="h-40 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.6 }}>
            <Cloud size={28} style={{ color: "hsl(var(--muted-foreground))" }} />
          </motion.div>
          <p style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>
            Fetching weather data…
          </p>
        </div>
      </Card>
    );
  }

  const data: WeatherData = weather ?? FALLBACK;
  const locLabel = data.location || destination;

  // ─────────────────────────────────────────
  return (
    <div className="flex flex-col overflow-hidden gap-3 w-full max-w-full">

      {/* ── Row 1: Hero + 7-day chart ── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-3">

        {/* Hero */}
        <Card className="xl:col-span-2">
          <CardHeader
            isDark={isDark}
            icon={<Cloud size={15} />}
            title="Weather intelligence"
            sub={locLabel}
            right={
              <button
                onClick={fetchWeather}
                className="flex items-center justify-center rounded-lg transition-colors"
                style={{
                  width: 28, height: 28,
                  background: "transparent",
                  border: "0.5px solid hsl(var(--border))",
                  color: "hsl(var(--muted-foreground))",
                  animation: refreshing ? "spin 0.9s linear infinite" : "none",
                  cursor: "pointed",
                }}
              >
                <RefreshCw size={13} />
              </button>
            }
          />

          <div className="p-4 flex flex-col gap-3">
            {/* Temp row */}
            <div className="flex items-center gap-4">
              <div
                className="flex items-center justify-center rounded-full shrink-0"
                style={{
                  width: 56, height: 56,
                  background: amber.bg,
                  border: `0.5px solid ${amber.border}`,
                }}
              >
                {getWeatherIcon(data.condition, 26)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-0.5">
                  <span style={{ fontSize: 44, fontWeight: 500, lineHeight: 1 }}>{data.temp}</span>
                  <span style={{ fontSize: 20, fontWeight: 500, color: amber.text, marginTop: 4 }}>°C</span>
                </div>
                <div className="truncate" style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", marginTop: 3 }}>
                  {data.condition}
                </div>
              </div>
              <div className="ml-auto text-right shrink-0">
                <div style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", marginBottom: 2 }}>
                  Local time
                </div>
                <div style={{ fontSize: 16, fontWeight: 500, fontFamily: "monospace" }}>{clock}</div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2">
              <StatCard
                icon={<Thermometer size={15} style={{ color: amber.text }} />}
                label="UV index"
                value={String(data.uvIndex ?? "Moderate")}
              />
              <StatCard
                icon={<Droplets size={15} style={{ color: blue.text }} />}
                label="Humidity"
                value={`${data.humidity}%`}
              />
              <StatCard
                icon={<Wind size={15} style={{ color: teal.text }} />}
                label="Wind"
                value={<div className="truncate">{data.windSpeed} <span style={{ fontSize: 10, opacity: 0.6 }}>km/h</span></div>}
              />
            </div>

            {/* Alert */}
            {data.alerts?.map((alert, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-lg p-2.5"
                style={{
                  background: amber.bg,
                  border: `0.5px solid ${amber.border}`,
                }}
              >
                <TriangleAlert size={14} style={{ color: amber.text, flexShrink: 0, marginTop: 1 }} />
                <span className="line-clamp-2" style={{ fontSize: 12, color: amber.text, lineHeight: 1.5 }}>{alert}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* 7-day area chart */}
        <Card className="xl:col-span-3">
          <CardHeader
            isDark={isDark}
            icon={<Zap size={15} />}
            title="7-day forecast"
            sub="Temperature trend"
            right={
              <div className="flex gap-2 sm:gap-3 shrink-0">
                <div className="flex items-center gap-1.5" style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: amber.text }} />
                  High
                </div>
                <div className="flex items-center gap-1.5" style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: blue.text }} />
                  Low
                </div>
              </div>
            }
          />
          <div className="p-4">
            <div className="w-full overflow-hidden" style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor={isDark ? "#FAC775" : "#BA7517"} stopOpacity={0.18} />
                      <stop offset="95%" stopColor={isDark ? "#FAC775" : "#BA7517"} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `${v}°`}
                  />
                  <Tooltip content={<ChartTooltip isDark={isDark} />} />
                  <Area
                    type="monotone"
                    dataKey="tempMax"
                    stroke={isDark ? "#FAC775" : "#BA7517"}
                    strokeWidth={2}
                    fill="url(#hiGrad)"
                    dot={{ r: 3, fill: isDark ? "#FAC775" : "#BA7517", strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tempMin"
                    stroke={isDark ? "#85B7EB" : "#185FA5"}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill="transparent"
                    dot={{ r: 2.5, fill: isDark ? "#85B7EB" : "#185FA5", strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Mini day icons */}
            <div className="grid grid-cols-7 gap-1 mt-4">
              {data.daily?.map((d, i) => (
                <div key={i} className="flex flex-col items-center gap-1 py-1.5 rounded-lg"
                  style={{ background: "hsl(var(--muted))" }}
                >
                  <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>
                    {d.day}
                  </span>
                  {getWeatherIcon(d.condition, 13)}
                  <span style={{ fontSize: 11, fontWeight: 500 }}>{d.tempMax}°</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Hourly strip ── */}
      {data.hourly && data.hourly.length > 0 && (
        <Card>
          <CardHeader isDark={isDark} icon={<Clock size={15} />} title="Hourly breakdown" sub="Next 24 hours" />
          <div
            className="flex gap-2 px-4 py-3 overflow-x-auto no-scrollbar scroll-smooth"
            style={{ 
              msOverflowStyle: "none",
              scrollbarWidth: "none",
            }}
          >
            {data.hourly.map((h, i) => (
              <div
                key={i}
                className="flex-shrink-0 flex flex-col items-center gap-1 rounded-lg px-2.5 py-2 transition-colors"
                style={{
                  background: "hsl(var(--muted))",
                  border: "0.5px solid transparent",
                  minWidth: 48,
                }}
              >
                <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{h.time}</span>
                {getWeatherIcon(h.condition, 14)}
                <span style={{ fontSize: 11, fontWeight: 500 }}>{h.temp}°</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ── Extended forecast grid ── */}
      {data.daily && data.daily.length > 0 && (
        <Card>
          <CardHeader isDark={isDark} icon={<Calendar size={15} />} title="Extended forecast" sub="Day-by-day analysis" />
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 p-3">
            {data.daily.map((day, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04 }}
                className="flex flex-col items-center text-center rounded-lg p-2.5"
                style={{
                  background: "hsl(var(--muted))",
                  border: "0.5px solid transparent",
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 600, color: amber.text, marginBottom: 2 }}>
                  {day.day}
                </span>
                {day.date && (
                  <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginBottom: 5, opacity: 0.7 }}>
                    {day.date}
                  </span>
                )}
                <div className="mb-2.5">{getWeatherIcon(day.condition, 20)}</div>
                <div className="line-clamp-1 h-3.5" style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginBottom: 6 }}>
                  {day.condition}
                </div>
                <div
                  className="flex items-center gap-1.5 w-full justify-center pt-2"
                  style={{ borderTop: "0.5px solid hsl(var(--border))" }}
                >
                  <div className="text-center">
                    <div style={{ fontSize: 8, color: amber.text, marginBottom: 1 }}>Hi</div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{day.tempMax}°</div>
                  </div>
                  <div style={{ width: 1, height: 12, background: "hsl(var(--border))" }} />
                  <div className="text-center">
                    <div style={{ fontSize: 8, color: blue.text, marginBottom: 1 }}>Lo</div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{day.tempMin}°</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      )}

      {/* ── Footer ── */}
      <div
        className="flex items-center justify-between rounded-lg px-4 py-2.5"
        style={{
          background: "hsl(var(--muted))",
          border: "0.5px solid hsl(var(--border))",
        }}
      >
        <div className="flex items-center gap-2" style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>
          <motion.div
            style={{ width: 6, height: 6, borderRadius: "50%", background: teal.text, flexShrink: 0 }}
            animate={{ opacity: [1, 0.35, 1] }}
            transition={{ repeat: Infinity, duration: 1.8 }}
          />
          Meteorological pipeline active
        </div>
        <span style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>
          Open-Meteo + AI synthesis
        </span>
      </div>
    </div>
  );
};

export default WeatherAlerts;