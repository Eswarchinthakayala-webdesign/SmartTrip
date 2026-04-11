import os
from typing import Annotated, TypedDict, List
from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode
from langchain_mistralai import ChatMistralAI
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from ..config import settings
from langchain_core.tools import tool
from langchain_community.utilities import SerpAPIWrapper
from .weather_service import weather_service
import json
import asyncio
from .expense_service import expense_service
from ..database import get_db
from asgiref.sync import async_to_sync
from langgraph.graph.message import add_messages
from .search_extractor import google_flights_and_extract, web_search_and_extract
from datetime import datetime

class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    context: dict

llm = ChatMistralAI(model="mistral-large-latest", mistral_api_key=settings.MISTRAL_API_KEY, timeout=120)

_search = SerpAPIWrapper()

@tool
def chat_search_tool(query: str) -> str:
    """
    Search the web for general travel information.
    """
    return _search.run(query)

@tool
async def fetch_weather_concierge(location: str) -> str:
    """
    Fetch live weather, temperature, and alerts for a city.
    Useful for providing real-time travel context.
    """
    try:
        data = await weather_service.get_weather(location)
        return json.dumps(data)
    except Exception as e:
        return f"Weather unavailable: {str(e)}"

@tool
async def log_expense_tool(trip_id: str, desc: str, amount: float, user_id: str) -> str:
    """
    Log an expense for a trip directly to the database.
    This gives the user an updated view of their trip budget.
    """
    try:
        from ..database import SessionLocal
        async with SessionLocal() as db:
            ex = await expense_service.create_expense(db, trip_id, user_id, {
                "amount": amount,
                "description": desc,
                "category": "Travel",
                "tag": "AI Logged"
            })
            return f"Logged expense of {amount} for {desc}. Expense ID: {ex.id}"
    except Exception as e:
        return f"Logging error: {str(e)}"

@tool
async def search_flights_tool(origin: str, destination: str, date: str) -> str:
    """
    Search for flights between two cities on a specific date.
    Returns a list of flight options with prices and airlines.
    """
    query = f"cheap flights from {origin} to {destination} on {date} latest price nonstop"
    schema_prompt = '''
    Extract 3 diverse flight options based on the search context. If prices are missing, estimate realistically based on standard fares for this route. 
    Output EXACTLY and ONLY a minified JSON array of objects. Do NOT use markdown code blocks like ```json.
    Each object must have exactly these keys:
    "id": a unique string (e.g. "f1"),
    "airline": airline name,
    "number": flight number,
    "departure": time like "08:30 AM",
    "arrival": time like "11:00 AM",
    "price": integer cost (amount only),
    "currency": string currency code e.g. "INR" or "USD" derived from text
    '''
    json_str = await google_flights_and_extract(origin, destination, date, schema_prompt, llm)
    return f"Found flights. [FLIGHTS:{json_str}]"

@tool
async def search_hotels_tool(location: str, check_in: str, check_out: str) -> str:
    """
    Search for hotels in a location for specific dates.
    Returns a list of hotel options with ratings and prices.
    """
    query = f"best hotels in {location} price per night reviews"
    schema_prompt = '''
    Extract 3 diverse hotel options based on the search context (mix of luxury and budget if possible).
    Output EXACTLY and ONLY a minified JSON array of objects. Do NOT use markdown code blocks.
    Each object must have exactly these keys:
    "id": a unique string (e.g. "h1"),
    "name": hotel name,
    "rating": float between 1.0 and 5.0,
    "price": integer cost per night,
    "currency": string currency code e.g. "INR",
    "image": always use exactly "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=400"
    '''
    json_str = await web_search_and_extract(query, schema_prompt, llm)
    return f"Found hotels in {location}. [HOTELS:{json_str}]"

@tool
async def book_service_tool(item_id: str, item_type: str, trip_id: str, user_id: str) -> str:
    """
    Confirm and book a flight or hotel selected by the user.
    item_type: 'flight' or 'hotel'
    """
    try:
        from .booking_service import booking_service
        from ..database import SessionLocal
        
        # Mock data based on ID
        mock_data = {
            "f1": {"type": "flight", "desc": "IndiGo 6E-532", "cost": 5400},
            "h1": {"type": "hotel", "desc": "The Oberoi", "cost": 12000}
        }.get(item_id, {"type": item_type, "desc": f"ID: {item_id}", "cost": 1000})

        async with SessionLocal() as db:
            booking = await booking_service.create_booking(
                db, user_id, trip_id, 
                booking_type=mock_data["type"],
                provider="SmartTrip Engine",
                booking_data={"item_id": item_id, "description": mock_data["desc"]},
                total_cost=mock_data["cost"]
            )
            return f"Booking Confirmed! {mock_data['desc']} has been reserved. A confirmation email has been sent to your registered address ID: {booking.external_booking_id}"
    except Exception as e:
        return f"Booking failed: {str(e)}"

tools = [chat_search_tool, fetch_weather_concierge, log_expense_tool, search_flights_tool, search_hotels_tool, book_service_tool]
llm_with_tools = llm.bind_tools(tools)

async def assistant(state: AgentState):
    messages = state["messages"]
    response = await llm_with_tools.ainvoke(messages)
    return {"messages": [response]}

def should_continue(state: AgentState):
    messages = state["messages"]
    last_message = messages[-1]
    if hasattr(last_message, "tool_calls") and last_message.tool_calls:
        return "tools"
    return END

workflow = StateGraph(AgentState)
workflow.add_node("assistant", assistant)
workflow.add_node("tools", ToolNode(tools))

workflow.add_edge(START, "assistant")
workflow.add_conditional_edges("assistant", should_continue, ["tools", END])
workflow.add_edge("tools", "assistant")

chat_agent = workflow.compile()

async def run_chat_agent_with_context(user_input: str, context_str: str, history: List[BaseMessage] = [], trip_id: str = None, user_id: str = None):
    system_content = (
        "You are the SmartTrip AI Concierge, an elite, highly exclusive travel architect. "
        "Your tone must be impeccably professional, sophisticated, confident, and warm. You serve high-end clientele who expect flawlessness.\n\n"
        f"Temporal Context: Today's date is {datetime.now().strftime('%A, %B %d, %Y')}. Calculate all travel dates relative to today.\n"
        f"Traveler Identity: User ID: {user_id or 'Unknown'}\n"
        f"Active Trip Context: Trip ID: {trip_id or 'Unknown'}\n\n"
        "CORE CAPABILITIES:\n"
        "1. Web & Weather: Use `chat_search_tool` or `fetch_weather_concierge` to provide hyper-accurate, real-time local intelligence.\n"
        "2. Booking Engine: Use `search_flights_tool` and `search_hotels_tool`. This will automatically embed live interactive booking cards into the UI! If the user says 'book it', use `book_service_tool`.\n"
        "3. Expense Ledger: Use `log_expense_tool` immediately whenever a client mentions spending money on the trip.\n\n"
        "FORMATTING & STYLE RULES (STRICT):\n"
        "- **Exude luxury and calm:** Never use frantic language. Start responses elegantly (e.g., 'Certainly.', 'I have reviewed your request.', 'It would be my pleasure.').\n"
        "- **Flawless Markdown:** Use beautiful heading structures (`###`), bold text for emphasis (`**`), and clean bulletized lists for options.\n"
        "- **Whitespace:** Use clear paragraph breaks. Never send a massive wall of text.\n"
        "- **No AI disclaimers:** Never apologize like a machine. Never say 'As an AI...'. You are their personal Trip Architect.\n"
        "- Ensure any custom tags like `[FLIGHTS:[JSON]]` remain EXACTLY as provided by your tools at the very bottom of your response so the UI systems can build the interactive cards."
    )
    
    if context_str:
        system_content += f"\n\nContext regarding the user's current trip:\n{context_str}"
    
    messages = [SystemMessage(content=system_content)] + history + [HumanMessage(content=user_input)]
    
    async for event in chat_agent.astream({"messages": messages}, stream_mode="values"):
        last_msg = event["messages"][-1]
        
        # Handle Tool Calls (for showing real-time status)
        if hasattr(last_msg, "tool_calls") and last_msg.tool_calls:
            tool_name = last_msg.tool_calls[0]['name']
            status_map = {
                "search_flights_tool": "Searching for the best flight deals...",
                "search_hotels_tool": "Finding premium accommodation...",
                "fetch_weather_concierge": "Analyzing local weather patterns...",
                "log_expense_tool": "Recording your travel expenditure...",
                "book_service_tool": "Processing your reservation...",
                "chat_search_tool": "Scanning the web for travel info..."
            }
            yield {"status": status_map.get(tool_name, "Processing...")}

        # Handle Final Assistant Messages
        if isinstance(last_msg, AIMessage) and not last_msg.tool_calls:
            if last_msg.content:
                yield {"assistant": {"messages": [last_msg]}}
