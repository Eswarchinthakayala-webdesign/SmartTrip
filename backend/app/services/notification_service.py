class NotificationService:
    async def send_in_app_notification(self, user_id: str, title: str, message: str):
        # Placeholder for real-time notification logic (e.g. WebSocket or Push)
        print(f"Notification for {user_id}: {title} - {message}")

notification_service = NotificationService()
