#!/bin/bash
# ─────────────────────────────────────────────────────────────
# LuxBath — Local Development Startup Script
# Usage:  ./start-dev.sh
# ─────────────────────────────────────────────────────────────

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo "══════════════════════════════════════════════"
echo "  🛁  LuxBath Development Server"
echo "══════════════════════════════════════════════"
echo ""

# ── 1. Start MySQL + Redis + MinIO via Docker ──────────────────
echo "▶ Starting MySQL, Redis, and MinIO via Docker..."
docker compose -f "$ROOT/docker-compose.yml" up -d db redis minio
echo "  ✔ Infrastructure services started"
echo ""

# Give MySQL 5 seconds to be ready
echo "  ⏳ Waiting for MySQL to be ready..."
sleep 5

# ── 2. Start FastAPI backend ───────────────────────────────────
echo "▶ Starting FastAPI backend on http://localhost:8000 ..."
cd "$ROOT/backend"

if [ ! -d "venv" ]; then
  echo "  Creating Python virtual environment..."
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt -q
else
  source venv/bin/activate
fi

cp "$ROOT/.env.local" "$ROOT/backend/.env" 2>/dev/null || true

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "  ✔ Backend PID: $BACKEND_PID"
echo ""

# ── 3. Start Next.js frontend ──────────────────────────────────
echo "▶ Starting Next.js frontend on http://localhost:3000 ..."
cd "$ROOT/frontend"

if [ ! -d "node_modules" ]; then
  echo "  Installing npm packages..."
  npm install -q
fi

cp "$ROOT/.env.local" "$ROOT/frontend/.env.local" 2>/dev/null || true

npm run dev &
FRONTEND_PID=$!
echo "  ✔ Frontend PID: $FRONTEND_PID"
echo ""

# ── Summary ───────────────────────────────────────────────────
echo "══════════════════════════════════════════════"
echo "  ✅ All services running!"
echo ""
echo "  🌐 Frontend    → http://localhost:3000"
echo "  ⚡ API         → http://localhost:8000"
echo "  📖 API Docs    → http://localhost:8000/api/v1/docs"
echo "  🗄️  MinIO       → http://localhost:9001"
echo ""
echo "  Default admin:  admin@jacuzzi.com / Admin@1234"
echo ""
echo "  Press Ctrl+C to stop all services"
echo "══════════════════════════════════════════════"

# ── Cleanup on Ctrl+C ─────────────────────────────────────────
cleanup() {
  echo ""
  echo "Stopping services..."
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
  docker compose -f "$ROOT/docker-compose.yml" stop db redis minio
  echo "Done. Goodbye! 👋"
  exit 0
}
trap cleanup INT TERM

wait
