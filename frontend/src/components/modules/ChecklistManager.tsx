import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Briefcase, Plus, CheckCircle2, Sparkles, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export const ChecklistManager = ({ tripId, token }: { tripId: string | number | null, token: string }) => {
    const [items, setItems] = useState([
        { id: 1, text: 'Passport & Visas', completed: false, isAi: false },
        { id: 2, text: 'Travel Insurance', completed: false, isAi: false },
        { id: 3, text: 'Health Kit', completed: false, isAi: false },
        { id: 4, text: 'Universal Adapter', completed: false, isAi: false },
    ]);
    const [newItem, setNewItem] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);

    const generateSmartList = async () => {
        if (!tripId || tripId === 1 || !token) {
            alert("Please generate a trip plan first!");
            return;
        }
        
        setIsGenerating(true);
        try {
            const res = await fetch(`http://localhost:5000/api/trips/${tripId}/generate-checklist`, {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const aiItems = data.items.map((text: string, idx: number) => ({
                    id: `ai-${Date.now()}-${idx}`,
                    text,
                    completed: false,
                    isAi: true
                }));
                // Combine and remove duplicates
                setItems(prev => {
                    const existingTexts = new Set(prev.map(i => i.text.toLowerCase()));
                    const filteredAi = aiItems.filter((i: any) => !existingTexts.has(i.text.toLowerCase()));
                    return [...prev, ...filteredAi];
                });
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsGenerating(false);
        }
    };

    const addItem = () => {
        if (!newItem) return;
        setItems([...items, { id: Date.now(), text: newItem, completed: false, isAi: false }]);
        setNewItem('');
    };

    const toggleItem = (id: any) => {
        setItems(items.map(item => item.id === id ? { ...item, completed: !item.completed } : item));
    };

    const progress = items.length > 0 ? (items.filter(i => i.completed).length / items.length) * 100 : 0;

    return (
        <Card className="bg-card border border-border/50 shadow-sm overflow-hidden h-full transition-colors duration-300">
            <CardHeader className="bg-primary/5 border-b border-border/50 py-5 flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg font-bold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                    <Briefcase className="w-5 h-5 text-primary" />
                    Packing Checklist
                </CardTitle>
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={generateSmartList}
                    disabled={isGenerating}
                    className="gap-2 border-primary/20 hover:bg-primary/10 text-primary font-bold text-[10px] uppercase tracking-wider h-8"
                >
                    {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    Smart Suggest
                </Button>
            </CardHeader>
            <CardContent className="p-6">
                <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Preparation Progress</span>
                        <span className="text-xs font-bold text-primary">{Math.round(progress)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            className="h-full bg-primary"
                        />
                    </div>
                </div>

                <div className="flex gap-2 mb-6 p-2 rounded-xl border border-border/50 bg-muted/20">
                    <input 
                        type="text" 
                        placeholder="Add item..." 
                        className="flex-1 h-9 px-3 rounded-lg border border-border/50 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 outline-none"
                        value={newItem}
                        onChange={(e) => setNewItem(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && addItem()}
                    />
                    <Button onClick={addItem} className="h-9 w-9 p-0 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>

                <div className="space-y-2 custom-scrollbar max-h-[400px] overflow-y-auto pr-2">
                    <AnimatePresence>
                        {items.sort((a,b) => Number(a.completed) - Number(b.completed)).map((item) => (
                            <motion.div 
                                layout
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                key={item.id}
                                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all duration-200 ${
                                    item.completed ? 'bg-muted/10 border-border/30 opacity-60' : 'bg-card border-border/50 shadow-sm'
                                }`}
                            >
                                <Checkbox 
                                    checked={item.completed} 
                                    onCheckedChange={() => toggleItem(item.id)}
                                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-sm font-medium ${item.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                            {item.text}
                                        </span>
                                        {item.isAi && !item.completed && (
                                            <span className="text-[8px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-black uppercase">AI</span>
                                        )}
                                    </div>
                                </div>
                                {item.completed && <CheckCircle2 className="w-3.5 h-3.5 text-primary" />}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {items.length === 0 && (
                        <div className="text-center py-10 opacity-30">
                           <Briefcase className="w-12 h-12 mx-auto mb-2" />
                           <p className="text-xs">Your list is empty</p>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
};
