import React from 'react';
import { Plane, ArrowRight, Clock, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../ui/button';

interface Flight {
  id: string;
  airline: string;
  number: string;
  departure: string;
  arrival: string;
  price: number;
  currency: string;
}

interface FlightCardProps {
  flights: Flight[];
  onBook: (id: string) => void;
}

export const FlightCard: React.FC<FlightCardProps> = ({ flights, onBook }) => {
  return (
    <div className="flex flex-col gap-3 my-4 w-full max-w-2xl">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-1">
        <Plane size={14} />
        Available Flights
      </div>
      <div className="grid gap-3">
        {flights.map((flight, idx) => (
          <motion.div
            key={flight.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-card border border-border rounded-xl p-4 hover:border-primary/50 transition-colors shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                  <Plane size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-sm">{flight.airline}</h4>
                  <p className="text-xs text-muted-foreground">{flight.number}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-lg font-black text-primary">
                  {flight.currency === 'INR' ? '₹' : flight.currency}{flight.price.toLocaleString()}
                </span>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">per adult</p>
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-y border-border/50 mb-3">
              <div className="text-center flex-1">
                <p className="text-sm font-bold">{flight.departure}</p>
                <p className="text-[10px] text-muted-foreground">Departure</p>
              </div>
              <div className="px-4 flex flex-col items-center">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-2 h-2 rounded-full border border-primary" />
                  <div className="w-12 h-[1px] bg-dashed border-t border-dashed border-border" />
                  <Plane size={12} className="text-primary" />
                  <div className="w-12 h-[1px] bg-dashed border-t border-dashed border-border" />
                  <div className="w-2 h-2 rounded-full bg-primary" />
                </div>
                <p className="text-[9px] text-muted-foreground">Non-stop</p>
              </div>
              <div className="text-center flex-1">
                <p className="text-sm font-bold">{flight.arrival}</p>
                <p className="text-[10px] text-muted-foreground">Arrival</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex gap-3">
                <div className="flex items-center gap-1 text-[10px] text-green-500 font-medium">
                  <ShieldCheck size={12} />
                  Refundable
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Clock size={12} />
                  Fastest
                </div>
              </div>
              <Button 
                size="sm" 
                onClick={() => onBook(flight.id)}
                className="h-8 rounded-full px-4 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs"
              >
                Book Now
              </Button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
