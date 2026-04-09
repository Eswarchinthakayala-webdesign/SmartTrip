from typing import Annotated, TypedDict, List
import os
from langgraph.graph import StateGraph, START, END
from langchain_mistralai import ChatMistralAI
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from ..config import settings

class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], "Conversation history"]
    context: dict

llm = ChatMistralAI(model="mistral-large-latest", mistral_api_key=settings.MISTRAL_API_KEY)

def assistant(state: AgentState):
    messages = state["messages"]
    system_msg = SystemMessage(content="You are SmartTrip AI, a master travel concierge. You provide helpful, accurate, and safe travel advice.")
    response = llm.invoke(messages)
    return {"messages": [response]}

workflow = StateGraph(AgentState)
workflow.add_node("assistant", assistant)
workflow.add_edge(START, "assistant")
workflow.add_edge("assistant", END)

chat_agent = workflow.compile()

async def run_chat_agent_with_context(user_input: str, context_str: str, history: List[BaseMessage] = []):
    system_content = "You are SmartTrip AI. "
    if context_str:
        system_content += f"\n\nContext:\n{context_str}"
    
    messages = [SystemMessage(content=system_content)] + history + [HumanMessage(content=user_input)]
    
    async for event in chat_agent.astream({"messages": messages}):
        yield event
