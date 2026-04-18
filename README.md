# FaceTrack — Smart Attendance System

## Quick Start (Development)

```bash
# Backend
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
cp .env.example .env         # edit SECRET_KEY and DEBUG=True
python manage.py migrate
python manage.py createsuperuser
daphne -p 8000 core.asgi:application

# Frontend
cd frontend
npm install
npm run dev
```

## Production Deployment (Docker)

### 1. Prerequisites
- Docker + Docker Compose installed
- Domain name pointing to your server

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env — set SECRET_KEY, POSTGRES_PASSWORD, ALLOWED_HOSTS, etc.
```

Generate a secure SECRET_KEY:
```bash
python -c "import secrets; print(secrets.token_hex(50))"
```

### 3. Build and start
```bash
docker-compose up -d --build
```

### 4. Create superuser
```bash
docker-compose exec backend python manage.py createsuperuser
```

### 5. Set admin role
```bash
docker-compose exec backend python manage.py shell -c "
from accounts.models import User
u = User.objects.get(username='your_username')
u.role = 'super_admin'
u.is_approved = True
u.save()
"
```

## Services

| Service  | Port | Description                    |
|----------|------|--------------------------------|
| nginx    | 80   | Frontend + API reverse proxy   |
| backend  | 8000 | Django/Daphne ASGI server      |
| db       | 5432 | PostgreSQL                     |
| redis    | 6379 | WebSocket channel layer        |

## Health Check
```
GET /health/  →  {"status": "ok"}
```

## Tech Stack
- **Backend**: Django 4.2, DRF, Channels, APScheduler
- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite
- **Face Recognition**: dlib, face_recognition, OpenCV
- **Database**: PostgreSQL (SQLite for dev)
- **Real-time**: WebSocket via Django Channels + Redis
- **Server**: Daphne (ASGI) + Nginx
