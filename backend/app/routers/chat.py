from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
import json
import asyncio
from datetime import datetime
from jose import jwt, JWTError

from ..database import SessionLocal, get_db
from ..config import settings
from ..models.chat import ChatSession, ChatMessage
from ..models.trip import Trip, TripPlanningSession
from ..models.user import User
from ..dependencies import get_current_user
from ..services.chat_agent import run_chat_agent_with_context, HumanMessage, AIMessage

router = APIRouter(prefix="/api/chat", tags=["chat"])

# In-memory history cache for active sessions (temporary)
chat_histories = {}

@router.websocket("/ws")
async def websocket_chat(websocket: WebSocket):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub") or payload.get("id")
    except JWTError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Get or create specific session
    session_id = websocket.query_params.get("session_id")
    
    await websocket.accept()
    
    async with SessionLocal() as db:
        # Get latest trip for context
        trip_result = await db.execute(
            select(Trip).where(Trip.user_id == user_id).order_by(Trip.created_at.desc()).limit(1)
        )
        latest_trip = trip_result.scalar_one_or_none()
        
        # Check both ChatSession and TripPlanningSession
        session = None
        is_planning_session = False
        is_journey_session = False
        
        if session_id:
            # Try ChatSession
            cs_result = await db.execute(
                select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == user_id)
            )
            session = cs_result.scalar_one_or_none()
            
            if not session:
                # Try TripPlanningSession
                ps_result = await db.execute(
                    select(TripPlanningSession).where(TripPlanningSession.id == session_id, TripPlanningSession.user_id == user_id)
                )
                session = ps_result.scalar_one_or_none()
                if session:
                    is_planning_session = True
                else:
                    # Try Trip table itself - but map it to a ChatSession for data integrity
                    t_result = await db.execute(
                        select(Trip).where(Trip.id == session_id, Trip.user_id == user_id)
                    )
                    trip_obj = t_result.scalar_one_or_none()
                    if trip_obj:
                        # Find existing ChatSession for this trip
                        cs_exists = await db.execute(
                             select(ChatSession).where(ChatSession.trip_id == trip_obj.id)
                        )
                        session = cs_exists.scalar_one_or_none()
                        
                        if not session:
                            # Create a new chat session linked to this trip
                            session = ChatSession(
                                user_id=user_id,
                                trip_id=trip_obj.id,
                                title=f"Journey: {trip_obj.destination}",
                                model_used="mistral-large-latest"
                            )
                            db.add(session)
                            await db.commit()
                            await db.refresh(session)
                        
                        # Now 'session' is a valid ChatSession object and session_id will be correct
                        is_journey_session = True 

        if not session:
            # Fallback to latest chat or create one
            session_result = await db.execute(
                select(ChatSession)
                .where(ChatSession.user_id == user_id)
                .order_by(ChatSession.last_message_at.desc())
                .limit(1)
            )
            session = session_result.scalar_one_or_none()
            
            if not session:
                session = ChatSession(
                    user_id=user_id,
                    trip_id=latest_trip.id if latest_trip else None,
                    title="Travel Concierge",
                    model_used="mistral-large-latest"
                )
                db.add(session)
                await db.commit()
                await db.refresh(session)
        
        session_id = session.id
        
        # Load history based on type
        if is_planning_session:
            from ..models.trip import TripPlanningMessage
            msg_result = await db.execute(
                select(TripPlanningMessage).where(TripPlanningMessage.session_id == session_id).order_by(TripPlanningMessage.created_at.asc())
            )
            db_messages = msg_result.scalars().all()
        elif is_journey_session:
            # Create a synthetic history from the trip details by fetching the linked trip
            trip_res = await db.execute(select(Trip).where(Trip.id == session.trip_id))
            trip_obj = trip_res.scalar_one_or_none()
            plan_text = trip_obj.metadata_json.get('plan_text', 'No plan details available.') if trip_obj and trip_obj.metadata_json else 'No details.'
            
            # Also load any actual chat messages after the synthetic one
            msg_result = await db.execute(
                select(ChatMessage).where(ChatMessage.session_id == session_id).order_by(ChatMessage.created_at.asc())
            )
            chat_msgs = msg_result.scalars().all()
            
            db_messages = [
                type('obj', (object,), {'role': 'assistant', 'content': f"Here is your finalized journey for {trip_obj.destination if trip_obj else 'your trip'}:\n\n{plan_text[:1000]}..."})
            ] + list(chat_msgs)
        else:
            msg_result = await db.execute(
                select(ChatMessage).where(ChatMessage.session_id == session_id).order_by(ChatMessage.created_at.asc())
            )
            db_messages = msg_result.scalars().all()
        
        history = []
        frontend_history = []
        for m in db_messages:
            role = "user" if m.role == "user" else "assistant"
            frontend_history.append({"role": role, "content": m.content})
            if m.role == "user":
                history.append(HumanMessage(content=m.content))
            else:
                history.append(AIMessage(content=m.content))

        await websocket.send_json({"type": "history", "messages": frontend_history})

    try:
        while True:
            data = await websocket.receive_text()
            msg_data = json.loads(data)
            user_msg = msg_data.get("message", "")
            
            async with SessionLocal() as db:
                if is_planning_session:
                    from ..models.trip import TripPlanningMessage
                    db.add(TripPlanningMessage(session_id=session_id, role="user", content=user_msg))
                else:
                    db.add(ChatMessage(session_id=session_id, role="user", content=user_msg))
                await db.commit()
            
            await websocket.send_json({"type": "start"})
            
            context_str = ""
            if latest_trip:
                context_str = f"Destination: {latest_trip.destination}\nPlan: {latest_trip.metadata_json.get('plan_text', '')[:2000]}"

            full_res = ""
            async for event in run_chat_agent_with_context(
                user_msg, 
                context_str, 
                history, 
                trip_id=latest_trip.id if latest_trip else None,
                user_id=user_id
            ):
                if "status" in event:
                    await websocket.send_json({"type": "status", "content": event["status"]})
                
                if "assistant" in event:
                    token_text = event["assistant"]["messages"][-1].content
                    full_res = token_text
                    # Simulating streaming for smoother UI
                    for char_chunk in [token_text[i:i+4] for i in range(0, len(token_text), 4)]:
                        await websocket.send_json({"type": "token", "content": char_chunk})
                        await asyncio.sleep(0.01)

            history.append(HumanMessage(content=user_msg))
            history.append(AIMessage(content=full_res))
            
            async with SessionLocal() as db:
                if is_planning_session:
                    from ..models.trip import TripPlanningMessage
                    db.add(TripPlanningMessage(session_id=session_id, role="assistant", content=full_res))
                else:
                    db.add(ChatMessage(session_id=session_id, role="assistant", content=full_res))
                    await db.execute(
                        text("UPDATE chat_sessions SET last_message_at = :now WHERE id = :sid"),
                        {"now": datetime.utcnow(), "sid": session_id}
                    )
                await db.commit()

            await websocket.send_json({"type": "end", "full_response": full_res})
            
    except WebSocketDisconnect:
        pass
    except Exception as e:
        error_msg = str(e)
        if "getaddrinfo failed" in error_msg or "ConnectError" in error_msg:
            error_msg = "Network Error: AI service is unreachable. Please check your internet connection."
        await websocket.send_json({"type": "error", "content": error_msg})

@router.get("/sessions")
async def get_chat_sessions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Fetch general chat sessions
    chat_result = await db.execute(
        select(ChatSession)
        .where(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.last_message_at.desc())
    )
    chat_sessions = chat_result.scalars().all()
    
    # 2. Fetch planning sessions
    plan_result = await db.execute(
        select(TripPlanningSession)
        .where(TripPlanningSession.user_id == current_user.id)
        .order_by(TripPlanningSession.created_at.desc())
    )
    plan_sessions = plan_result.scalars().all()
    
    # 3. Fetch completed Trips
    trip_result = await db.execute(
        select(Trip)
        .where(Trip.user_id == current_user.id)
        .order_by(Trip.created_at.desc())
    )
    completed_trips = trip_result.scalars().all()
    
    # 4. Combine and format
    combined = []
    seen_trip_ids = set()

    for s in chat_sessions:
        combined.append({
            "id": s.id,
            "title": s.title or "General Chat",
            "type": "chat",
            "date": s.last_message_at
        })
        if s.trip_id: seen_trip_ids.add(s.trip_id)
    
    for s in plan_sessions:
        dest = s.collected_data.get('destination', 'New Trip') if s.collected_data else "New Trip"
        combined.append({
            "id": s.id,
            "title": f"Plan: {dest}",
            "type": "plan",
            "date": s.created_at
        })
        if s.trip_id: seen_trip_ids.add(s.trip_id)

    for t in completed_trips:
        if t.id not in seen_trip_ids:
            combined.append({
                "id": t.id,
                "title": f"Journey: {t.destination}",
                "type": "trip",
                "date": t.created_at
            })
        
    combined.sort(key=lambda x: x['date'], reverse=True)
    return combined
