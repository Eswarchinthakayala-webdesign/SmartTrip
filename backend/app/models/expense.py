import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, JSON, Index
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Expense(Base):
    __tablename__ = "expenses"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    trip_id = Column(String(36), ForeignKey("trips.id"))
    user_id = Column(String(36), ForeignKey("users.id"))
    category_id = Column(String(36), ForeignKey("expense_categories.id"))
    amount = Column(Float)
    currency = Column(String(10), default="INR")
    category = Column(String(100)) # Store direct category name
    converted_amount = Column(Float)
    base_currency = Column(String(10), default="INR")
    description = Column(String(512))
    receipt_image_url = Column(String(512))
    expense_date = Column(DateTime)
    payment_method = Column(String(50))
    is_shared = Column(Boolean, default=False)
    group_expense_id = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="expenses")
    user = relationship("User", back_populates="expenses")
    category_rel = relationship("ExpenseCategory")
    splits = relationship("ExpenseSplit", back_populates="expense", cascade="all, delete-orphan")

    __table_args__ = (
        Index('idx_trip_expense_date', 'trip_id', 'expense_date'),
        Index('idx_user_expense_date', 'user_id', 'expense_date'),
    )

class ExpenseSplit(Base):
    __tablename__ = "expense_splits"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    expense_id = Column(String(36), ForeignKey("expenses.id"))
    user_id = Column(String(36), ForeignKey("users.id"))
    amount = Column(Float)
    is_paid = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    expense = relationship("Expense", back_populates="splits")
    user = relationship("User")

class ExpenseCategory(Base):
    __tablename__ = "expense_categories"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100))
    icon = Column(String(100))
    color = Column(String(50))
    is_system = Column(Boolean, default=False)
    user_id = Column(String(36), nullable=True)

class TravelAnalytics(Base):
    __tablename__ = "travel_analytics"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"))
    trip_id = Column(String(36), ForeignKey("trips.id"))
    total_spent = Column(Float)
    avg_daily_spend = Column(Float)
    top_categories = Column(JSON)
    destinations_visited = Column(JSON)
    travel_days = Column(Integer)
    generated_at = Column(DateTime, default=datetime.utcnow)
