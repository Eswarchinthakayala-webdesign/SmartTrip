from pydantic import BaseModel
from datetime import date, datetime
from typing import List, Optional, Dict, Any

class TravelPreferences(BaseModel):
    source: Optional[str] = "Unknown"
    destination: str
    startDate: Any = None
    endDate: Any = None
    budget: Any = "N/A"
    travelers: Any = "1"
    interests: Optional[List[Any]] = []
    tripType: Optional[str] = "Vacation" 

class TripBase(BaseModel):
    title: str
    destination: str
    start_date: datetime
    end_date: datetime
    budget_total: float
    budget_currency: str = "INR"

class TripCreate(TripBase):
    pass

class TripResponse(TripBase):
    id: str
    status: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class ItineraryDayResponse(BaseModel):
    day_number: int
    date: datetime
    title: str
    notes: Optional[str]
    
    class Config:
        from_attributes = True

class ActivityResponse(BaseModel):
    title: str
    category: str
    start_time: Optional[datetime]
    location_name: Optional[str]
    estimated_cost: Optional[float]
    
    class Config:
        from_attributes = True
