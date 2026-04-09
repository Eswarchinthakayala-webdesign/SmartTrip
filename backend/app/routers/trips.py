from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
from ..models.expense import Expense
import json
from datetime import datetime

from ..database import get_db
from ..dependencies import get_current_user
from ..models.user import User
from ..models.trip import Trip, TripPlanningSession, TripPlanningMessage
from ..schemas.trip import TravelPreferences, TripResponse
from ..schemas.chat import ChatRequest
from ..services.ai_agent import ai_agent_service, LIVE_LOGS
from ..adapters.mistral import mistral_client

router = APIRouter(prefix="/api", tags=["trips"])

@router.post("/plan-chat")
async def plan_chat(
    req: ChatRequest, 
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    # 1. Get or create active planning session
    session_result = await db.execute(
        select(TripPlanningSession)
        .where(TripPlanningSession.user_id == current_user.id)
        .where(TripPlanningSession.status == "gathering")
        .order_by(TripPlanningSession.created_at.desc())
        .limit(1)
    )
    session = session_result.scalar_one_or_none()
    
    if not session:
        session = TripPlanningSession(
            user_id=current_user.id,
            status="gathering",
            collected_data={}
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    # 2. Save user message
    user_msg = TripPlanningMessage(session_id=session.id, role="user", content=req.message)
    db.add(user_msg)
    
    # 3. Get history for context
    history_result = await db.execute(
        select(TripPlanningMessage)
        .where(TripPlanningMessage.session_id == session.id)
        .order_by(TripPlanningMessage.created_at.asc())
    )
    history = history_result.scalars().all()
    
    history_text = "\n".join([f"{m.role}: {m.content}" for m in history])
    
    system_prompt = f"""You are the SmartTrip Architect. Your goal is to gather: source, destination, budget (in INR), travelers, startDate, endDate, and interests.
    Current data: {session.collected_data}
    
    If all data is present, output: SUCCESS: {{...JSON PREFS...}}
    Otherwise, ask for missing info naturally.
    """
    
    response = mistral_client.chat.complete(
        model="open-mixtral-8x7b",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": history_text}
        ]
    )
    
    reply = response.choices[0].message.content
    
    # Save assistant message
    ai_msg = TripPlanningMessage(session_id=session.id, role="assistant", content=reply)
    db.add(ai_msg)
    
    is_complete = False
    prefs = None
    if "SUCCESS:" in reply:
        is_complete = True
        try:
            json_str = reply.split("SUCCESS:")[1].strip()
            prefs = json.loads(json_str)
            session.status = "generating"
            session.collected_data = prefs
        except: pass

    await db.commit()
    
    return {
        "reply": reply.replace("SUCCESS:", "").strip(),
        "is_complete": is_complete,
        "prefs": prefs
    }


@router.post("/generate-plan")
async def generate_plan(
    prefs: TravelPreferences, 
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    pref_dict = {
        "source": prefs.source,
        "destination": prefs.destination,
        "startDate": prefs.startDate.isoformat(),
        "endDate": prefs.endDate.isoformat(),
        "budget": prefs.budget,
        "travelers": prefs.travelers,
        "interests": prefs.interests
    }
    
    try:
        plan_text = ai_agent_service.run_trip_planning_crew(pref_dict)
        
        # Simple extraction for budget float (placeholder)
        budget_val = 0.0
        try:
            import re
            nums = re.findall(r"[\d,]+", prefs.budget)
            if nums: budget_val = float(nums[0].replace(",", ""))
        except: pass

        new_trip = Trip(
            user_id=current_user.id,
            title=f"Adventure in {prefs.destination}",
            destination=prefs.destination,
            start_date=datetime.combine(prefs.startDate, datetime.min.time()),
            end_date=datetime.combine(prefs.endDate, datetime.min.time()),
            budget_total=budget_val,
            budget_currency="INR",
            metadata_json={"plan_text": plan_text, "prefs": pref_dict}
        )
        db.add(new_trip)
        await db.commit()
        await db.refresh(new_trip)
        
        return {
            "id": new_trip.id,
            "destination": new_trip.destination,
            "plan": plan_text
        }
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/plan-chat/history")
async def get_plan_history(
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    session_result = await db.execute(
        select(TripPlanningSession)
        .where(TripPlanningSession.user_id == current_user.id)
        .order_by(TripPlanningSession.created_at.desc())
        .limit(1)
    )
    session = session_result.scalar_one_or_none()
    if not session:
        return {"messages": []}
        
    messages_result = await db.execute(
        select(TripPlanningMessage)
        .where(TripPlanningMessage.session_id == session.id)
        .order_by(TripPlanningMessage.created_at.asc())
    )
    messages = messages_result.scalars().all()
    return {"messages": [{"role": m.role, "content": m.content} for m in messages]}

@router.get("/dashboard/stats")
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    # Get total spending
    spending_result = await db.execute(
        text("SELECT SUM(amount) FROM expenses WHERE user_id = :uid"),
        {"uid": current_user.id}
    )
    total_spending = spending_result.scalar() or 0.0
    
    # Get latest trip
    trip_result = await db.execute(
        select(Trip).where(Trip.user_id == current_user.id).order_by(Trip.created_at.desc()).limit(1)
    )
    latest_trip = trip_result.scalar_one_or_none()
    
    return {
        "totalSpending": f"₹{total_spending:,.2f}",
        "currentTrip": latest_trip.destination if latest_trip else "No active trip",
        "tripId": latest_trip.id if latest_trip else None,
        "agentsReady": "4 / 4",
        "status": "ACTIVE" if latest_trip else "NO PLAN"
    }

@router.get("/itinerary/latest")
async def get_latest_itinerary(
    db: AsyncSession = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    trip_result = await db.execute(
        select(Trip).where(Trip.user_id == current_user.id).order_by(Trip.created_at.desc()).limit(1)
    )
    trip = trip_result.scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="No trip found")
        
    return {
        "id": trip.id,
        "destination": trip.destination,
        "plan": trip.metadata_json.get("plan_text") if trip.metadata_json else None
    }

@router.get("/plan-logs")
async def get_plan_logs():
    return {"logs": LIVE_LOGS}

@router.get("/trips/{trip_id}/expenses")
async def get_trip_expenses(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Expense).where(Expense.trip_id == trip_id)
    )
    expenses = result.scalars().all()
    return expenses
