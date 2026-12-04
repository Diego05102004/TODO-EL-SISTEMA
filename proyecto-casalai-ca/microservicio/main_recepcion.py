import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from env_config import load_service_tokens

service_dir = Path(__file__).resolve().parent
service_env = service_dir / ".env"
project_env = service_dir.parent / ".env"
load_dotenv(service_env)
load_service_tokens(service_env, project_env, ("AUDITOR_RECEPCION_TOKEN",))

from config import settings
from controlador.api_recepcion import router as recepcion_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Microservicio de recepción y verificación asistida.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    logger.info("Iniciando microservicio de recepción Casa Lai, C.A...")


@app.get("/", tags=["Estado del Sistema"])
def root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "message": "El microservicio de recepción está operando correctamente.",
    }


app.include_router(recepcion_router, prefix=settings.API_V1_STR)
app.include_router(recepcion_router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main_recepcion:app", host="0.0.0.0", port=8000)
