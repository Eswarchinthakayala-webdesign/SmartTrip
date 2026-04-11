import React from 'react';
import { MapPin, Star, Wifi, Coffee, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../ui/button';

interface Hotel {
  id: string;
  name: string;
  rating: number;
  price: number;
  currency: string;
  image: string;
}

interface HotelCardProps {
  hotels: Hotel[];
  onBook: (id: string) => void;
}

export const HotelCard: React.FC<HotelCardProps> = ({ hotels, onBook }) => {
  return (
    <div className="flex flex-col gap-3 my-4 w-full max-w-2xl">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-1">
        <MapPin size={14} />
        Nearby Stays
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {hotels.map((hotel, idx) => (
          <motion.div
            key={hotel.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-card border border-border rounded-xl overflow-hidden hover:border-primary/50 transition-all shadow-sm group"
          >
            <div className="relative h-28 overflow-hidden">
              <img 
                src={hotel.image} 
                alt={hotel.name}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                <Star size={10} className="text-yellow-400 fill-yellow-400" />
                {hotel.rating}
              </div>
            </div>
            
            <div className="p-3">
              <h4 className="font-bold text-sm mb-1 truncate">{hotel.name}</h4>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex gap-1">
                  <Wifi size={10} className="text-muted-foreground" />
                  <Coffee size={10} className="text-muted-foreground" />
                  <User size={10} className="text-muted-foreground" />
                </div>
                <span className="text-[10px] text-muted-foreground">• Free Cancelation</span>
              </div>
              
              <div className="flex items-center justify-between mt-2">
                <div>
                  <span className="text-sm font-black text-primary">
                    {hotel.currency === 'INR' ? '₹' : hotel.currency}{hotel.price.toLocaleString()}
                  </span>
                  <span className="text-[9px] text-muted-foreground ml-1">/ night</span>
                </div>
                <Button 
                  size="sm" 
                  onClick={() => onBook(hotel.id)}
                  className="h-7 text-[10px] rounded-full px-3 bg-primary hover:bg-primary/90"
                >
                  Reserve
                </Button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
