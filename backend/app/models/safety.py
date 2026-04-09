import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Index
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class SafetyAlert(Base):
    __tablename__ = "safety_alerts"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    alert_type = Column(String(50)) # weather|political|health|transport
    severity = Column(String(50))
    title = Column(String(255))
    description = Column(Text)
    location = Column(String(255))
    source_url = Column(String(512))
    issued_at = Column(DateTime)
    expires_at = Column(DateTime)
    acknowledged_at = Column(DateTime)

    trip = relationship("Trip", back_populates="safety_alerts")

    __table_args__ = (
        Index('idx_trip_severity_issued', 'trip_id', 'severity', 'issued_at'),
    )
