import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Download, Calendar, MapPin, Loader2, FileCheck } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Trip {
  id: string;
  title: string;
  destination: string;
  date: string;
  plan: string;
}

export const ExportModal: React.FC<{ isOpen: boolean; onClose: () => void; token: string }> = ({ isOpen, onClose, token }) => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch(`${import.meta.env.VITE_API_BASE_URL}/all`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
      .then(res => {
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) {
          setTrips(data);
        } else {
          console.error("API did not return an array:", data);
          setTrips([]);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
    }
  }, [isOpen, token]);

  const handlePrint = () => {
    if (!selectedTrip || !selectedTrip.plan) return;
    
    // Create an elegant printable iframe document
    const printWindow = document.createElement('iframe');
    printWindow.style.position = 'absolute';
    printWindow.style.width = '0px';
    printWindow.style.height = '0px';
    printWindow.style.border = 'none';
    document.body.appendChild(printWindow);

    const doc = printWindow.contentWindow?.document;
    if (doc) {
      // Get the rendered markdown from the invisible DOM or manually render it
      // Since we just need the text styled, we can literally inject the raw output
      // using a lightweight markdown parser CDN (like marked.js) or just inject the raw text inside pre-tags if it's fine.
      // But we can also access the rendered node. Easiest way in React is to grab the innerHTML of a hidden div.
      const contentHtml = document.getElementById('print-content-source')?.innerHTML || '';

      doc.open();
      doc.write(`
        <html>
          <head>
            <title>${selectedTrip.title} - SmartTrip AI</title>
            <style>
              body { 
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                color: #111;
                line-height: 1.6;
                padding: 40px;
                max-width: 800px;
                margin: 0 auto;
              }
              h1, h2, h3 { color: #222; margin-top: 1.5em; margin-bottom: 0.5em; }
              h1 { font-size: 2.2em; border-bottom: 2px solid #ea580c; padding-bottom: 10px; }
              table { width: 100%; border-collapse: collapse; margin: 1em 0; }
              th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
              th { background-color: #f9fafb; font-weight: bold; }
              ul, ol { padding-left: 20px; }
              li { margin-bottom: 0.5em; }
              strong { color: #ea580c; }
              @media print {
                body { padding: 0; }
                @page { margin: 2cm; }
              }
            </style>
          </head>
          <body>
            ${contentHtml}
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        printWindow.contentWindow?.focus();
        printWindow.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(printWindow);
        }, 1000);
      }, 500);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-5xl h-[85vh] bg-card border border-border/50 rounded-2xl shadow-2xl flex overflow-hidden pointer-events-auto relative"
            >
             {/* Left Panel: Trip List */}
             <div className="w-[30%] bg-muted/20 border-r border-border/50 flex flex-col min-w-[250px]">
                <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between bg-card">
                   <div className="flex items-center gap-2">
                       <FileCheck className="w-5 h-5 text-primary" />
                       <h3 className="font-bold">Completed Trips</h3>
                   </div>
                   <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                       {trips.length}
                   </span>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-10">
                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : trips.length === 0 ? (
                        <p className="text-sm text-center text-muted-foreground py-10">No completed trips found.</p>
                    ) : (
                        trips.map(trip => (
                            <button
                                key={trip.id}
                                onClick={() => setSelectedTrip(trip)}
                                className={`w-full text-left p-3 rounded-xl transition-all border ${
                                    selectedTrip?.id === trip.id 
                                    ? 'bg-primary/10 border-primary/20 shadow-sm' 
                                    : 'bg-card border-transparent hover:border-border hover:bg-muted/50'
                                }`}
                            >
                                <h4 className={`font-semibold text-sm truncate ${selectedTrip?.id === trip.id ? 'text-primary' : ''}`}>
                                    {trip.title}
                                </h4>
                                <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                                    <span className="flex items-center gap-1.5"><MapPin className="w-3 h-3" /> {trip.destination}</span>
                                </div>
                            </button>
                        ))
                    )}
                </div>
             </div>

             {/* Right Panel: Preview & Export */}
             <div className="flex-1 flex flex-col bg-background relative">
                {selectedTrip ? (
                    <>
                        <div className="px-6 py-4 border-b border-border/50 flex items-center justify-between bg-card/50 backdrop-blur shrink-0 z-10">
                            <div>
                                <h2 className="text-lg font-bold" style={{ fontFamily: "'Lora', serif" }}>{selectedTrip.title}</h2>
                                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                                    <Calendar className="w-3.5 h-3.5" /> Generated on {new Date(selectedTrip.date).toLocaleDateString()}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    onClick={handlePrint}
                                    disabled={!selectedTrip.plan}
                                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-bold rounded-xl hover:bg-primary/90 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                                >
                                    <Download className="w-4 h-4" /> Save as PDF
                                </button>
                                <button 
                                    onClick={onClose}
                                    className="p-2 ml-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto px-8 py-6 relative">
                            {selectedTrip.plan ? (
                                (() => {
                                    let cleanPlan = selectedTrip.plan.trim();
                                    if (cleanPlan.startsWith("```markdown")) cleanPlan = cleanPlan.replace(/^```markdown/i, "").trim();
                                    else if (cleanPlan.startsWith("```")) cleanPlan = cleanPlan.replace(/^```/i, "").trim();
                                    if (cleanPlan.endsWith("```")) cleanPlan = cleanPlan.replace(/```$/i, "").trim();
                                    
                                    return (
                                        <div className="max-w-3xl mx-auto prose prose-sm dark:prose-invert prose-orange smarttrip-md">
                                            {/* Visible render for preview */}
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanPlan}</ReactMarkdown>
                                            
                                            {/* Invisible render to catch the exact HTML for the print iframe */}
                                            <div id="print-content-source" className="hidden">
                                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanPlan}</ReactMarkdown>
                                            </div>
                                        </div>
                                    );
                                })()
                            ) : (
                                <p className="text-center text-muted-foreground py-20">No itinerary data available for this trip.</p>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground relative">
                         <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-muted rounded-xl transition-colors">
                            <X className="w-5 h-5" />
                         </button>
                         <FileText className="w-16 h-16 opacity-20 mb-4" />
                         <p className="font-medium">Select a trip to preview and export.</p>
                    </div>
                )}
             </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};
