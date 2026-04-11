"""
ai_agent_service.py
====================
Professional-grade agentic travel planning orchestration.

Architecture:
  - AgentOrchestrator  : stateful crew runner with retry + goal-validation loop
  - TaskResult         : typed data-transfer object between agents
  - LiveLogBroadcaster : thread-safe, async-safe structured log pipeline
  - CapturingStdout    : low-level stdout interceptor (ANSI-stripped)

Flow:
  Input preferences
      │
      ▼
  [Planner Agent]   ──► TaskResult(itinerary)
      │
      ▼
  [Logistics Agent] ──► TaskResult(budget_breakdown)   (context-aware of itinerary)
      │
      ▼
  [Safety Agent]    ──► TaskResult(safety_report)      (context-aware of itinerary)
      │
      ▼
  [Editor Agent]    ──► TaskResult(final_document)
      │
      ▼
  GoalValidator      ──► pass → return  |  fail → retry editor (up to MAX_EDIT_RETRIES)
"""

from __future__ import annotations

import asyncio
import io
import json
import logging
import os
import re
import sys
import time
from dataclasses import dataclass, field
from enum import Enum, auto
from typing import Any, Callable, Dict, List, Optional

from crewai import Agent, Crew, Process, Task
from crewai.tools import tool
from langchain_community.utilities import SerpAPIWrapper

from .notification_service import NotificationService
from .weather_service import weather_service

# ──────────────────────────────────────────────
# Platform: ensure UTF-8 on Windows
# ──────────────────────────────────────────────
if sys.platform == "win32":
    try:
        if hasattr(sys.stdout, "reconfigure"):
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        if hasattr(sys.stderr, "reconfigure"):
            sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    os.environ["PYTHONIOENCODING"] = "utf-8"

# ──────────────────────────────────────────────
# Constants
# ──────────────────────────────────────────────
LLM_MODEL = "mistral/mistral-large-latest"
MAX_AGENT_RETRIES = 2          # per-agent retry attempts on failure
MAX_EDIT_RETRIES = 2           # re-runs of the editor if goal validation fails
MIN_FINAL_DOC_LENGTH = 1500    # characters — minimum for a "complete" document
LOG_BUFFER_SIZE = 500
ANSI_ESCAPE = re.compile(r"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])")

# Required sections the final document must contain
REQUIRED_SECTIONS = [
    "day",
    "budget",
    "weather",
    "safety",
    "itinerary",
]

# ──────────────────────────────────────────────
# Logging setup
# ──────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s – %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("AIAgentService")


# ──────────────────────────────────────────────
# Data Transfer Objects
# ──────────────────────────────────────────────
class AgentStatus(Enum):
    PENDING = auto()
    RUNNING = auto()
    SUCCESS = auto()
    FAILED = auto()
    RETRYING = auto()


@dataclass
class TaskResult:
    """Typed output produced by a single agent."""
    agent_role: str
    content: str
    status: AgentStatus = AgentStatus.SUCCESS
    attempts: int = 1
    duration_seconds: float = 0.0
    error: Optional[str] = None

    def is_usable(self) -> bool:
        return self.status == AgentStatus.SUCCESS and len(self.content.strip()) > 100


@dataclass
class OrchestrationState:
    """Tracks the end-to-end run state."""
    preferences: Dict[str, Any]
    results: Dict[str, TaskResult] = field(default_factory=dict)
    final_document: Optional[str] = None
    total_duration: float = 0.0
    goal_achieved: bool = False
    validation_failures: List[str] = field(default_factory=list)


# ──────────────────────────────────────────────
# Live Log Broadcaster
# ──────────────────────────────────────────────
class LiveLogBroadcaster:
    """
    Thread-safe structured log broadcaster.

    Maintains an in-memory circular buffer of recent log entries
    and fans out to all registered asyncio Queues (websocket consumers).
    """

    LEVELS = {"INFO": "ℹ️", "AGENT": "🤖", "WARN": "⚠️", "ERROR": "❌", "DONE": "✅"}

    def __init__(self, buffer_size: int = LOG_BUFFER_SIZE):
        self._buffer: List[str] = []
        self._buffer_size = buffer_size
        self._queues: set = set()
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    # ── Queue management ──────────────────────
    def register_queue(self, q: asyncio.Queue) -> None:
        self._queues.add(q)

    def deregister_queue(self, q: asyncio.Queue) -> None:
        self._queues.discard(q)

    def get_buffer(self) -> List[str]:
        return list(self._buffer)

    def clear(self) -> None:
        self._buffer.clear()

    # ── Emit ──────────────────────────────────
    def emit(self, message: str, level: str = "INFO") -> None:
        icon = self.LEVELS.get(level, "•")
        entry = f"{icon} {message}"
        self._buffer.append(entry)
        if len(self._buffer) > self._buffer_size:
            self._buffer.pop(0)
        self._broadcast(entry)

    def agent_start(self, role: str) -> None:
        self.emit(f"[{role}] Starting task…", "AGENT")

    def agent_done(self, role: str, duration: float) -> None:
        self.emit(f"[{role}] Completed in {duration:.1f}s", "DONE")

    def agent_retry(self, role: str, attempt: int) -> None:
        self.emit(f"[{role}] Retrying (attempt {attempt})…", "WARN")

    def agent_failed(self, role: str, error: str) -> None:
        self.emit(f"[{role}] Failed – {error[:120]}", "ERROR")

    # ── Internal broadcast ────────────────────
    def _broadcast(self, entry: str) -> None:
        if not self._queues:
            return
        try:
            loop = asyncio.get_event_loop()
        except RuntimeError:
            return
        for q in list(self._queues):
            try:
                loop.call_soon_threadsafe(q.put_nowait, entry)
            except Exception:
                pass


# ──────────────────────────────────────────────
# Stdout Interceptor
# ──────────────────────────────────────────────
class CapturingStdout:
    """
    Wraps sys.stdout to intercept CrewAI's verbose logs.
    Strips ANSI codes, filters noise, and feeds meaningful
    lines to the LiveLogBroadcaster.
    """

    # Patterns that represent internal / noisy CrewAI logs we don't surface
    _NOISE_PATTERNS = re.compile(
        r"(INFO:|HTTP/1\.|urllib3|httpx|openai\._|LiteLLM)", re.IGNORECASE
    )

    def __init__(self, original: io.TextIOWrapper, broadcaster: LiveLogBroadcaster):
        self._original = original
        self._broadcaster = broadcaster

    def write(self, buf: str) -> None:
        try:
            self._original.write(buf)
        except Exception:
            self._original.write(buf.encode("ascii", "replace").decode("ascii"))

        cleaned = ANSI_ESCAPE.sub("", buf).strip()
        if not cleaned or len(cleaned) < 4:
            return
        if self._NOISE_PATTERNS.search(cleaned):
            return
        # Drop massive JSON blobs
        if len(cleaned) > 500 and ("{" in cleaned or "[" in cleaned):
            return

        safe = cleaned.encode("ascii", "ignore").decode("ascii").strip()
        if safe:
            self._broadcaster.emit(safe, "AGENT")

    def flush(self) -> None:
        self._original.flush()

    def isatty(self) -> bool:
        return False


# ──────────────────────────────────────────────
# Goal Validator
# ──────────────────────────────────────────────
class GoalValidator:
    """
    Validates whether the final document meets the trip-planning goal.
    Returns (passed: bool, failures: list[str]).
    """

    @staticmethod
    def validate(document: str) -> tuple[bool, List[str]]:
        failures: List[str] = []
        doc_lower = document.lower()

        if len(document) < MIN_FINAL_DOC_LENGTH:
            failures.append(
                f"Document too short ({len(document)} chars, need {MIN_FINAL_DOC_LENGTH})"
            )

        for section in REQUIRED_SECTIONS:
            if section not in doc_lower:
                failures.append(f"Missing required section: '{section}'")

        # Must contain at least one markdown heading
        if not re.search(r"^#{1,3}\s", document, re.MULTILINE):
            failures.append("No markdown headings found – document may be unformatted")

        return len(failures) == 0, failures


# ──────────────────────────────────────────────
# Search Tool
# ──────────────────────────────────────────────
_search = SerpAPIWrapper()


@tool("Search")
def search_tool(query: str) -> str:
    """Search the internet for travel info, flights, weather, and local attractions."""
    return _search.run(query)


# ──────────────────────────────────────────────
# Tools
# ──────────────────────────────────────────────
@tool("fetch_weather")
def fetch_weather_tool(location: str):
    """
    Fetches real-time weather and forecast for a given location.
    Returns temperature, conditions, humidity, waves, and safety alerts.
    """
    # Note: agents run in threads, so we use a sync-like await pattern if needed, 
    # but here we'll just run it via asyncio.run for simplicity within the tool.
    try:
        data = asyncio.run(weather_service.get_weather(location))
        return json.dumps(data)
    except Exception as e:
        return f"Error fetching weather: {str(e)}"


# ──────────────────────────────────────────────
# Agent Definitions
# ──────────────────────────────────────────────
def _build_agents() -> Dict[str, Agent]:
    agents = {
        "planner": Agent(
            role="Lead Travel Planner",
            goal=(
                "Produce the most optimized, richly detailed day-wise travel itinerary "
                "with exact place names, opening hours, timings, and curated tips."
            ),
            backstory=(
                "15-year veteran of luxury and budget travel planning. You balance relaxation "
                "with adventure, local food culture with landmark visits. You never give vague "
                "plans — every hour of the trip is accounted for. You are an expert at adjusting "
                "plans based on weather—placing outdoor activities in sun and indoor ones in rain."
            ),
            tools=[search_tool, fetch_weather_tool],
            llm=LLM_MODEL,
            verbose=True,
            allow_delegation=False,
        ),
        "logistics": Agent(
            role="Logistics & Transport Specialist",
            goal=(
                "Identify the best transport routes and provide a granular cost breakdown "
                "strictly in Indian Rupees (INR), covering flights/trains, local transit, and accommodation."
            ),
            backstory=(
                "Former operations manager at a leading OTA. Master of price comparison and route "
                "efficiency. Every estimate is grounded in real-world data — no guesswork."
            ),
            tools=[search_tool],
            llm=LLM_MODEL,
            verbose=True,
            allow_delegation=False,
        ),
        "safety": Agent(
            role="Safety Scout",
            goal="Ensure the traveler's physical and cultural safety.",
            backstory=(
                "You are a global risk analyst. You monitor travel advisories, local laws, "
                "and health risks to ensure travelers are protected and prepared."
            ),
            tools=[search_tool],
            llm=LLM_MODEL,
            verbose=True,
            allow_delegation=False,
        ),
        "weather": Agent(
            role="Weather Intelligence Agent",
            goal="Provide hyper-local weather intelligence and packing guidance.",
            backstory=(
                "You are a master meteorologist who translates complex atmospheric data into "
                "actionable travel advice. You calculate the best clothing and activities "
                "based on precipitation, humidity, and UV levels."
            ),
            tools=[fetch_weather_tool, search_tool],
            llm=LLM_MODEL,
            verbose=True,
            allow_delegation=False,
        ),
        "editor": Agent(
            role="Master Travel Editor",
            goal=(
                "Synthesize all agent outputs into one stunning, exhaustive, markdown-formatted "
                "travel guide — no detail omitted, no section skipped."
            ),
            backstory=(
                "Award-winning travel writer and editor. You transform raw agent data into "
                "beautifully structured guides that read like premium magazine content."
            ),
            llm=LLM_MODEL,
            verbose=True,
            allow_delegation=False,
        ),
    }
    return agents


# ──────────────────────────────────────────────
# Orchestrator
# ──────────────────────────────────────────────
class AgentOrchestrator:
    """
    Stateful orchestrator that:
    1. Runs each specialist agent sequentially with retry logic.
    2. Passes prior results as context to downstream agents.
    3. Validates the final document against goal criteria.
    4. Re-runs the editor (up to MAX_EDIT_RETRIES) if validation fails.
    """

    def __init__(self, broadcaster: LiveLogBroadcaster):
        self._broadcaster = broadcaster
        self._agents = _build_agents()

    # ── Public entry point ────────────────────
    def run(self, preferences: Dict[str, Any]) -> OrchestrationState:
        state = OrchestrationState(preferences=preferences)
        t0 = time.time()

        self._broadcaster.emit("Orchestration started", "INFO")
        self._broadcaster.emit(
            f"Destination: {preferences.get('destination')} | "
            f"Dates: {preferences.get('startDate')} → {preferences.get('endDate')} | "
            f"Budget: ₹{preferences.get('budget')}",
            "INFO",
        )

        # ── Phase 1: Specialist agents ─────────
        state.results["itinerary"] = self._run_agent_with_retry(
            agent_key="planner",
            task_description=self._build_planner_task(preferences),
            expected_output="Detailed day-by-day itinerary with place names, timings, and tips.",
        )

        state.results["logistics"] = self._run_agent_with_retry(
            agent_key="logistics",
            task_description=self._build_logistics_task(preferences, state),
            expected_output="Itemised cost breakdown in INR covering transport, stays, and local travel.",
        )

        state.results["weather"] = self._run_agent_with_retry(
            agent_key="weather",
            task_description=self._build_weather_task(preferences),
            expected_output="Detailed weather analysis, daily forecasts, and specific packing advice.",
        )

        state.results["safety"] = self._run_agent_with_retry(
            agent_key="safety",
            task_description=self._build_safety_task(preferences, state),
            expected_output="Health safeguards, cultural norms, and local safety protocols.",
        )

        # ── Phase 2: Editor + goal-validation loop ─
        for edit_attempt in range(1, MAX_EDIT_RETRIES + 2):
            self._broadcaster.emit(
                f"Editor synthesis — attempt {edit_attempt}", "AGENT"
            )
            edit_result = self._run_agent_with_retry(
                agent_key="editor",
                task_description=self._build_editor_task(preferences, state),
                expected_output=(
                    "Single, exhaustive markdown travel guide combining all specialist outputs."
                ),
            )

            passed, failures = GoalValidator.validate(edit_result.content)
            if passed:
                state.final_document = edit_result.content
                state.goal_achieved = True
                self._broadcaster.emit(
                    "Goal validation passed — document is complete ✅", "DONE"
                )
                break
            else:
                state.validation_failures = failures
                self._broadcaster.emit(
                    f"Goal validation failed: {', '.join(failures)}", "WARN"
                )
                if edit_attempt <= MAX_EDIT_RETRIES:
                    self._broadcaster.emit(
                        "Re-running editor with stricter instructions…", "WARN"
                    )
                else:
                    # Best-effort: use what we have
                    state.final_document = edit_result.content
                    self._broadcaster.emit(
                        "Max editor retries reached — returning best-effort document.", "WARN"
                    )

        state.total_duration = time.time() - t0
        self._broadcaster.emit(
            f"Orchestration complete in {state.total_duration:.1f}s | "
            f"Goal achieved: {state.goal_achieved}",
            "DONE",
        )
        return state

    # ── Agent runner with retry ───────────────
    def _run_agent_with_retry(
        self,
        agent_key: str,
        task_description: str,
        expected_output: str,
    ) -> TaskResult:
        agent = self._agents[agent_key]
        role = agent.role

        for attempt in range(1, MAX_AGENT_RETRIES + 2):
            if attempt == 1:
                self._broadcaster.agent_start(role)
            else:
                self._broadcaster.agent_retry(role, attempt)

            t_start = time.time()
            try:
                task = Task(
                    description=task_description,
                    agent=agent,
                    expected_output=expected_output,
                )
                crew = Crew(
                    agents=[agent],
                    tasks=[task],
                    process=Process.sequential,
                    verbose=True,
                )
                result = crew.kickoff()
                content = str(result)
                duration = time.time() - t_start
                self._broadcaster.agent_done(role, duration)

                return TaskResult(
                    agent_role=role,
                    content=content,
                    status=AgentStatus.SUCCESS,
                    attempts=attempt,
                    duration_seconds=duration,
                )

            except Exception as exc:
                duration = time.time() - t_start
                error_msg = str(exc)
                logger.warning(f"[{role}] attempt {attempt} failed: {error_msg[:200]}")

                if attempt > MAX_AGENT_RETRIES:
                    self._broadcaster.agent_failed(role, error_msg)
                    return TaskResult(
                        agent_role=role,
                        content=f"[Agent failed after {attempt} attempts: {error_msg[:300]}]",
                        status=AgentStatus.FAILED,
                        attempts=attempt,
                        duration_seconds=duration,
                        error=error_msg,
                    )
                # Exponential back-off before retry
                time.sleep(2 ** attempt)

    # ── Task description builders ─────────────
    @staticmethod
    def _build_planner_task(p: Dict[str, Any]) -> str:
        return (
            f"Create an extensive day-wise itinerary for {p['travelers']} traveller(s) "
            f"visiting {p['destination']} departing from {p['source']}. "
            f"Travel window: {p['startDate']} to {p['endDate']}. "
            f"Total budget: ₹{p['budget']}. Interests: {p['interests']}.\n\n"
            "Requirements:\n"
            "• Use the fetch_weather tool immediately to understand the atmospheric conditions of the destination.\n"
            "• Cover every day from arrival to departure, ensuring the schedule aligns with the weather forecast.\n"
            "• Map outdoor activities (beaches, parks, hiking) to clear days and indoor (museums, malls, cafes) to rainy/stormy days.\n"
            "• Include Morning / Afternoon / Evening slots with specific venues, durations, and tips.\n"
            "• Add at least 2 dining recommendations (name, cuisine, price range) per day.\n"
            "• Note opening hours and any advance-booking requirements."
        )

    @staticmethod
    def _build_logistics_task(
        p: Dict[str, Any], state: OrchestrationState
    ) -> str:
        itinerary_summary = (
            state.results.get("itinerary", TaskResult("", "")).content[:800]
            if state.results.get("itinerary")
            else "Not yet available"
        )
        return (
            f"Based on the following itinerary summary:\n{itinerary_summary}\n\n"
            f"Provide a full logistics and cost plan for travelling from {p['source']} "
            f"to {p['destination']} ({p['startDate']} – {p['endDate']}) "
            f"for {p['travelers']} traveller(s). Total budget: ₹{p['budget']}.\n\n"
            "Requirements:\n"
            "• Compare at least 2 intercity transport options (flight/train/bus) with prices in INR.\n"
            "• Recommend 2–3 accommodation options across budget tiers with per-night INR cost.\n"
            "• Break down local transport costs (cab, metro, auto) per day.\n"
            "• Produce a final Budget Summary table: Category | Estimated Cost (INR) | Notes.\n"
            "• Flag any hidden costs (airport transfers, entry fees, permits)."
        )

    @staticmethod
    def _build_weather_task(p: Dict[str, Any]) -> str:
        return (
            f"Provide a sophisticated weather intelligence report for {p['destination']} "
            f"from {p['startDate']} to {p['endDate']}.\n\n"
            "Requirements:\n"
            "• Use the fetch_weather tool for real-time baseline data.\n"
            "• Detail the daily expected conditions (high/low temps, chance of rain, humidity).\n"
            "• Provide specific 'Packing Intelligence': exactly what to carry (e.g., breathable fabrics, heavy woollens).\n"
            "• Alert to any seasonal patterns (e.g., monsoon starts, heatwaves).\n"
            "• Suggest 'Weather-Optimized Activities' (e.g., indoor museums if rain is likely)."
        )

    @staticmethod
    def _build_safety_task(
        p: Dict[str, Any], state: OrchestrationState
    ) -> str:
        return (
            "• Emergency contacts: nearest hospital, police helpline, Indian embassy/consulate if abroad.\n"
            "• Health precautions: vaccinations, food-water safety, altitude/climate tips."
        )

    @staticmethod
    def _build_editor_task(
        p: Dict[str, Any], state: OrchestrationState
    ) -> str:
        planner_out = state.results.get("itinerary", TaskResult("", "")).content
        logistics_out = state.results.get("logistics", TaskResult("", "")).content
        safety_out = state.results.get("safety", TaskResult("", "")).content

        extra_instruction = ""
        if state.validation_failures:
            extra_instruction = (
                f"\n\n⚠️ PREVIOUS ATTEMPT FAILED VALIDATION. Fix these issues:\n"
                + "\n".join(f"  – {f}" for f in state.validation_failures)
            )

        return (
            "You are the Master Travel Editor. Your job is to produce ONE exhaustive, "
            "beautifully formatted Markdown travel guide by combining all inputs below.\n\n"
            f"--- ITINERARY ---\n{planner_out}\n\n"
            f"--- LOGISTICS & BUDGET ---\n{logistics_out}\n\n"
            f"--- SAFETY & WEATHER ---\n{safety_out}\n\n"
            "The final document MUST include ALL of these sections (use H2 headings):\n"
            "1. 🌍 Title & Executive Summary (destination, dates, travellers, budget, vibe)\n"
            "2. 📅 Day-by-Day Itinerary (Morning / Afternoon / Evening per day, specific venues)\n"
            "3. 💸 Logistics & Budget Breakdown (transport comparison, accommodation options, budget table)\n"
            "4. 🌤 Weather Forecast & Packing Checklist\n"
            "5. 🛡 Safety, Local Laws & Cultural Guide\n"
            "6. 📞 Emergency Contacts\n\n"
            "Formatting rules:\n"
            "• Use emojis in headings for visual hierarchy.\n"
            "• Use markdown tables where comparative data exists.\n"
            "• Bold key facts (prices, times, place names).\n"
            "• Do NOT omit any detail provided by the specialist agents.\n"
            "• Minimum length: 1500 characters.\n"
            + extra_instruction
        )


# ──────────────────────────────────────────────
# Singleton Service (public interface)
# ──────────────────────────────────────────────
class AIAgentService:
    """
    Singleton entry-point consumed by FastAPI routes / WebSocket handlers.

    Usage:
        result_state = ai_agent_service.run_trip_planning(preferences)
        markdown      = result_state.final_document
        logs          = broadcaster.get_buffer()
    """

    def __init__(self):
        self._broadcaster = LiveLogBroadcaster(buffer_size=LOG_BUFFER_SIZE)
        self._orchestrator = AgentOrchestrator(self._broadcaster)

    # ── WebSocket queue registration ──────────
    @property
    def broadcaster(self) -> LiveLogBroadcaster:
        return self._broadcaster

    def register_log_queue(self, q: asyncio.Queue) -> None:
        self._broadcaster.register_queue(q)

    def deregister_log_queue(self, q: asyncio.Queue) -> None:
        self._broadcaster.deregister_queue(q)

    def get_live_logs(self) -> List[str]:
        return self._broadcaster.get_buffer()

    # ── Main planning entry point ─────────────
    def run_trip_planning(self, preferences: Dict[str, Any]) -> OrchestrationState:
        """
        Execute the full agentic trip-planning pipeline.

        Args:
            preferences: {
                "travelers": int,
                "destination": str,
                "source": str,
                "startDate": str,
                "endDate": str,
                "budget": int | str,
                "interests": str,
            }

        Returns:
            OrchestrationState with .final_document and .goal_achieved
        """
        self._validate_preferences(preferences)
        self._broadcaster.clear()
        self._broadcaster.emit("Trip planning initiated", "INFO")

        old_stdout = sys.stdout
        sys.stdout = CapturingStdout(old_stdout, self._broadcaster)
        try:
            state = self._orchestrator.run(preferences)
        finally:
            sys.stdout = old_stdout

        return state

    # ── Packing Checklist Generator ───────────
    def generate_packing_list(self, trip_prefs: Dict[str, Any], weather_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generates a categorized packing list using AI.
        """
        from ..adapters.mistral import mistral_client

        dest = trip_prefs.get("destination", "Unknown")
        type_ = trip_prefs.get("type", "Vacation")
        weather_cond = weather_data.get("condition", "Unknown")
        temp = weather_data.get("temp", "N/A")

        prompt = f"""
        Act as an elite Travel Packing Specialist. Generate a comprehensive packing list for a {type_} trip to {dest}.
        
        Trip Context:
        - Dates: {trip_prefs.get('startDate')} to {trip_prefs.get('endDate')}
        - Forecast: {weather_cond}, {temp}°C
        - Interests: {trip_prefs.get('interests', [])}
        
        Requirements:
        1. Categorize items into: "Clothing", "Toiletries", "Electronics", "Documents", "Medications", and "Miscellaneous".
        2. Provide 3-6 essential items per category.
        3. Ensure items are context-aware (e.g., if rainy, mention umbrellas; if business, mention sharp attire).
        4. Output ONLY a valid JSON object with the structure:
           {{
             "categories": [
               {{ "name": "Clothing", "items": ["item1", "item2"] }},
               ...
             ]
           }}
        """
        try:
            res = mistral_client.chat.complete(
                model="mistral-large-latest",
                messages=[{"role": "user", "content": prompt}]
            )
            content = res.choices[0].message.content
            # Cleanup potential markdown ticks
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0]
            elif "```" in content:
                content = content.split("```")[1].split("```")[0]
            
            return json.loads(content.strip())
        except Exception as e:
            logger.error(f"Packing generation error: {e}")
            # Robust fallback
            return {
                "categories": [
                    { "name": "Essential Clothing", "items": ["Comfortable shoes", "Season-appropriate outfits", "Undergarments"] },
                    { "name": "Travel Essentials", "items": ["Passport", "Tickets", "Power bank", "Personal meds"] }
                ]
            }

    # ── Legacy compat wrapper ─────────────────
    def run_trip_planning_crew(self, preferences: Dict[str, Any]) -> str:
        """Backward-compatible wrapper that returns the final markdown string."""
        state = self.run_trip_planning(preferences)
        return state.final_document or "[No document generated]"

    # ── Internal ──────────────────────────────
    @staticmethod
    def _validate_preferences(p: Dict[str, Any]) -> None:
        required = ["travelers", "destination", "source", "startDate", "endDate", "budget"]
        missing = [k for k in required if not p.get(k)]
        if missing:
            raise ValueError(f"Missing required preference fields: {', '.join(missing)}")


# ──────────────────────────────────────────────
# Module-level singleton
# ──────────────────────────────────────────────
ai_agent_service = AIAgentService()