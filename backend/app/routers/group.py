from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, text
from typing import List, Optional, Dict
import json
import random
import string
from datetime import datetime

from ..database import get_db, SessionLocal
from ..models.user import User
from ..models.trip import Trip, Activity
from ..models.group import GroupTrip, GroupMember, ActivityVote, ItineraryComment, GroupTask
from ..models.expense import Expense, ExpenseSplit
from ..dependencies import get_current_user, get_current_user_ws
from pydantic import BaseModel

router = APIRouter(prefix="/api/groups", tags=["groups"])

@router.get("/health")
async def health():
    return {"status": "ok", "module": "groups"}

# --- Schemas ---
class CreateGroupRequest(BaseModel):
    trip_id: str
    name: str

class JoinGroupRequest(BaseModel):
    invite_code: str

class GroupExpenseRequest(BaseModel):
    group_id: str
    trip_id: str
    description: str
    amount: float
    currency: str = "INR"
    category: str = "General"
    split_type: str = "equal" # equal, manual
    splits: List[Dict] # [{"user_id": "...", "amount": 100}]

class VoteRequest(BaseModel):
    group_id: str
    activity_id: str
    vote: int # 1 or -1

class CommentRequest(BaseModel):
    group_id: str
    activity_id: str
    content: str

# --- WebSocket Connection Manager for Location Sharing ---
class LocationManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, group_id: str):
        await websocket.accept()
        if group_id not in self.active_connections:
            self.active_connections[group_id] = []
        self.active_connections[group_id].append(websocket)

    def disconnect(self, websocket: WebSocket, group_id: str):
        if group_id in self.active_connections:
            self.active_connections[group_id].remove(websocket)

    async def broadcast(self, message: dict, group_id: str):
        if group_id in self.active_connections:
            for connection in self.active_connections[group_id]:
                await connection.send_json(message)

manager = LocationManager()

# --- Helpers ---
def generate_invite_code(length=6):
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

# --- Endpoints ---

@router.post("/create")
async def create_group(req: CreateGroupRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 1. Verify trip exists
    res = await db.execute(select(Trip).where(Trip.id == req.trip_id))
    trip = res.scalar_one_or_none()
    if not trip: raise HTTPException(status_code=404, detail="Trip not found in database")
    
    if trip.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the trip owner can initialize an expedition group.")

    # 2. Create Group
    invite_code = generate_invite_code()
    group = GroupTrip(
        trip_id=req.trip_id,
        created_by=current_user.id,
        name=req.name,
        invite_code=invite_code,
        settings={"currency": "INR"}
    )
    db.add(group)
    await db.commit()
    await db.refresh(group)

    # 3. Add creator as admin member
    member = GroupMember(
        group_id=group.id,
        user_id=current_user.id,
        role="admin"
    )
    db.add(member)
    await db.commit()

    return {"status": "success", "group_id": group.id, "invite_code": invite_code}

@router.post("/join")
async def join_group(req: JoinGroupRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    res = await db.execute(select(GroupTrip).where(GroupTrip.invite_code == req.invite_code))
    group = res.scalar_one_or_none()
    if not group: raise HTTPException(status_code=404, detail="Invalid invite code")

    # Check if already a member
    mem_res = await db.execute(select(GroupMember).where(GroupMember.group_id == group.id, GroupMember.user_id == current_user.id))
    if mem_res.scalar_one_or_none():
        return {"status": "already_member", "group_id": group.id, "trip_id": group.trip_id}

    member = GroupMember(group_id=group.id, user_id=current_user.id, role="member")
    db.add(member)
    await db.commit()
    return {"status": "success", "group_id": group.id, "trip_id": group.trip_id}

@router.get("/info/{trip_id}")
async def get_group_info(trip_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    res = await db.execute(select(GroupTrip).where(GroupTrip.trip_id == trip_id))
    group = res.scalar_one_or_none()
    if not group: return {"is_group": False}

    # Fetch members with user details
    mem_res = await db.execute(
        select(GroupMember, User).join(User, GroupMember.user_id == User.id).where(GroupMember.group_id == group.id)
    )
    members = []
    for m, u in mem_res.all():
        members.append({
            "id": u.id,
            "name": u.full_name or "Traveler",
            "email": u.email,
            "role": m.role,
            "lat": m.last_known_lat,
            "lng": m.last_known_lng,
            "lastActive": m.last_location_at.isoformat() if m.last_location_at else "Never"
        })

    return {
        "is_group": True,
        "group_id": group.id,
        "name": group.name,
        "invite_code": group.invite_code,
        "members": members
    }

@router.get("/my-groups")
async def get_my_groups(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Fetch groups where user is a member
    res = await db.execute(
        select(GroupTrip, Trip.destination, Trip.start_date)
        .join(GroupMember, GroupTrip.id == GroupMember.group_id)
        .join(Trip, GroupTrip.trip_id == Trip.id)
        .where(GroupMember.user_id == current_user.id)
    )
    groups = []
    for g, dest, start in res.all():
        groups.append({
            "id": g.id,
            "trip_id": g.trip_id,
            "name": g.name,
            "destination": dest,
            "start_date": start.isoformat() if start else None
        })
    return groups

@router.get("/trip-activities/{trip_id}")
async def get_trip_activities(trip_id: str, db: AsyncSession = Depends(get_db)):
    from ..models.trip import ItineraryDay, Activity
    from ..models.group import ActivityVote
    res = await db.execute(
        select(Activity, ItineraryDay.day_number)
        .join(ItineraryDay, Activity.day_id == ItineraryDay.id)
        .where(ItineraryDay.trip_id == trip_id)
        .order_by(ItineraryDay.day_number.asc(), Activity.start_time.asc())
    )
    activities = []
    for act, day_num in res.all():
        # Get votes for this activity
        v_res = await db.execute(select(ActivityVote).where(ActivityVote.activity_id == act.id))
        votes_list = v_res.scalars().all()
        up = sum(1 for v in votes_list if v.vote == 1)
        down = sum(1 for v in votes_list if v.vote == -1)
        
        activities.append({
            "id": act.id,
            "title": act.title,
            "day_number": day_num,
            "start_time": act.start_time,
            "votes": {"up": up, "down": down}
        })
    return activities

@router.get("/expenses-list/{trip_id}")
async def get_group_expenses(trip_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(Expense, User.full_name)
        .join(User, Expense.user_id == User.id)
        .where(Expense.trip_id == trip_id, Expense.is_shared == True)
        .order_by(Expense.expense_date.desc())
    )
    expenses = []
    for exp, payer_name in res.all():
        expenses.append({
            "id": exp.id,
            "description": exp.description,
            "amount": exp.amount,
            "payer": payer_name or "Unknown",
            "date": exp.expense_date.strftime("%Y-%m-%d")
        })
    return expenses

@router.post("/expense")
async def add_group_expense(req: GroupExpenseRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 1. Create Base Expense
    expense = Expense(
        trip_id=req.trip_id,
        user_id=current_user.id,
        amount=req.amount,
        currency=req.currency,
        description=req.description,
        category=req.category,
        is_shared=True,
        expense_date=datetime.utcnow()
    )
    db.add(expense)
    await db.commit()
    await db.refresh(expense)

    # 2. Add Splits
    for s in req.splits:
        split = ExpenseSplit(
            expense_id=expense.id,
            user_id=s["user_id"],
            amount=s["amount"]
        )
        db.add(split)
    
    await db.commit()
    return {"status": "success", "expense_id": expense.id}

@router.post("/vote")
async def vote_activity(req: VoteRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Remove old vote if exists
    await db.execute(
        text("DELETE FROM activity_votes WHERE activity_id = :aid AND user_id = :uid"),
        {"aid": req.activity_id, "uid": current_user.id}
    )
    
    vote = ActivityVote(
        group_id=req.group_id,
        activity_id=req.activity_id,
        user_id=current_user.id,
        vote=req.vote
    )
    db.add(vote)
    await db.commit()
    return {"status": "success"}

@router.get("/activity-stats/{activity_id}")
async def get_activity_stats(activity_id: str, db: AsyncSession = Depends(get_db)):
    # Votes
    v_res = await db.execute(select(ActivityVote).where(ActivityVote.activity_id == activity_id))
    votes_list = v_res.scalars().all()
    up = sum(1 for v in votes_list if v.vote == 1)
    down = sum(1 for v in votes_list if v.vote == -1)

    # Comments
    c_res = await db.execute(
        select(ItineraryComment, User).join(User, ItineraryComment.user_id == User.id)
        .where(ItineraryComment.activity_id == activity_id)
        .order_by(ItineraryComment.created_at.asc())
    )
    comments = []
    for c, u in c_res.all():
        comments.append({
            "id": c.id,
            "user": u.full_name or "Traveler",
            "content": c.content,
            "date": c.created_at
        })

    return {
        "upvotes": up,
        "downvotes": down,
        "comments": comments
    }

@router.post("/comment")
async def add_comment(req: CommentRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    comment = ItineraryComment(
        group_id=req.group_id,
        activity_id=req.activity_id,
        user_id=current_user.id,
        content=req.content
    )
    db.add(comment)
    await db.commit()
    return {"status": "success"}

# --- WebSocket for Real-time Location Sharing ---
@router.websocket("/ws/location/{group_id}")
async def websocket_location(websocket: WebSocket, group_id: str):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # In a real app, use jwt.decode here. For simplicity, we assume token is valid or handled by middleware if available
    # But FastAPI doesn't easily middleware WebSockets. Let's do it manually.
    from jose import jwt, JWTError
    from ..config import settings
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub") or payload.get("id")
    except JWTError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await manager.connect(websocket, group_id)
    try:
        while True:
            data = await websocket.receive_text()
            coords = json.loads(data) # Expect {"lat": float, "lng": float}
            
            # Update DB
            async with SessionLocal() as db:
                await db.execute(
                    update(GroupMember)
                    .where(GroupMember.group_id == group_id, GroupMember.user_id == user_id)
                    .values(last_known_lat=coords["lat"], last_known_lng=coords["lng"], last_location_at=datetime.utcnow())
                )
                await db.commit()

            # Broadcast to others
            await manager.broadcast({
                "type": "location_update",
                "user_id": user_id,
                "lat": coords["lat"],
                "lng": coords["lng"]
            }, group_id)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket, group_id)
    except Exception as e:
        print(f"WS Location Error: {e}")
        manager.disconnect(websocket, group_id)

@router.get("/tasks/{group_id}")
async def get_group_tasks(group_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(GroupTask).where(GroupTask.group_id == group_id).order_by(GroupTask.created_at.desc()))
    tasks = res.scalars().all()
    return tasks

@router.post("/tasks/create")
async def create_group_task(payload: dict, db: AsyncSession = Depends(get_db)):
    new_task = GroupTask(
        group_id=payload["group_id"],
        title=payload["title"],
        priority=payload.get("priority", "med"),
        status="pending"
    )
    db.add(new_task)
    await db.commit()
    await db.refresh(new_task)
    return new_task

@router.patch("/tasks/{task_id}/toggle")
async def toggle_group_task(task_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(GroupTask).where(GroupTask.id == task_id))
    task = res.scalar_one_or_none()
    if not task: raise HTTPException(status_code=404, detail="Task not found")
    
    task.status = "done" if task.status == "pending" else "pending"
    await db.commit()
    return {"status": "success", "new_status": task.status}
@router.get("/chat-history/{group_id}")
async def get_group_chat_history(group_id: str, db: AsyncSession = Depends(get_db)):
    from ..models.group import GroupChatMessage
    res = await db.execute(
        select(GroupChatMessage, User.full_name)
        .join(User, GroupChatMessage.user_id == User.id)
        .where(GroupChatMessage.group_id == group_id)
        .order_by(GroupChatMessage.created_at.asc())
    )
    history = []
    for msg, user_name in res.all():
        history.append({
            "id": msg.id,
            "user_id": msg.user_id,
            "user_name": user_name,
            "content": msg.content,
            "created_at": msg.created_at
        })
    return history

class ChatConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, group_id: str):
        await websocket.accept()
        if group_id not in self.active_connections:
            self.active_connections[group_id] = []
        self.active_connections[group_id].append(websocket)

    def disconnect(self, websocket: WebSocket, group_id: str):
        if group_id in self.active_connections:
            self.active_connections[group_id].remove(websocket)

    async def broadcast(self, message: dict, group_id: str):
        if group_id in self.active_connections:
            for connection in self.active_connections[group_id]:
                await connection.send_text(json.dumps(message))

chat_manager = ChatConnectionManager()

@router.websocket("/ws/chat/{group_id}")
async def group_chat_endpoint(websocket: WebSocket, group_id: str, token: str = None):
    # Auth
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    
    try:
        user_id = await get_current_user_ws(token)
    except:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await chat_manager.connect(websocket, group_id)
    try:
        while True:
            data = await websocket.receive_text()
            msg_data = json.loads(data)
            content = msg_data.get("content")
            
            if not content: continue

            # Save to DB
            async with SessionLocal() as db:
                from ..models.group import GroupChatMessage
                from ..models.user import User
                new_msg = GroupChatMessage(group_id=group_id, user_id=user_id, content=content)
                db.add(new_msg)
                await db.commit()
                await db.refresh(new_msg)
                
                res = await db.execute(select(User.full_name).where(User.id == user_id))
                user_name = res.scalar() or "Unknown"

            # Broadcast
            await chat_manager.broadcast({
                "type": "chat_message",
                "id": new_msg.id,
                "user_id": user_id,
                "user_name": user_name,
                "content": content,
                "created_at": new_msg.created_at.isoformat()
            }, group_id)

    except WebSocketDisconnect:
        chat_manager.disconnect(websocket, group_id)
    except Exception as e:
        print(f"WS Chat Error: {e}")
        chat_manager.disconnect(websocket, group_id)
