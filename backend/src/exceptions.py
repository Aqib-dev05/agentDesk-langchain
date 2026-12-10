"""Domain errors.

Controllers raise these instead of FastAPI's HTTPException so the same business
logic can be reused by the AI agent tools. `main.py` maps them to HTTP responses.
"""


class AppError(Exception):
    status_code: int = 400

    def __init__(self, detail: str, *, headers: dict[str, str] | None = None):
        super().__init__(detail)
        self.detail = detail
        self.headers = headers


class BadRequestError(AppError):
    status_code = 400


class AuthenticationError(AppError):
    status_code = 401

    def __init__(self, detail: str = "Not authenticated"):
        super().__init__(detail, headers={"WWW-Authenticate": "Bearer"})


class NotFoundError(AppError):
    status_code = 404


class ConflictError(AppError):
    status_code = 409


class UpstreamError(AppError):
    status_code = 502


class ServiceUnavailableError(AppError):
    status_code = 503
