import os
import sys
import io
import json
from typing import Dict, Any, List
from crewai import Agent, Task, Crew, Process
from langchain_community.utilities import SerpAPIWrapper
from crewai.tools import tool
from .notification_service import NotificationService

# Ensure UTF-8 for Windows consistency
if sys.platform == "win32":
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')


LIVE_LOGS = []

class CapturingStdout:
    def __init__(self, original_stdout):
        self.stdout = original_stdout
        
    def write(self, buf):
        try:
            self.stdout.write(buf)
        except:
            safe_buf = buf.encode('ascii', 'replace').decode('ascii')
            self.stdout.write(safe_buf)
            
        cleaned_log = buf.strip()
        if cleaned_log and not cleaned_log.startswith("INFO:") and "HTTP/1.1" not in cleaned_log:
            log_for_web = cleaned_log.encode('ascii', 'ignore').decode('ascii').strip()
            if log_for_web:
                LIVE_LOGS.append(log_for_web)
                if len(LIVE_LOGS) > 300:
                    LIVE_LOGS.pop(0)

    def flush(self):
        self.stdout.flush()

# Configure model
llm_model = "mistral/mistral-large-latest"
search = SerpAPIWrapper()

@tool("Search")
def search_tool(query: str) -> str:
    """Useful for searching the internet for travel information, flights, weather, and local attractions."""
    return search.run(query)

class AIAgentService:
    def __init__(self):
        self.planner = Agent(
            role='Lead Travel Planner',
            goal='Create the most optimized and personalized day-wise travel itinerary.',
            backstory='Expert in global travel trends, logistics, and hidden gems. You know how to balance relaxation with adventure.',
            tools=[search_tool],
            llm=llm_model,
            verbose=True
        )
        self.logistics = Agent(
            role='Logistics and Transport Specialist',
            goal='Find the best transport options and estimated costs strictly in INR.',
            backstory='Master of efficiency. You find the cheapest and fastest ways to get around.',
            tools=[search_tool],
            llm=llm_model,
            verbose=True
        )
        self.safety = Agent(
            role='Safety and Weather Scout',
            goal='Provide real-time weather alerts and safety recommendations.',
            backstory='Highly cautious and informed. You monitor weather patterns.',
            tools=[search_tool],
            llm=llm_model,
            verbose=True
        )

    def run_trip_planning_crew(self, preferences: Dict[str, Any]) -> str:
        tasks = [
            Task(
                description=f'Create a day-wise itinerary for {preferences["destination"]} from {preferences["startDate"]} to {preferences["endDate"]}. Interests: {preferences["interests"]}.',
                agent=self.planner,
                expected_output='Detailed day-by-day itinerary.'
            ),
            Task(
                description=f'Calculate estimated costs for transport and stay in {preferences["destination"]} in Indian Rupees (INR).',
                agent=self.logistics,
                expected_output='Cost breakdown in INR.'
            ),
            Task(
                description=f'Safety and weather report for {preferences["destination"]}.',
                agent=self.safety,
                expected_output='Concise weather and safety tips.'
            )
        ]

        crew = Crew(
            agents=[self.planner, self.logistics, self.safety],
            tasks=tasks,
            process=Process.sequential,
            verbose=True
        )

        global LIVE_LOGS
        LIVE_LOGS.clear()
        LIVE_LOGS.append("Initializing Crew Orchestration...")

        old_stdout = sys.stdout
        sys.stdout = CapturingStdout(old_stdout)
        try:
            result = crew.kickoff()
        finally:
            sys.stdout = old_stdout

        return str(result)

ai_agent_service = AIAgentService()
