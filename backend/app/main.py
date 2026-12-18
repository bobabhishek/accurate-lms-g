from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.routes.admin_qa import router as admin_qa_router
from app.api.v1.routes.batch_qa import router as batch_qa_router
from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.personal_notes import router as personal_notes_router
from app.api.v1.routes.questions import router as questions_router
from app.api.v1.routes.tutor_qa import router as tutor_qa_router
from app.core.config import get_settings
from app.core.logging import logger


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    db_kind = "sqlite" if settings.database_url.startswith("sqlite") else "postgresql"
    logger.info(
        "Starting %s (env=%s, db=%s)",
        settings.app_name,
        settings.app_env,
        db_kind,
    )
    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(SQLAlchemyError)
    async def sqlalchemy_exception_handler(_request: Request, _exc: SQLAlchemyError) -> JSONResponse:
        logger.exception("Database operation failed.")
        return JSONResponse(
            status_code=500,
            content={"detail": "A database error occurred while processing the request."},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error.")
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error."},
        )

    app.include_router(health_router, prefix=settings.api_v1_prefix)
    app.include_router(personal_notes_router, prefix=settings.api_v1_prefix)
    app.include_router(questions_router, prefix=settings.api_v1_prefix)
    app.include_router(batch_qa_router, prefix=settings.api_v1_prefix)
    app.include_router(tutor_qa_router, prefix=settings.api_v1_prefix)
    app.include_router(admin_qa_router, prefix=settings.api_v1_prefix)

    return app


app = create_app()
