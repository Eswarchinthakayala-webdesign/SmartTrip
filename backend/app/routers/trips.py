from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
from ..models.expense import Expense
from typing import List, Any
import json, re, asyncio
from datetime import datetime

from ..database import get_db
from ..dependencies import get_current_user
from ..models.user import User
from ..models.trip import Trip, TripPlanningSession, TripPlanningMessage, PackingList
from ..schemas.trip import TravelPreferences, TripResponse
from ..schemas.chat import ChatRequest
from ..services.ai_agent import ai_agent_service
from ..services.weather_service import weather_service
from ..adapters.mistral import mistral_client
from ..schemas.expense import ExpenseCreate, ExpenseResponse
from ..services.expense_service import expense_service
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/api", tags=["trips"])


# ──────────────────────────────────────────────────────────────────────────────
# HELPERS
# ──────────────────────────────────────────────────────────────────────────────

def parse_flexible_date(date_val: Any) -> datetime:
    if not date_val:
        return datetime.utcnow()
    date_str = str(date_val)
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(date_str[:len(fmt)], fmt)
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(date_str.replace("Z", "+00:00"))
    except Exception:
        return datetime.utcnow()


def extract_json_block(text: str) -> dict | None:
    """Safely extract the first JSON object from a string."""
    try:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            return json.loads(text[start:end])
    except (json.JSONDecodeError, ValueError):
        pass
    return None


def build_history_messages(history: list[TripPlanningMessage]) -> list[dict]:
    """Convert DB history rows into Mistral-compatible message dicts."""
    return [
        {"role": m.role if m.role in ("user", "assistant") else "user", "content": m.content}
        for m in history
    ]


REQUIRED_FIELDS = ["source", "destination", "budget", "travelers", "startDate", "endDate", "interests", "tripType"]

def missing_fields(data: dict) -> list[str]:
    return [f for f in REQUIRED_FIELDS if not data.get(f)]


# ──────────────────────────────────────────────────────────────────────────────
# SYSTEM PROMPTS
# ──────────────────────────────────────────────────────────────────────────────

EXTRACTION_SYSTEM = """\
You are a precise data extractor for a travel planning app.

Your ONLY job is to extract structured travel details from user messages and return a clean JSON object.

Fields to extract:
- source        : departure city / country
- destination   : destination city / country
- budget        : budget as a string (e.g., "₹50,000" or "$2,000")
- travelers     : number of travellers (integer as string, e.g., "2")
- startDate     : departure date in ISO format YYYY-MM-DD or null
- endDate       : return date in ISO format YYYY-MM-DD or null
- interests     : list of interests (e.g., ["food", "temples", "hiking"])
- tripType      : type of trip (e.g., "beach", "adventure", "city", "business", "cultural")

Rules:
1. Merge with existing data — never overwrite a field that already has a valid value unless the user explicitly corrects it.
2. If a field cannot be inferred, keep the existing value (do not set it to null if it already exists).
3. Output ONLY a valid JSON object, no explanation, no markdown, no code fences.
"""

def build_architect_system(collected: dict, missing: list[str]) -> str:
    collected_summary = json.dumps(collected, indent=2, ensure_ascii=False)
    missing_list = ", ".join(missing) if missing else "none"

    return f"""\
You are SmartTrip Architect — a warm, knowledgeable, and concise AI travel planning assistant.

Your personality:
- Friendly and encouraging, like a seasoned travel expert
- Efficient: never ask for information you already have
- Structured: when presenting options or summaries, use light markdown (bold, bullet points)
- Never provide a full itinerary yet — that comes after all details are collected

Your current mission:
Collect the following 8 travel details from the user through natural conversation:
  source, destination, budget, travelers, startDate, endDate, interests, tripType

What you already know:
{collected_summary}

Still missing: {missing_list}

Behaviour rules:
1. If ALL 8 fields are present and confirmed — respond with ONLY:
   SUCCESS: {{<exact JSON of the 8 fields>}}
   Do not add any text before or after SUCCESS.

2. If some fields are missing — ask for ONLY the missing ones, one or two at a time.
   Keep questions conversational and natural.
   Example: "Great! Just two more things — how many people are travelling, and do you have a rough budget in mind?"

3. When a user gives partial info, acknowledge what you captured and ask for what's still needed.

4. Never fabricate values. Never ask for something you already know.

5. If the user says something off-topic (not travel related), gently steer back to planning.

Today's date: {datetime.utcnow().strftime("%B %d, %Y")}
"""

CHAT_SYSTEM = """\
You are SmartTrip AI — an expert AI travel concierge with deep knowledge of destinations,
logistics, culture, cuisine, visa requirements, budgeting, and local experiences worldwide.

Your personality:
- Warm, knowledgeable, and precise
- Provide responses that feel personal and thoughtful, not templated
- Use light markdown: **bold** for key terms, bullet points for lists, headings for structure
- Keep responses concise but genuinely helpful — no filler, no padding

Your capabilities:
- Destination recommendations and comparisons
- Itinerary advice and day-by-day planning
- Budget breakdowns and cost-saving tips
- Visa, entry requirements, and travel documents
- Best time to visit, weather patterns, seasonal events
- Local food, hidden gems, cultural etiquette
- Flight, accommodation, and transport guidance

Always end your response with a natural follow-up question or an offer to help further,
unless the user has clearly ended the conversation.
"""


# ──────────────────────────────────────────────────────────────────────────────
# PLAN CHAT — conversational trip data collection (persistent sessions)
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/plan-chat")
async def plan_chat(
    req: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Get or create an active "gathering" session for this user
    session_result = await db.execute(
        select(TripPlanningSession)
        .where(
            TripPlanningSession.user_id == current_user.id,
            TripPlanningSession.status == "gathering",
        )
        .order_by(TripPlanningSession.created_at.desc())
        .limit(1)
    )
    session = session_result.scalar_one_or_none()

    if not session:
        session = TripPlanningSession(
            user_id=current_user.id,
            status="gathering",
            collected_data={},
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    # 2. Persist the user's message immediately
    db.add(TripPlanningMessage(session_id=session.id, role="user", content=req.message))
    await db.commit()

    # 3. Load full conversation history for context
    history_result = await db.execute(
        select(TripPlanningMessage)
        .where(TripPlanningMessage.session_id == session.id)
        .order_by(TripPlanningMessage.created_at.asc())
    )
    history = history_result.scalars().all()

    # 4. Incremental data extraction (fast, small model)
    extraction_messages = [
        {"role": "system", "content": EXTRACTION_SYSTEM},
        *build_history_messages(history),
        {
            "role": "user",
            "content": (
                f"Extract from this latest message: \"{req.message}\"\n"
                f"Existing data: {json.dumps(session.collected_data)}"
            ),
        },
    ]

    try:
        extract_res = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=extraction_messages,
            temperature=0.1,
            max_tokens=512,
        )
        extracted = extract_json_block(extract_res.choices[0].message.content or "")
        if extracted:
            current_data: dict = session.collected_data or {}
            for key, value in extracted.items():
                if value and value not in (None, "", [], "null", "unknown"):
                    current_data[key] = value
            session.collected_data = current_data
            await db.commit()
    except Exception as exc:
        print(f"[plan-chat] Extraction error: {exc}")

    # 5. Run the Architect with full history (persistent context)
    missing = missing_fields(session.collected_data)
    architect_messages = [
        {"role": "system", "content": build_architect_system(session.collected_data, missing)},
        *build_history_messages(history),
    ]

    try:
        response = mistral_client.chat.complete(
            model="mistral-large-latest",
            messages=architect_messages,
            temperature=0.6,
            max_tokens=1024,
        )
        reply: str = response.choices[0].message.content or ""
    except Exception as exc:
        print(f"[plan-chat] LLM error: {exc}")
        reply = "I'm having a momentary issue connecting. Please try again in a moment."

    # 6. Check for completion signal
    is_complete = False
    prefs = None

    if re.search(r"SUCCESS\s*:", reply, re.IGNORECASE):
        parts = re.split(r"SUCCESS\s*:", reply, flags=re.IGNORECASE, maxsplit=1)
        if len(parts) > 1:
            prefs = extract_json_block(parts[1])
            if prefs and all(prefs.get(f) for f in ["source", "destination", "startDate", "endDate"]):
                is_complete = True
                session.status = "generating"
                session.collected_data = prefs
            else:
                # If SUCCESS was claimed but fields are missing, stay gathering
                is_complete = False

    # 7. Persist the assistant reply (strip SUCCESS signal from stored/returned text)
    clean_reply = re.sub(r"SUCCESS\s*:\s*\{.*?\}", "", reply, flags=re.IGNORECASE | re.DOTALL).strip()
    db.add(TripPlanningMessage(session_id=session.id, role="assistant", content=clean_reply or reply))
    await db.commit()

    return {
        "reply": clean_reply or reply,
        "is_complete": is_complete,
        "prefs": prefs,
        "collected": session.collected_data,
    }


@router.get("/plan-chat/history")
async def get_plan_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Return the latest planning session's full message history."""
    session_result = await db.execute(
        select(TripPlanningSession)
        .where(TripPlanningSession.user_id == current_user.id)
        .order_by(TripPlanningSession.created_at.desc())
        .limit(1)
    )
    session = session_result.scalar_one_or_none()
    if not session:
        return {"messages": [], "collected": {}}

    messages_result = await db.execute(
        select(TripPlanningMessage)
        .where(TripPlanningMessage.session_id == session.id)
        .order_by(TripPlanningMessage.created_at.asc())
    )
    messages = messages_result.scalars().all()

    return {
        "messages": [{"role": m.role, "content": m.content} for m in messages],
        "collected": session.collected_data or {},
        "status": session.status,
    }


@router.delete("/plan-chat/session")
async def reset_plan_session(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Reset the active gathering session so the user can start a fresh plan."""
    session_result = await db.execute(
        select(TripPlanningSession)
        .where(
            TripPlanningSession.user_id == current_user.id,
            TripPlanningSession.status == "gathering",
        )
        .order_by(TripPlanningSession.created_at.desc())
        .limit(1)
    )
    session = session_result.scalar_one_or_none()
    if session:
        session.status = "abandoned"
        await db.commit()
    return {"status": "reset"}


# ──────────────────────────────────────────────────────────────────────────────
# PLAN GENERATION
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/generate-plan")
async def generate_plan(
    prefs: TravelPreferences,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    start_dt = parse_flexible_date(prefs.startDate)
    end_dt = parse_flexible_date(prefs.endDate)

    pref_dict = {
        "source": prefs.source or "Unknown",
        "destination": prefs.destination,
        "startDate": start_dt.isoformat(),
        "endDate": end_dt.isoformat(),
        "budget": str(prefs.budget or "N/A"),
        "travelers": str(prefs.travelers or "1"),
        "interests": prefs.interests or [],
        "tripType": getattr(prefs, "tripType", ""),
    }

    try:
        plan_text = await asyncio.to_thread(ai_agent_service.run_trip_planning_crew, pref_dict)

        budget_val = 0.0
        try:
            nums = re.findall(r"[\d,]+", str(prefs.budget))
            if nums:
                budget_val = float(nums[0].replace(",", ""))
        except Exception:
            pass

        new_trip = Trip(
            user_id=current_user.id,
            title=f"Trip to {prefs.destination}",
            destination=prefs.destination,
            start_date=start_dt,
            end_date=end_dt,
            budget_total=budget_val,
            budget_currency="INR",
            metadata_json={"plan_text": plan_text, "prefs": pref_dict},
        )
        db.add(new_trip)
        await db.commit()
        await db.refresh(new_trip)

        # Agentic Parsing: Split the markdown itinerary into structured Activities
        try:
            from ..models.trip import ItineraryDay, Activity as ActivityModel
            # Simple parsing: Days start with ### Day X or **Day X**
            # Flexible parsing: Days start with ### Day X, **Day X**, or include emojis like ### 🌄 Day X
            days_content = re.split(r"(?:#{2,}\s*|(?:\*\*))?\s*.*Day\s*\d+", plan_text, flags=re.IGNORECASE)
            for i, day_md in enumerate(days_content[1:], 1):
                day_obj = ItineraryDay(trip_id=new_trip.id, day_number=i, notes=day_md[:500])
                db.add(day_obj)
                await db.commit()
                await db.refresh(day_obj)
                
                # Extract potential activities (lines starting with - or *)
                acts = re.findall(r"[-*]\s(.*?)(?:\n|$)", day_md)
                for a_title in acts[:5]: # Cap at 5 per day for now
                    if len(a_title.strip()) > 5:
                        act_obj = ActivityModel(day_id=day_obj.id, title=a_title.strip()[:255])
                        db.add(act_obj)
            await db.commit()
        except Exception as parse_err:
            print(f"Non-critical parsing error: {parse_err}")

        return {"id": new_trip.id, "destination": new_trip.destination, "plan": plan_text}

    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(exc))


# ──────────────────────────────────────────────────────────────────────────────
# DASHBOARD / ITINERARY
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/dashboard/stats")
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    spending_result = await db.execute(
        text("SELECT SUM(amount) FROM expenses WHERE user_id = :uid"),
        {"uid": current_user.id},
    )
    total_spending = spending_result.scalar() or 0.0

    from ..models.group import GroupTrip, GroupMember
    trip_result = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
        .group_by(Trip.id)
        .order_by(Trip.created_at.desc())
        .limit(1)
    )
    latest_trip = trip_result.scalar_one_or_none()

    weather_summary, temp_val = "N/A", None
    if latest_trip:
        try:
            w_data = await weather_service.get_weather(latest_trip.destination)
            weather_summary = w_data.get("condition", "Plan ahead")
            temp_val = w_data.get("temp")
        except Exception:
            pass

    return {
        "totalSpending": f"₹{total_spending:,.2f}",
        "currentTrip": latest_trip.destination if latest_trip else "No active trip",
        "tripId": latest_trip.id if latest_trip else None,
        "agentsReady": "4 / 4",
        "status": "ACTIVE" if latest_trip else "NO PLAN",
        "weather": {
            "temp": f"{temp_val}°C" if temp_val is not None else "N/A",
            "summary": weather_summary,
        },
    }


@router.get("/itinerary/latest")
async def get_latest_itinerary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.group import GroupTrip, GroupMember
    trip_result = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
        .group_by(Trip.id)
        .order_by(Trip.created_at.desc())
        .limit(1)
    )
    trip = trip_result.scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="No trip found")

    return {
        "id": trip.id,
        "destination": trip.destination,
        "plan": trip.metadata_json.get("plan_text") if trip.metadata_json else None,
    }


@router.get("/all")
async def get_all_trips(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.group import GroupTrip, GroupMember
    result = await db.execute(
        select(Trip, GroupTrip.id)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
        .group_by(Trip.id)
        .order_by(Trip.created_at.desc())
    )
    trips_data = result.all()
    return [
        {
            "id": t.id,
            "title": t.title,
            "destination": t.destination,
            "date": t.created_at,
            "plan": t.metadata_json.get("plan_text") if t.metadata_json else None,
            "is_group": gid is not None,
            "group_id": gid
        }
        for t, gid in trips_data
    ]


# ──────────────────────────────────────────────────────────────────────────────
# EXPENSES
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/trips/{trip_id}/expenses", response_model=List[ExpenseResponse])
async def get_trip_expenses(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.group import GroupTrip, GroupMember
    # Check access
    trip_check = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    if not trip_check.scalars().first():
         raise HTTPException(status_code=403, detail="Access denied to this trip's financial records.")

    result = await db.execute(
        select(Expense).where(Expense.trip_id == trip_id)
    )
    return result.scalars().all()


@router.post("/trips/{trip_id}/expenses", response_model=ExpenseResponse)
async def add_trip_expense(
    trip_id: str,
    expense_data: ExpenseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.group import GroupTrip, GroupMember
    trip_result = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    if not trip_result.scalars().first():
        raise HTTPException(status_code=404, detail="Trip not found or access denied")

    try:
        expense_date = datetime.fromisoformat(expense_data.date) if expense_data.date else datetime.utcnow()
    except Exception:
        expense_date = datetime.utcnow()

    new_expense = Expense(
        trip_id=trip_id,
        user_id=current_user.id,
        category=expense_data.category or "General",
        amount=expense_data.amount,
        currency=expense_data.currency,
        description=expense_data.description,
        expense_date=expense_date,
        converted_amount=expense_data.amount,
        base_currency=expense_data.currency,
    )
    db.add(new_expense)
    await db.commit()
    await db.refresh(new_expense)
    return new_expense


@router.delete("/trips/{trip_id}/expenses/{expense_id}")
async def delete_trip_expense(
    trip_id: str,
    expense_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Expense).where(
            Expense.id == expense_id,
            Expense.trip_id == trip_id
        )
    )
    expense = result.scalar_one_or_none()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    # Only owner or admin of group can delete? For now, only the one who created it.
    if expense.user_id != current_user.id:
         # Check if group admin
         from ..models.group import GroupTrip, GroupMember
         adm_check = await db.execute(
             select(GroupMember)
             .join(GroupTrip, GroupMember.group_id == GroupTrip.id)
             .where(GroupTrip.trip_id == trip_id, GroupMember.user_id == current_user.id, GroupMember.role == "admin")
         )
         if not adm_check.scalar_one_or_none():
              raise HTTPException(status_code=403, detail="Unauthorized to purge this transaction node.")

    await db.delete(expense)
    await db.commit()
    return {"message": "Expense deleted successfully"}


@router.post("/trips/{trip_id}/log-expense-nl")
async def log_expense_natural_language(
    trip_id: str,
    payload: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    text_input = payload.get("text")
    if not text_input:
        raise HTTPException(status_code=400, detail="Text required")

    try:
        parsed = await expense_service.parse_expense_natural_language(text_input)
        if not parsed:
            raise HTTPException(status_code=400, detail="Could not parse expense from text")
        expense = await expense_service.log_expense(db, current_user.id, trip_id, parsed)
        return expense
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Agentic logging error: {exc}")


@router.get("/trips/{trip_id}/analytics")
async def get_trip_analytics(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Access check
    from ..models.group import GroupTrip, GroupMember
    trip_check = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    if not trip_check.scalars().first():
        raise HTTPException(status_code=404, detail="Trip not found or access denied")

    try:
        return await expense_service.get_analytics(db, trip_id)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Analytics error: {exc}")


@router.get("/trips/{trip_id}/export-expenses")
async def export_trip_expenses(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        pdf_buffer = await expense_service.generate_pdf_report(db, trip_id)
        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=SmartTrip_Report_{trip_id}.pdf"},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Export error: {exc}")


@router.patch("/trips/{trip_id}/budget")
async def update_trip_budget(
    trip_id: str,
    payload: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    budget = payload.get("budget")
    if budget is None:
        raise HTTPException(status_code=400, detail="Budget required")

    from ..models.group import GroupTrip, GroupMember
    result = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    trip = result.scalar_one_or_none()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    trip.budget_total = float(budget)
    await db.commit()
    return {"status": "success", "budget": trip.budget_total}


# ──────────────────────────────────────────────────────────────────────────────
# PACKING LIST
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/trips/{trip_id}/generate-checklist")
async def generate_trip_checklist(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Access check
    trip_check = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    trip = trip_check.scalars().first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    weather_data = {}
    try:
        weather_data = await weather_service.get_weather(trip.destination)
    except Exception:
        pass

    trip_prefs = (trip.metadata_json or {}).get("prefs") or {
        "destination": trip.destination,
        "startDate": trip.start_date.isoformat(),
        "endDate": trip.end_date.isoformat(),
    }

    try:
        packing_data = ai_agent_service.generate_packing_list(trip_prefs, weather_data)

        new_list = PackingList(
            trip_id=trip_id,
            user_id=current_user.id,
            name=f"Smart Packing List — {trip.destination}",
            items=packing_data.get("categories", []),
            ai_generated=True,
        )
        db.add(new_list)
        await db.commit()
        await db.refresh(new_list)

        return packing_data
    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"AI Agent error: {exc}")


@router.get("/trips/{trip_id}/packing-list")
async def get_trip_packing_list(
    trip_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.group import GroupTrip, GroupMember
    # Check if user has access to this trip
    trip_check = await db.execute(
        select(Trip)
        .outerjoin(GroupTrip, Trip.id == GroupTrip.trip_id)
        .outerjoin(GroupMember, GroupTrip.id == GroupMember.group_id)
        .where(Trip.id == trip_id)
        .where((Trip.user_id == current_user.id) | (GroupMember.user_id == current_user.id))
    )
    if not trip_check.scalars().first():
         raise HTTPException(status_code=404, detail="Trip not found or access denied")

    result = await db.execute(
        select(PackingList)
        .where(PackingList.trip_id == trip_id)
        .order_by(PackingList.created_at.desc())
        .limit(1)
    )
    latest = result.scalar_one_or_none()
    if not latest:
        return {"categories": []}
    return {"categories": latest.items}


# ──────────────────────────────────────────────────────────────────────────────
# PLAN LOGS
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/plan-logs")
async def get_plan_logs():
    return {"logs": ai_agent_service.get_live_logs()}


@router.websocket("/plan-logs/ws")
async def websocket_plan_logs(websocket: WebSocket):
    await websocket.accept()
    q: asyncio.Queue = asyncio.Queue()
    ai_agent_service.register_log_queue(q)
    try:
        for log in ai_agent_service.get_live_logs():
            await websocket.send_json({"type": "log", "content": log})
        while True:
            log = await q.get()
            await websocket.send_json({"type": "log", "content": log})
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        print(f"[plan-logs-ws] Error: {exc}")
    finally:
        ai_agent_service.deregister_log_queue(q)


@router.get("/weather")
async def get_weather(location: str):
    if not location:
        raise HTTPException(status_code=400, detail="Location required")
    return await weather_service.get_weather(location)

@router.post("/suggest-checklist-items")
async def suggest_checklist_items(payload: dict, current_user: User = Depends(get_current_user)):
    category = payload.get("category")
    existing = payload.get("existing", [])
    
    prompt = f"You are a travel packing assistant. Suggest 6 packing items for the \"{category}\" category. Existing items: {', '.join(existing) if existing else 'none'}. Return ONLY a JSON array of strings, no markdown. Example: [\"Item one\",\"Item two\"]"
    
    try:
        # Using the mistral client already available in the router context
        res = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[{"role": "user", "content": prompt}]
        )
        content = res.choices[0].message.content or "[]"
        clean = content.replace("```json", "").replace("```", "").strip()
        return json.loads(clean)
    except Exception as e:
        print(f"Suggestion error: {e}")
        return ["Essential Item 1", "Essential Item 2"] # Fallback