import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255))
    avatar_url = Column(String(512))
    preferred_currency = Column(String(10), default="INR")
    home_country = Column(String(100))
    travel_style = Column(String(50)) 
    notification_prefs = Column(JSON)
    emergency_contacts = Column(JSON, default=list) # List of dicts e.g. [{"name": "Dad", "phone": "+123"}]
    medical_info = Column(JSON, default=dict) # Blood group, allergies, meds, etc.
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True, index=True)

    trips = relationship("Trip", back_populates="user")
    bookings = relationship("Booking", back_populates="user")
    expenses = relationship("Expense", back_populates="user")
