import asyncio
import sys
import os

sys.path.append(os.path.join(os.getcwd(), 'backend'))

from database import engine
import db_models

async def migrate():
    print("Creating new tables...")
    async with engine.begin() as conn:
        await conn.run_sync(db_models.Base.metadata.create_all)
    print("Migration complete.")

if __name__ == "__main__":
    asyncio.run(migrate())
