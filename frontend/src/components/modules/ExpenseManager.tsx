import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DollarSign, Plus, Trash2, PieChart, TrendingUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export const ExpenseManager = ({ tripId, token }: { tripId: string | number, token: string }) => {
    const [expenses, setExpenses] = useState<any[]>([]);
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('Food');
    const [description, setDescription] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const fetchExpenses = async () => {
        if (!tripId || tripId === '1') return; // Skip for dummy ID
        setIsLoading(true);
        try {
            const res = await fetch(`http://localhost:5000/api/trips/${tripId}/expenses`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) {
                console.error(`Failed to fetch expenses: ${res.status} ${res.statusText}`);
                setExpenses([]);
                return;
            }
            const data = await res.json();
            setExpenses(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error(err);
            setExpenses([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { 
        if (tripId && tripId !== '1') fetchExpenses(); 
    }, [tripId]);

    const addExpense = async () => {
        if (!amount || !tripId) return;
        try {
            const res = await fetch(`http://localhost:5000/api/trips/${tripId}/expenses`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` 
                },
                body: JSON.stringify({ 
                    amount: parseFloat(amount), 
                    category, 
                    description, 
                    date: new Date().toISOString().split('T')[0] 
                })
            });
            if (res.ok) {
                setAmount('');
                setDescription('');
                fetchExpenses();
            }
        } catch (err) {
            console.error(err);
        }
    };

    const total = Array.isArray(expenses) ? expenses.reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0) : 0;

    return (
        <Card className="bg-card border-border/50 shadow-sm overflow-hidden transition-colors duration-300">
            <CardHeader className="bg-muted/30 border-b border-border/50">
                <CardTitle className="flex items-center gap-2 text-lg font-bold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                    <DollarSign className="w-5 h-5 text-primary" />
                    Expense Tracker
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
                {/* Input Form */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl border border-border/50 bg-muted/20">
                    <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Amount</label>
                        <Input type="number" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className="bg-background border-border/50 rounded-lg h-10" />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Category</label>
                        <select 
                            className="w-full h-10 px-3 py-2 rounded-lg border border-border/50 bg-background text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                            value={category} 
                            onChange={(e) => setCategory(e.target.value)}
                        >
                            <option>Food</option>
                            <option>Transport</option>
                            <option>Stay</option>
                            <option>Sightseeing</option>
                            <option>Shopping</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block">Description</label>
                        <Input placeholder="Lunch at..." value={description} onChange={(e) => setDescription(e.target.value)} className="bg-background border-border/50 rounded-lg h-10" />
                    </div>
                    <div className="flex items-end">
                        <Button onClick={addExpense} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg h-10 gap-2 shadow-lg shadow-primary/20">
                            <Plus className="w-4 h-4" /> Add
                        </Button>
                    </div>
                </div>

                {/* Total Stats */}
                <div className="flex items-center justify-between p-5 bg-primary/5 rounded-2xl border border-primary/10">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-primary/10 rounded-xl shadow-sm text-primary">
                            <TrendingUp className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-primary/70 uppercase tracking-widest">Total Spending</p>
                            <h2 className="text-3xl font-bold text-foreground">₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h2>
                        </div>
                    </div>
                    <div className="hidden sm:block">
                        <PieChart className="w-10 h-10 text-primary/20" />
                    </div>
                </div>

                {/* Expense List */}
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                    <AnimatePresence initial={false}>
                        {expenses.map((exp, i) => (
                            <motion.div 
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                key={exp.id || i} 
                                className="flex items-center justify-between p-4 bg-card border border-border/50 rounded-xl hover:border-primary/30 hover:shadow-sm transition-all group"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-primary font-bold text-xs shadow-inner">
                                        {exp.category?.[0] || 'E'}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-foreground text-sm">{exp.description || exp.category}</p>
                                        <p className="text-[11px] text-muted-foreground font-medium">{new Date(exp.expense_date || exp.date).toLocaleDateString()}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-5">
                                    <span className="font-bold text-foreground">₹{parseFloat(exp.amount).toFixed(2)}</span>
                                    <button className="opacity-0 group-hover:opacity-100 p-2 text-muted-foreground hover:text-destructive transition-all">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {expenses.length === 0 && !isLoading && (
                        <div className="text-center py-12 rounded-2xl border-2 border-dashed border-border/50">
                            <DollarSign className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                            <p className="text-sm font-medium text-muted-foreground">No expenses recorded yet.</p>
                            <p className="text-[11px] text-muted-foreground/60 mt-1">Start by adding your first travel expense!</p>
                        </div>
                    )}
                    {isLoading && (
                        <div className="text-center py-12">
                            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
};
