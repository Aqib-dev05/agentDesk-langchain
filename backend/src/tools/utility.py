from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from langchain.tools import tool


@tool(parse_docstring=True)
async def get_current_datetime(timezone_name: str = "UTC") -> str:
    """Get the current date and time. Call this before resolving relative dates such as
    "tomorrow", "next Friday" or "in two hours" into a due date.

    Args:
        timezone_name: IANA timezone name, e.g. "Asia/Karachi". Defaults to UTC.
    """
    try:
        tz = timezone.utc if timezone_name.upper() == "UTC" else ZoneInfo(timezone_name)
    except (ZoneInfoNotFoundError, ValueError):
        return f"Error: unknown timezone {timezone_name!r}. Use an IANA name like 'Asia/Karachi'."

    now = datetime.now(tz)
    return f"{now.isoformat(timespec='seconds')} ({now.strftime('%A')})"
