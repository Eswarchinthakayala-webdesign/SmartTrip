import asyncio
import sys
import os

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

from database import AsyncSessionLocal
from sqlalchemy import text

async def fix():
    print("Connecting to DB...")
    async with AsyncSessionLocal() as db:
        sql = "UPDATE chat_sessions SET title = 'General Concierge Chat' WHERE title = 'Concierge Chat'"
        print(f"Executing: {sql}")
        await db.execute(text(sql))
        await db.commit()
    print("Migration complete: Old session titles updated.")

if __name__ == "__main__":
    asyncio.run(fix())
