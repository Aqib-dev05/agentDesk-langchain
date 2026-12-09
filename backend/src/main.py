import asyncio
from sqlalchemy import text

from database.connection import engine


async def main():
    try:
        async with engine.connect() as connection:
            result = await connection.execute(
                text("SELECT version()")
            )
            print("Connected:", result.scalar())

    except Exception as e:
        print("Database error:", e)

    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
