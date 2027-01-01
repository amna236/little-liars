"""Little Liars backend. Run with: uvicorn app.main:app"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from app.api.routes import accusation, cases, confrontation, debug, evidence, interrogation, timeline, voice
from app.api.schemas.public import ErrorBody, ErrorResponse
from app.core.config import FRONTEND_BUILD, Settings, get_settings
from app.core.exceptions import LittleLiarsError
from app.services.deduction_service import DeductionService
from app.services.game_service import GameService
from app.speech.studio import Studio
from app.storage.game_store import GameStore

log = logging.getLogger("little_liars.api")


def _error(status: int, code: str, message: str, details: list[str] = ()) -> JSONResponse:
    body = ErrorResponse(error=ErrorBody(code=code, message=message, details=list(details)))
    return JSONResponse(body.model_dump(), status_code=status)


@asynccontextmanager
async def _lifespan(app: FastAPI):
    yield
    app.state.studio.close()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("little_liars").setLevel(settings.log_level)

    errors = {s: {"model": ErrorResponse} for s in (404, 409, 422, 503)}
    app = FastAPI(title="Little Liars API", version="1.0.0", responses=errors, lifespan=_lifespan,
                  description="A detective game where suspects have minds. All reasoning is symbolic.")
    app.state.settings = settings
    app.state.games = GameService(GameStore(settings.max_cases))
    app.state.deductions = DeductionService()
    app.state.studio = Studio(on=settings.voices)
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins),
                       allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

    @app.exception_handler(LittleLiarsError)
    def domain_error(_: Request, exc: LittleLiarsError) -> JSONResponse:
        return _error(exc.status_code, exc.code, str(exc))

    @app.exception_handler(RequestValidationError)
    def invalid(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()]
        return _error(422, "invalid_request", "The request is not valid.", details)

    @app.exception_handler(HTTPException)
    def http_error(_: Request, exc: HTTPException) -> JSONResponse:
        return _error(exc.status_code, "http_error", str(exc.detail))

    @app.exception_handler(Exception)
    def unexpected(_: Request, exc: Exception) -> JSONResponse:
        log.error("unhandled error", exc_info=exc)
        return _error(500, "internal_error", "Something went wrong.")

    @app.get("/api/health", tags=["Service"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in (cases, interrogation, evidence, confrontation, timeline, accusation, debug, voice):
        app.include_router(module.router)
    # Optional: serve the built game from the same address. The API works without it.
    if FRONTEND_BUILD.is_dir():
        app.mount("/", StaticFiles(directory=FRONTEND_BUILD, html=True), name="game")
    return app


app = create_app()
