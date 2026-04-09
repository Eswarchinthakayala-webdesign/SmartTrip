import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Cloud, Sun, CloudRain, AlertTriangle, Wind, Thermometer } from "lucide-react";
import { motion } from "framer-motion";

export const WeatherAlerts = ({ destination }: { destination: string }) => {
    // Mocked data for "Master Level" visualization
    const weather = {
        temp: 24,
        condition: 'Partly Cloudy',
        humidity: 65,
        wind: '12 km/h',
        alert: 'Breezy evening expected. Carry a light jacket.'
    };

    return (
        <Card className="bg-white/10 backdrop-blur-md border-white/20 shadow-2xl overflow-hidden h-full">
            <CardHeader className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white">
                <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Cloud className="w-6 h-6" />
                        Weather Advisory
                    </div>
                    <span className="text-sm font-normal bg-white/20 px-2 py-1 rounded">{destination}</span>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-6">
                        <motion.div 
                            animate={{ y: [0, -10, 0] }}
                            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                        >
                            <Sun className="w-16 h-16 text-yellow-400 drop-shadow-lg" />
                        </motion.div>
                        <div>
                            <h2 className="text-5xl font-bold text-slate-800">{weather.temp}°C</h2>
                            <p className="text-lg text-slate-500 font-medium">{weather.condition}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-md xl border border-slate-100">
                        <Thermometer className="w-5 h-5 text-red-500" />
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Humidity</p>
                            <p className="font-bold text-slate-800">{weather.humidity}%</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-md xl border border-slate-100">
                        <Wind className="w-5 h-5 text-blue-500" />
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Wind</p>
                            <p className="font-bold text-slate-800">{weather.wind}</p>
                        </div>
                    </div>
                </div>

                {weather.alert && (
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex items-start gap-3 p-4 bg-amber-50 rounded-md xl border border-amber-200"
                    >
                        <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
                        <p className="text-sm text-amber-800 font-medium leading-relaxed">
                            {weather.alert}
                        </p>
                    </motion.div>
                )}
            </CardContent>
        </Card>
    );
};
