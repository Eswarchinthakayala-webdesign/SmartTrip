import json
import uuid
import logging
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..models.booking import Booking
from ..models.trip import Trip

logger = logging.getLogger("BookingService")

class BookingService:
    async def create_booking(
        self, 
        db: AsyncSession, 
        user_id: str, 
        trip_id: str, 
        booking_type: str, 
        provider: str, 
        booking_data: dict, 
        total_cost: float,
        currency: str = "INR",
        check_in: datetime = None,
        check_out: datetime = None
    ) -> Booking:
        """Create a new booking record."""
        booking = Booking(
            user_id=user_id,
            trip_id=trip_id,
            booking_type=booking_type,
            provider=provider,
            booking_data=booking_data,
            total_cost=total_cost,
            currency=currency,
            check_in=check_in,
            check_out=check_out,
            status="confirmed",
            external_booking_id=f"ST-{uuid.uuid4().hex[:8].upper()}"
        )
        db.add(booking)
        await db.commit()
        await db.refresh(booking)
        
        # Send confirmation email (stub)
        await self.send_confirmation_email(user_id, booking)
        
        return booking

    async def get_user_bookings(self, db: AsyncSession, user_id: str):
        """Fetch all bookings for a user."""
        result = await db.execute(
            select(Booking).where(Booking.user_id == user_id).order_by(Booking.booked_at.desc())
        )
        return result.scalars().all()

    async def send_confirmation_email(self, user_id: str, booking: Booking):
        """Send a booking confirmation email using SendGrid (stub for now)."""
        logger.info(f"Sending booking confirmation email to user {user_id} for booking {booking.external_booking_id}")
        # Placeholder for SendGrid logic
        # import sendgrid
        # from sendgrid.helpers.mail import Mail, Email, To, Content
        # sg = sendgrid.SendGridAPIClient(api_key=os.environ.get('SENDGRID_API_KEY'))
        # ...
        pass

booking_service = BookingService()
