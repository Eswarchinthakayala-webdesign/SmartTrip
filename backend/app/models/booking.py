import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Booking(Base):
    __tablename__ = "bookings"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    user_id = Column(String(36), ForeignKey("users.id"))
    booking_type = Column(String(50)) # flight|hotel|train|bus|car
    external_booking_id = Column(String(255))
    provider = Column(String(255))
    status = Column(String(50))
    booking_data = Column(JSON)
    total_cost = Column(Float)
    currency = Column(String(10), default="INR")
    booked_at = Column(DateTime, default=datetime.utcnow)
    check_in = Column(DateTime)
    check_out = Column(DateTime)
    confirmation_sent = Column(Boolean, default=False)

    trip = relationship("Trip", back_populates="bookings")
    user = relationship("User", back_populates="bookings")
