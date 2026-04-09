from pydantic import BaseModel
from typing import Optional, List, Dict, Any

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    reply: str
    is_complete: bool = False
    prefs: Optional[Dict[str, Any]] = None
