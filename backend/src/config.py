import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()

_ALLOWED_JWT_ALGORITHMS = {"HS256", "HS384", "HS512"}


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}.") from exc
    if value <= 0:
        raise ValueError(f"{name} must be greater than zero.")
    return value


def _csv_env(name: str, default: str) -> list[str]:
    raw = os.getenv(name) or default
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str
    jwt_secret: str
    jwt_algorithm: str
    access_token_expire_minutes: int
    refresh_token_expire_days: int
    cors_origins: list[str]
    gemini_api_key: str | None
    lc_model: str | None
    agent_max_model_calls: int

    @property
    def psycopg_dsn(self) -> str:
        """DATABASE_URL without the SQLAlchemy driver suffix (for raw psycopg)."""
        return self.database_url.replace("postgresql+psycopg://", "postgresql://", 1)

    @property
    def agent_enabled(self) -> bool:
        return bool(self.lc_model and self.gemini_api_key)


def load_settings() -> Settings:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise ValueError("DATABASE_URL is missing. Add it to your .env file.")

    jwt_secret = os.getenv("JWT_SECRET")
    if not jwt_secret or len(jwt_secret) < 32:
        raise ValueError(
            "JWT_SECRET is missing or too short (minimum 32 characters). Generate one "
            'with: python -c "import secrets; print(secrets.token_urlsafe(48))"'
        )

    jwt_algorithm = os.getenv("JWT_ALGORITHM", "HS256")
    if jwt_algorithm not in _ALLOWED_JWT_ALGORITHMS:
        raise ValueError(
            f"JWT_ALGORITHM must be one of {sorted(_ALLOWED_JWT_ALGORITHMS)}."
        )

    return Settings(
        database_url=database_url,
        jwt_secret=jwt_secret,
        jwt_algorithm=jwt_algorithm,
        access_token_expire_minutes=_int_env("ACCESS_TOKEN_EXPIRE_MINUTES", 30),
        refresh_token_expire_days=_int_env("REFRESH_TOKEN_EXPIRE_DAYS", 7),
        cors_origins=_csv_env(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ),
        gemini_api_key=os.getenv("GEMINI_API_KEY") or None,
        lc_model=os.getenv("LC_MODEL") or None,
        agent_max_model_calls=_int_env("AGENT_MAX_MODEL_CALLS", 12),
    )


settings = load_settings()
