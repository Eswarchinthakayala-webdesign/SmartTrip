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
from ..models.trip import Trip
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
        user_id = payload.get("sub")
    except JWTError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await websocket.accept()
    
    async with SessionLocal() as db:
        # Get latest trip for context
        trip_result = await db.execute(
            select(Trip).where(Trip.user_id == user_id).order_by(Trip.created_at.desc()).limit(1)
        )
        latest_trip = trip_result.scalar_one_or_none()
        
        # Get or create session
        session_result = await db.execute(
            select(ChatSession).where(ChatSession.user_id == user_id).order_by(ChatSession.last_message_at.desc()).limit(1)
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
        
        # Load history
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
                db.add(ChatMessage(session_id=session_id, role="user", content=user_msg))
                await db.commit()
            
            await websocket.send_json({"type": "start"})
            
            context_str = ""
            if latest_trip:
                context_str = f"Destination: {latest_trip.destination}\nPlan: {latest_trip.metadata_json.get('plan_text', '')[:2000]}"

            full_res = ""
            async for event in run_chat_agent_with_context(user_msg, context_str, history):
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
        await websocket.send_json({"type": "error", "content": str(e)})

@router.get("/sessions")
async def get_chat_sessions(db: AsyncSession = Depends(get_db)):
    # This would normally use current_user but keeping it simple for now
    result = await db.execute(select(ChatSession).order_by(ChatSession.last_message_at.desc()))
    return result.scalars().all()
