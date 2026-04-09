import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, JSON
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class UserPreferenceEmbedding(Base):
    __tablename__ = "user_preference_embeddings"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"))
    embedding_vector = Column(JSON) 
    created_at = Column(DateTime, default=datetime.utcnow)

class DestinationEmbedding(Base):
    __tablename__ = "destination_embeddings"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    destination_name = Column(String(255))
    embedding_vector = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)
