import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, Boolean, DateTime, ForeignKey, JSON, Index
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class GroupTrip(Base):
    __tablename__ = "group_trips"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    created_by = Column(String(36), ForeignKey("users.id"))
    name = Column(String(255))
    invite_code = Column(String(50), unique=True)
    settings = Column(JSON)

    members = relationship("GroupMember", back_populates="group")

class GroupMember(Base):
    __tablename__ = "group_members"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    group_id = Column(String(36), ForeignKey("group_trips.id"))
    user_id = Column(String(36), ForeignKey("users.id"))
    role = Column(String(50), default="member") # admin|member
    joined_at = Column(DateTime, default=datetime.utcnow)
    location_sharing_enabled = Column(Boolean, default=False)
    last_known_lat = Column(Float)
    last_known_lng = Column(Float)
    last_location_at = Column(DateTime)

    group = relationship("GroupTrip", back_populates="members")

    __table_args__ = (
        Index('idx_group_user_unique', 'group_id', 'user_id', unique=True),
    )
