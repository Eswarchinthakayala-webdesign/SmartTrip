import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plane, 
  MapPin, 
  Clock, 
  Calendar, 
  ChevronRight, 
  ExternalLink,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface Booking {
  id: string;
  booking_type: 'flight' | 'hotel' | 'train' | 'bus';
  provider: string;
  external_booking_id: string;
  total_cost: number;
  currency: string;
  booked_at: string;
  check_in?: string;
  check_out?: string;
  status: string;
  booking_data: any;
}

export const BookingManager: React.FC = () => {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'flight' | 'hotel'>('all');

  const fetchBookings = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/bookings`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(data);
      }
    } catch (err) {
      console.error("Fetch bookings error:", err);
      toast.error("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchBookings();
  }, [token]);

  const filteredBookings = filter === 'all' 
    ? bookings 
    : bookings.filter(b => b.booking_type === filter);

  return (
    <div className="flex flex-col h-full bg-background p-6 lg:p-10">
      <div className="max-w-6xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 rounded-2xl bg-primary/10 text-primary">
                <Package size={24} />
              </div>
              <h1 className="text-4xl font-black tracking-tight" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                My <span className="text-primary">Bookings</span>
              </h1>
            </div>
            <p className="text-muted-foreground ml-1">Manage your flights, stays, and experiences in one place.</p>
          </div>

          <div className="flex items-center p-1 bg-muted rounded-xl">
            {(['all', 'flight', 'hotel'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
                  filter === f 
                    ? "bg-card text-primary shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}s
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">Retrieving travel records...</p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card/50 border border-dashed border-border rounded-3xl p-10">
            <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center mb-6">
              <Calendar size={32} className="text-muted-foreground opacity-30" />
            </div>
            <h3 className="text-xl font-bold mb-2">No active bookings</h3>
            <p className="text-muted-foreground max-w-sm mb-8">
              You haven't made any reservations yet. Use the AI Concierge to find and book the best deals for your trip.
            </p>
            <Button className="rounded-2xl font-bold px-8">Explored Options</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AnimatePresence>
              {filteredBookings.map((booking) => (
                <motion.div
                  key={booking.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="group relative bg-card border border-border/50 rounded-3xl overflow-hidden hover:border-primary/40 transition-all hover:shadow-xl hover:shadow-primary/5"
                >
                  <div className="flex h-full">
                    {/* Visual Type Indicator */}
                    <div className={`w-2 shrink-0 ${
                      booking.booking_type === 'flight' ? 'bg-blue-500' : 'bg-orange-500'
                    }`} />
                    
                    <div className="flex-1 p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-primary/5 text-primary border-primary/10 font-bold uppercase tracking-wider text-[10px] rounded-lg">
                            {booking.booking_type}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground font-mono">#{booking.external_booking_id}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-500 font-bold text-xs">
                          <CheckCircle2 size={14} />
                          {booking.status}
                        </div>
                      </div>

                      <h3 className="text-xl font-black mb-1 leading-tight">
                        {booking.booking_data?.description || "Reservation"}
                      </h3>
                      <p className="text-sm text-muted-foreground mb-6 flex items-center gap-1.5 underline decoration-primary/30 underline-offset-4">
                        <MapPin size={12} className="text-primary" />
                        {booking.provider}
                      </p>

                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="p-3 rounded-2xl bg-muted/40">
                          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1">Booked On</p>
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <Calendar size={14} className="text-primary" />
                            {new Date(booking.booked_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-muted/40">
                          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1">Total Cost</p>
                          <div className="flex items-center gap-2 text-sm font-bold text-primary">
                            <CreditCard size={14} />
                            {booking.total_cost.toLocaleString()} {booking.currency}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-border/50">
                        <div className="flex -space-x-2">
                          {[1,2,3].map(i => (
                            <div key={i} className="w-7 h-7 rounded-full border-2 border-card bg-muted flex items-center justify-center overflow-hidden">
                              <img src={`https://i.pravatar.cc/100?img=${i+10}`} alt="avatar" />
                            </div>
                          ))}
                        </div>
                        <Button variant="ghost" className="text-primary hover:text-primary hover:bg-primary/5 font-bold gap-2 group-hover:translate-x-1 transition-transform">
                          View Confirmation
                          <ChevronRight size={16} />
                        </Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingManager;
