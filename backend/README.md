# Accurate Academy LMS — Python Backend

FastAPI + SQLAlchemy + Alembic backend for Accurate Academy LMS (starting with F-12 Personal Notes).

## Local Setup

1. Create and activate the virtual environment:

```powershell
cd "C:\Accurate LMS\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

2. Configure environment variables:

Copy `.env.example` to `.env` and set `INTERNAL_AUTH_SECRET` to a strong random secret matching `accurate-lms-well/.env.local`.

3. Run database migrations:

```powershell
alembic upgrade head
```

4. Start the API server:

```powershell
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Database Notes

- Local development uses **SQLite** (`sqlite:///./data/accurate_lms.db`) because PostgreSQL is not installed on this machine.
- All models, queries, and Alembic migrations use portable SQLAlchemy types so production deployment on **Azure Database for PostgreSQL** requires only updating `DATABASE_URL` and installing `psycopg[binary]`.

