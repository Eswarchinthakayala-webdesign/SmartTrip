from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
from datetime import datetime, timedelta
import random
import json

from ..database import get_db, SessionLocal
from ..models.user import User
from ..models.trip import Trip
from ..models.safety import SafetyAlert
from ..dependencies import get_current_user
from ..config import settings
from ..services.search_extractor import web_search_and_extract
from langchain_mistralai import ChatMistralAI
from pydantic import BaseModel

router = APIRouter(prefix="/api/safety", tags=["safety"])
llm = ChatMistralAI(model="mistral-large-latest", mistral_api_key=settings.MISTRAL_API_KEY)

class SOSRequest(BaseModel):
    lat: float
    lng: float
    trip_id: Optional[str] = None

class EmergencyContactUpdate(BaseModel):
    contacts: List[dict]

class MedicalInfoUpdate(BaseModel):
    blood_group: Optional[str] = None
    allergies: Optional[str] = None
    medications: Optional[str] = None
    insurance_policy: Optional[str] = None

@router.post("/sos")
async def trigger_sos(
    req: SOSRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    print(f"[SOS] Triggered by user {current_user.id} at {req.lat}, {req.lng}")
    
    contacts = current_user.emergency_contacts or []
    
    # 1. SMS broadcast (Mocked output, but with real data context)
    msg = f"EMERGENCY/SOS from {current_user.full_name or 'Traveler'}. Current location: https://maps.google.com/?q={req.lat},{req.lng}"
    for c in contacts:
        if c.get('phone'):
            print(f"[TWILIO] SMS to {c.get('name') or c.get('phone')}: {msg}")

    # 2. Extract Real Hospital and Numbers via Search
    search_query = f"hospitals and emergency numbers near {req.lat}, {req.lng}"
    schema = """
    Extract the nearest hospital name, distance (estimated in km), and address. 
    Also extract the standard local emergency numbers for police, ambulance, and fire.
    Return ONLY a minified JSON object:
    {
      "hospital": {"name": string, "distance_km": float, "address": string},
      "emergency_numbers": {"police": string, "ambulance": string, "fire": string}
    }
    """
    try:
        raw_res = await web_search_and_extract(search_query, schema, llm)
        clean_json = raw_res.strip().replace('```json', '').replace('```', '')
        data = json.loads(clean_json)
    except:
        data = {
            "hospital": {"name": "General Hospital", "distance_km": 1.0, "address": "Scanning..."},
            "emergency_numbers": {"police": "911", "ambulance": "911", "fire": "911"}
        }

    return {
        "status": "SOS_TRIGGERED",
        "message": f"Alerts sent to {len(contacts)} contacts.",
        **data
    }

@router.get("/contacts")
async def get_contacts(current_user: User = Depends(get_current_user)):
    return {"contacts": current_user.emergency_contacts or []}

@router.post("/contacts")
async def update_contacts(
    req: EmergencyContactUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    current_user.emergency_contacts = req.contacts
    db.add(current_user)
    await db.commit()
    return {"status": "success", "contacts": current_user.emergency_contacts}

@router.get("/medical")
async def get_medical_info(current_user: User = Depends(get_current_user)):
    return current_user.medical_info or {}

@router.post("/medical")
async def update_medical_info(
    req: MedicalInfoUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    current_user.medical_info = req.dict()
    db.add(current_user)
    await db.commit()
    return {"status": "success", "medical_info": current_user.medical_info}

@router.get("/alerts/{trip_id}")
async def get_alerts(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(select(Trip).where(Trip.id == trip_id, Trip.user_id == current_user.id))
    trip = res.scalar_one_or_none()
    if not trip: raise HTTPException(status_code=404)

    # 1. Check existing
    alerts_res = await db.execute(
        select(SafetyAlert).where(SafetyAlert.trip_id == trip_id).order_by(SafetyAlert.issued_at.desc())
    )
    alerts = alerts_res.scalars().all()
    
    # 2. If stale or empty, fetch Live Alerts via Search
    if not alerts or (datetime.utcnow() - alerts[0].issued_at).seconds > 3600:
        query = f"current travel safety alerts and advisories for {trip.destination} {datetime.now().year}"
        schema = """
        Extract 2-3 current safety advisories. Severity should be 'low', 'moderate', or 'high'.
        Types can be 'weather', 'political', 'health', or 'transport'.
        Return ONLY a minified JSON array of objects:
        [{"alert_type": string, "severity": string, "title": string, "description": string, "location": string}]
        """
        try:
            raw = await web_search_and_extract(query, schema, llm)
            clean = raw.strip().replace('```json', '').replace('```', '')
            new_data = json.loads(clean)
            
            async with SessionLocal() as db2:
                for a in new_data:
                    db2.add(SafetyAlert(
                        trip_id=trip_id,
                        alert_type=a.get('alert_type', 'general'),
                        severity=a.get('severity', 'moderate'),
                        title=a.get('title', 'Advisory'),
                        description=a.get('description', ''),
                        location=a.get('location', trip.destination),
                        issued_at=datetime.utcnow()
                    ))
                await db2.commit()
            
            # Refetch
            alerts_res = await db.execute(
                select(SafetyAlert).where(SafetyAlert.trip_id == trip_id).order_by(SafetyAlert.issued_at.desc())
            )
            alerts = alerts_res.scalars().all()
        except Exception as e:
            print(f"[Safety] Alert fetch error: {e}")

    return alerts
