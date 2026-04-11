import os
import httpx
from datetime import datetime
from typing import Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..models.expense import Expense, ExpenseCategory
from langchain_mistralai import ChatMistralAI
from ..config import settings
import json

class ExpenseService:
    def __init__(self):
        self.llm = ChatMistralAI(model="mistral-large-latest", mistral_api_key=settings.MISTRAL_API_KEY)
        # In a real app, use an API key for Open Exchange Rates
        # For now, we'll use a public API or fallback to fixed rates
        self.exchange_api_url = "https://api.exchangerate-api.com/v4/latest/USD"

    async def parse_expense_natural_language(self, text: str) -> Dict[str, Any]:
        """
        Extract structured expense data from natural language using AI.
        Example: "I spent 45 euros on dinner" -> {amount: 45, currency: "EUR", category: "Food", description: "dinner"}
        """
        prompt = f"""
        Extract expense data from this sentence: "{text}"
        Return JSON ONLY in this format:
        {{
            "amount": float,
            "currency": "ISO string (e.g. USD, EUR, INR)",
            "category": "One of (Food, Transport, Accommodation, Entertainment, Shopping, Flights, Miscellaneous)",
            "description": "text"
        }}
        """
        response = await self.llm.ainvoke(prompt)
        try:
            # Clean possible markdown
            content = response.content.strip()
            if content.startswith("```json"):
                content = content.replace("```json", "").replace("```", "").strip()
            return json.loads(content)
        except Exception as e:
            print(f"Error parsing expense: {e}")
            return None

    async def get_exchange_rate(self, from_curr: str, to_curr: str) -> float:
        """Fetch real-time exchange rates."""
        try:
            async with httpx.AsyncClient() as client:
                res = await client.get(f"https://api.exchangerate-api.com/v4/latest/{from_curr}")
                if res.status_code == 200:
                    data = res.json()
                    return data["rates"].get(to_curr, 1.0)
        except Exception as e:
            print(f"Exchange rate error: {e}")
        return 1.0 # Fallback

    async def log_expense(self, db: AsyncSession, user_id: str, trip_id: str, expense_data: Dict[str, Any]):
        """Save expense to database with currency conversion."""
        amount = expense_data.get("amount", 0)
        currency = expense_data.get("currency", "INR").upper()
        
        # Convert to Base Currency (assuming INR for this user)
        rate = 1.0
        if currency != "INR":
            rate = await self.get_exchange_rate(currency, "INR")
        
        converted_amount = amount * rate

        new_expense = Expense(
            id=str(os.urandom(16).hex()), # Or use the generate_uuid from model
            trip_id=trip_id,
            user_id=user_id,
            category=expense_data.get("category", "Miscellaneous"),
            amount=amount,
            currency=currency,
            converted_amount=converted_amount,
            base_currency="INR",
            description=expense_data.get("description", ""),
            expense_date=datetime.utcnow()
        )
        
        db.add(new_expense)
        await db.commit()
        await db.refresh(new_expense)
        return new_expense

    async def get_analytics(self, db: AsyncSession, trip_id: str):
        """Fetch and aggregate expenses for charts."""
        result = await db.execute(select(Expense).where(Expense.trip_id == trip_id))
        expenses = result.scalars().all()
        
        # Aggregate by category
        category_data = {}
        # Aggregate by day
        daily_data = {}
        
        for exp in expenses:
            # Category sum
            cat = exp.category or "Other"
            amount = exp.converted_amount or 0.0
            category_data[cat] = category_data.get(cat, 0) + amount
            
            # Daily sum
            if exp.expense_date:
                day = exp.expense_date.strftime("%Y-%m-%d")
            else:
                day = exp.created_at.strftime("%Y-%m-%d") if exp.created_at else "Unknown"
            daily_data[day] = daily_data.get(day, 0) + amount
            
        return {
            "totalSpend": sum((exp.converted_amount or 0.0) for exp in expenses),
            "byCategory": [{"name": k, "value": v} for k, v in category_data.items()],
            "byDay": [{"date": k, "amount": v} for k, v in sorted(daily_data.items())]
        }

    async def generate_pdf_report(self, db: AsyncSession, trip_id: str):
        """Generate a PDF report of expenses for a trip."""
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
        from reportlab.lib import colors
        from io import BytesIO
        from ..models.trip import Trip

        # Fetch trip and expenses
        trip_res = await db.execute(select(Trip).where(Trip.id == trip_id))
        trip = trip_res.scalar_one_or_none()
        
        result = await db.execute(select(Expense).where(Expense.trip_id == trip_id))
        expenses = result.scalars().all()
        
        buffer = BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        
        # Header
        c.setFont("Helvetica-Bold", 20)
        c.drawString(100, height - 80, f"Expense Report: {trip.title or 'Trip'}")
        c.setFont("Helvetica", 12)
        c.drawString(100, height - 100, f"Destination: {trip.destination}")
        c.drawString(100, height - 120, f"Report Date: {datetime.now().strftime('%Y-%m-%d %H:%M')}")
        
        # Summary
        total = sum(e.converted_amount for e in expenses)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(100, height - 160, f"Total Spending: INR {total:,.2f}")
        if trip.budget_total:
            c.drawString(100, height - 180, f"Budget: INR {trip.budget_total:,.2f}")
            remaining = trip.budget_total - total
            c.setFillColor(colors.green if remaining >= 0 else colors.red)
            c.drawString(100, height - 200, f"Remaining: INR {remaining:,.2f}")
            c.setFillColor(colors.black)

        # Table Header
        c.setFont("Helvetica-Bold", 10)
        y = height - 250
        c.drawString(100, y, "Date")
        c.drawString(180, y, "Category")
        c.drawString(280, y, "Description")
        c.drawString(450, y, "Amount (INR)")
        c.line(100, y-5, 520, y-5)
        
        # Rows
        c.setFont("Helvetica", 9)
        y -= 25
        for exp in expenses:
            if y < 50: # New page
                c.showPage()
                y = height - 80
                c.setFont("Helvetica-Bold", 10)
                c.drawString(100, y, "Date")
                c.drawString(180, y, "Category")
                c.drawString(280, y, "Description")
                c.drawString(450, y, "Amount (INR)")
                c.line(100, y-5, 520, y-5)
                c.setFont("Helvetica", 9)
                y -= 25
                
            c.drawString(100, y, exp.expense_date.strftime("%Y-%m-%d"))
            c.drawString(180, y, exp.category or "Other")
            c.drawString(280, y, (exp.description[:30] + '...') if len(exp.description) > 30 else exp.description)
            c.drawRightString(510, y, f"{exp.converted_amount:,.2f}")
            y -= 15
            
        c.save()
        buffer.seek(0)
        return buffer

expense_service = ExpenseService()
