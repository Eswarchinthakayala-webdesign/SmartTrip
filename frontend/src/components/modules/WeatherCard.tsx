import React from 'react';
import { motion } from 'framer-motion';
import { Cloud, Sun, CloudRain, Wind, Thermometer, MapPin } from "lucide-react";

interface WeatherCardProps {
  location: string;
  temp: number;
  condition: string;
  humidity: number;
  wind: string;
}

export const WeatherCard: React.FC<WeatherCardProps> = ({ location, temp, condition, humidity, wind }) => {
  const getIcon = (cond: string) => {
    const c = cond.toLowerCase();
    if (c.includes('rain')) return <CloudRain className="w-8 h-8 text-blue-400" />;
    if (c.includes('cloud')) return <Cloud className="w-8 h-8 text-slate-400" />;
    return <Sun className="w-8 h-8 text-amber-400" />;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="my-4 p-4 rounded-2xl bg-card border border-border/50 shadow-lg max-w-sm"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-widest">
          <MapPin size={12} />
          {location}
        </div>
        <div className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
          LIVE WEATHER
        </div>
      </div>

      <div className="flex items-center gap-5 mb-4">
        <div className="p-3 bg-muted/50 rounded-2xl">
          {getIcon(condition)}
        </div>
        <div>
          <div className="flex items-start">
            <span className="text-3xl font-black">{temp}</span>
            <span className="text-sm font-bold text-primary mt-1">°C</span>
          </div>
          <p className="text-xs font-medium text-muted-foreground">{condition}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-border/30">
        <div className="flex items-center gap-2">
          <Thermometer size={14} className="text-orange-500" />
          <span className="text-[11px] font-medium text-muted-foreground">{humidity}% Humid</span>
        </div>
        <div className="flex items-center gap-2">
          <Wind size={14} className="text-blue-400" />
          <span className="text-[11px] font-medium text-muted-foreground">{wind} Wind</span>
        </div>
      </div>
    </motion.div>
  );
};
