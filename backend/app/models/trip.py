import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON, Index
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Trip(Base):
    __tablename__ = "trips"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), index=True)
    title = Column(String(255))
    destination = Column(String(255))
    start_date = Column(DateTime, index=True)
    end_date = Column(DateTime, index=True)
    budget_total = Column(Float)
    budget_currency = Column(String(10), default="INR")
    status = Column(String(50), default="planning", index=True)
    trip_type = Column(String(100))
    cover_image_url = Column(String(512))
    metadata_json = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="trips")
    itinerary_days = relationship("ItineraryDay", back_populates="trip")
    bookings = relationship("Booking", back_populates="trip")
    expenses = relationship("Expense", back_populates="trip")
    packing_lists = relationship("PackingList", back_populates="trip")
    safety_alerts = relationship("SafetyAlert", back_populates="trip")

class ItineraryDay(Base):
    __tablename__ = "itinerary_days"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    day_number = Column(Integer)
    date = Column(DateTime)
    title = Column(String(255))
    notes = Column(Text)
    weather_snapshot = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="itinerary_days")
    activities = relationship("Activity", back_populates="day")

class Activity(Base):
    __tablename__ = "itinerary_activities"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    day_id = Column(String(36), ForeignKey("itinerary_days.id"), index=True)
    title = Column(String(255))
    category = Column(String(50))
    start_time = Column(DateTime)
    end_time = Column(DateTime)
    location_name = Column(String(255))
    lat = Column(Float)
    lng = Column(Float)
    booking_ref_id = Column(String(36), nullable=True)
    estimated_cost = Column(Float)
    actual_cost = Column(Float)
    status = Column(String(50))
    notes = Column(Text)
    ai_suggested = Column(Boolean, default=False)

    day = relationship("ItineraryDay", back_populates="activities")

    __table_args__ = (
        Index('idx_day_start_time', 'day_id', 'start_time'),
    )

class TripPlanningSession(Base):
    __tablename__ = "trip_planning_sessions"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), index=True)
    status = Column(String(50), default="gathering")
    collected_data = Column(JSON, default=dict)
    trip_id = Column(String(36), ForeignKey("trips.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("TripPlanningMessage", back_populates="session")

class TripPlanningMessage(Base):
    __tablename__ = "trip_planning_messages"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("trip_planning_sessions.id"))
    role = Column(String(50))
    content = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("TripPlanningSession", back_populates="messages")

class PackingList(Base):
    __tablename__ = "packing_lists"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    user_id = Column(String(36), ForeignKey("users.id"))
    name = Column(String(255))
    items = Column(JSON)
    ai_generated = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="packing_lists")
