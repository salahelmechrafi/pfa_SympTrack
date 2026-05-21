# SympTrack Backend — Setup & Run

## 1. Create virtual environment & install dependencies

```bash
cd symptrack-backend

# Create venv
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (Mac/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

## 2. (Optional) Download French spaCy model

For better NLP quality, install the French model:

```bash
python -m spacy download fr_core_news_sm
```

> If skipped, the app will use rule-based NLP (still works fine for a demo).

## 3. Start the backend server

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at: http://127.0.0.1:8000  
Interactive docs: http://127.0.0.1:8000/docs

## 4. Configure the mobile app

In `symptrack/services/api.ts`, set the `API_BASE_URL`:

- **Android Emulator**: `http://10.0.2.2:8000`
- **iOS Simulator**: `http://127.0.0.1:8000`
- **Physical device**: `http://<YOUR_PC_LOCAL_IP>:8000`
  - Find your IP: run `ipconfig` (Windows) or `ifconfig` (Mac/Linux)

---

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Login & get JWT |
| GET | `/auth/me` | Current user info |
| POST | `/symptoms` | Submit symptoms (Patient) |
| GET | `/symptoms/history` | Medical history (Patient) |
| GET | `/alerts` | My alerts (Patient) |
| PUT | `/alerts/{id}/read` | Mark alert as read |
| GET | `/doctor/patients` | All patients (Doctor) |
| GET | `/doctor/patients/{id}` | Patient dossier (Doctor) |
| POST | `/doctor/patients/{id}/prescriptions` | Add prescription (Doctor) |
| GET | `/doctor/alerts` | All patient alerts (Doctor) |
