from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class ExpenseCreate(BaseModel):
    category: Optional[str] = "General"
    amount: float
    currency: str = "INR"
    description: str
    date: Optional[str] = None # Support 'date' string from frontend

class ExpenseResponse(BaseModel):
    id: str
    trip_id: str
    user_id: str
    category: Optional[str]
    amount: float
    currency: str
    description: str
    expense_date: datetime
    created_at: datetime

    class Config:
        from_attributes = True
