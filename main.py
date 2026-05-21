"""
SympTrack — FastAPI Backend
Run with: uvicorn main:app --reload --host 0.0.0.0 --port 8000
"""
import json
import os
import shutil
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import bcrypt
from jose import JWTError, jwt
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload
from fpdf import FPDF

from database import init_db, get_db, User, SymptomEntry, NLPAnalysis, Prescription, Alert, DoctorProfile
from nlp import analyze_text, analyze_text_async

STAMPS_DIR = "uploads/stamps"
os.makedirs(STAMPS_DIR, exist_ok=True)


# --- Config ---
SECRET_KEY = "symptrack-secret-key-change-in-production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

bearer_scheme = HTTPBearer()


# --- App lifecycle ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(title="SympTrack API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Auth helpers ---
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('utf-8'))

def create_token(data: dict) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({**data, "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(
    creds: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)],
    db: AsyncSession = Depends(get_db),
) -> User:
    try:
        payload = jwt.decode(creds.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token invalide")
    except JWTError:
        raise HTTPException(status_code=401, detail="Token invalide ou expiré")

    result = await db.execute(select(User).where(User.id == int(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    return user

async def require_doctor(user: User = Depends(get_current_user)) -> User:
    if user.role != "doctor":
        raise HTTPException(status_code=403, detail="Accès réservé aux médecins")
    return user

async def require_patient(user: User = Depends(get_current_user)) -> User:
    if user.role != "patient":
        raise HTTPException(status_code=403, detail="Accès réservé aux patients")
    return user


# --- Pydantic schemas ---
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str  # 'patient' | 'doctor'

class LoginRequest(BaseModel):
    email: str
    password: str

class SymptomRequest(BaseModel):
    description: str

class PrescriptionRequest(BaseModel):
    medication: str
    dosage: str
    instructions: str = ""


# --- Serializers ---
def user_to_dict(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role}

def analysis_to_dict(a: NLPAnalysis | None) -> dict | None:
    if not a:
        return None
        
    diagnoses_str = getattr(a, "diagnoses_json", "[]")
    if not diagnoses_str:
        diagnoses_str = "[]"
        
    return {
        "id": a.id,
        "entities": json.loads(a.entities_json or "[]"),
        "risk_score": a.risk_score,
        "risk_level": a.risk_level,
        "diagnoses": json.loads(diagnoses_str),
    }

def entry_to_dict(e: SymptomEntry) -> dict:
    return {
        "id": e.id,
        "description": e.description,
        "created_at": e.created_at.isoformat(),
        "nlp_analysis": analysis_to_dict(e.nlp_analysis),
    }

def alert_to_dict(a: Alert, patient_name: str | None = None) -> dict:
    d = {
        "id": a.id,
        "type": a.type,
        "message": a.message,
        "risk_score": a.risk_score,
        "is_read": a.is_read,
        "created_at": a.created_at.isoformat(),
    }
    if patient_name:
        d["patient_name"] = patient_name
    return d


# ==================== AUTH ROUTES ====================

@app.post("/auth/register")
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if req.role not in ("patient", "doctor"):
        raise HTTPException(400, "Rôle invalide. Utilisez 'patient' ou 'doctor'.")

    existing = await db.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Un compte avec cet email existe déjà.")

    user = User(
        name=req.name,
        email=req.email,
        hashed_password=hash_password(req.password),
        role=req.role,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "user": user_to_dict(user)}


@app.post("/auth/login")
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(401, "Email ou mot de passe incorrect.")

    token = create_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "user": user_to_dict(user)}


@app.get("/auth/me")
async def me(user: User = Depends(get_current_user)):
    return user_to_dict(user)


# ==================== PATIENT: SYMPTOMS ====================

@app.post("/symptoms")
async def submit_symptoms(
    req: SymptomRequest,
    user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    if len(req.description.strip()) < 10:
        raise HTTPException(400, "Description trop courte (minimum 10 caractères).")

    # 1. NLP analysis (Single-Shot for extraction and alerts)
    nlp_result = await analyze_text_async(req.description.strip())

    # Prepare text for database
    saved_description = req.description.strip()

    # 2. Create symptom entry
    entry = SymptomEntry(patient_id=user.id, description=saved_description)
    db.add(entry)
    await db.flush()

    analysis = NLPAnalysis(
        entry_id=entry.id,
        entities_json=nlp_result["entities_json"],
        risk_score=nlp_result["risk_score"],
        risk_level=nlp_result["risk_level"],
        diagnoses_json=nlp_result.get("diagnoses_json", "[]"),
    )
    db.add(analysis)

    # 3. Create alert if needed
    alert_data = None
    alert_message = nlp_result["alert_message"]
    
    if nlp_result["alert_type"]:
        alert = Alert(
            patient_id=user.id,
            type=nlp_result["alert_type"],
            message=alert_message,
            risk_score=nlp_result["risk_score"],
        )
        db.add(alert)
        alert_data = {
            "type": nlp_result["alert_type"],
            "message": alert_message,
        }

    await db.commit()
    await db.refresh(entry)
    await db.refresh(analysis)

    return {
        "id": entry.id,
        "description": entry.description,
        "created_at": entry.created_at.isoformat(),
        "nlp_analysis": analysis_to_dict(analysis),
        "alert": alert_data,
    }


@app.get("/symptoms/history")
async def get_history(
    user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SymptomEntry)
        .where(SymptomEntry.patient_id == user.id)
        .options(selectinload(SymptomEntry.nlp_analysis))
        .order_by(SymptomEntry.created_at.desc())
    )
    entries = result.scalars().all()
    return [entry_to_dict(e) for e in entries]


# ==================== PATIENT: PRESCRIPTIONS ====================

@app.get("/prescriptions")
async def get_my_prescriptions(
    user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Prescription, User.name.label("doctor_name"))
        .join(User, Prescription.doctor_id == User.id)
        .where(Prescription.patient_id == user.id)
        .order_by(Prescription.created_at.desc())
    )
    rows = result.all()
    return [
        {
            "id": row[0].id,
            "medication": row[0].medication,
            "dosage": row[0].dosage,
            "instructions": row[0].instructions,
            "created_at": row[0].created_at.isoformat(),
            "doctor_name": row[1]
        }
        for row in rows
    ]

@app.get("/prescriptions/{prescription_id}/pdf")
async def get_prescription_pdf(
    prescription_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Fetch prescription with doctor and patient details
    result = await db.execute(
        select(Prescription, User, DoctorProfile)
        .join(User, Prescription.doctor_id == User.id)
        .outerjoin(DoctorProfile, User.id == DoctorProfile.user_id)
        .where(Prescription.id == prescription_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(404, "Ordonnance introuvable.")

    prescription, doctor, doctor_profile = row

    # Ensure patient can only access their own prescription (unless they are a doctor, maybe allow doctors too)
    if user.role == "patient" and prescription.patient_id != user.id:
        raise HTTPException(403, "Accès refusé.")

    patient_res = await db.execute(select(User).where(User.id == prescription.patient_id))
    patient = patient_res.scalar_one_or_none()
    
    # Generate PDF
    pdf = FPDF()
    pdf.add_page()
    
    # Header
    pdf.set_font("helvetica", "B", 16)
    pdf.cell(0, 10, "SympTrack - Ordonnance Médicale", align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(10)
    
    # Doctor Info
    pdf.set_font("helvetica", "B", 12)
    pdf.cell(0, 8, f"Dr. {doctor.name}", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("helvetica", "", 10)
    pdf.cell(0, 6, f"Email: {doctor.email}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(5)
    
    # Date and Patient
    pdf.set_font("helvetica", "B", 11)
    pdf.cell(0, 8, f"Date: {prescription.created_at.strftime('%d/%m/%Y')}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Patient: {patient.name if patient else 'Inconnu'}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(10)
    
    # Prescription Details
    pdf.set_font("helvetica", "B", 14)
    pdf.cell(0, 10, "Prescription :", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("helvetica", "", 12)
    
    pdf.set_font("helvetica", "B", 12)
    pdf.cell(0, 8, f"Médicament : {prescription.medication}", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("helvetica", "", 12)
    pdf.cell(0, 8, f"Dosage : {prescription.dosage}", new_x="LMARGIN", new_y="NEXT")
    
    if prescription.instructions:
        pdf.cell(0, 8, f"Instructions : {prescription.instructions}", new_x="LMARGIN", new_y="NEXT")
        
    pdf.ln(20)
    
    # Signature/Stamp
    pdf.set_font("helvetica", "I", 12)
    pdf.cell(0, 10, "Signature / Cachet du médecin :", new_x="LMARGIN", new_y="NEXT")
    
    if doctor_profile and doctor_profile.stamp_image_path and os.path.exists(doctor_profile.stamp_image_path):
        # Insert image
        pdf.image(doctor_profile.stamp_image_path, w=50)
    
    pdf_path = f"uploads/ordonnance_{prescription.id}.pdf"
    pdf.output(pdf_path)
    
    return FileResponse(
        path=pdf_path,
        filename=f"ordonnance_{prescription.id}.pdf",
        media_type="application/pdf"
    )

# ==================== ALERTS ====================

@app.get("/alerts")
async def get_my_alerts(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Alert)
        .where(Alert.patient_id == user.id)
        .order_by(Alert.created_at.desc())
    )
    alerts = result.scalars().all()
    return [alert_to_dict(a) for a in alerts]


@app.put("/alerts/{alert_id}/read")
async def mark_alert_read(
    alert_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Alert).where(Alert.id == alert_id, Alert.patient_id == user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(404, "Alerte introuvable.")
    alert.is_read = True
    await db.commit()
    return {"ok": True}


# ==================== DOCTOR ====================

@app.get("/doctor/patients")
async def get_patients(
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.role == "patient"))
    patients = result.scalars().all()
    return [user_to_dict(p) for p in patients]


@app.get("/doctor/patients/{patient_id}")
async def get_patient_dossier(
    patient_id: int,
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    # Get patient
    r = await db.execute(select(User).where(User.id == patient_id, User.role == "patient"))
    patient = r.scalar_one_or_none()
    if not patient:
        raise HTTPException(404, "Patient introuvable.")

    # Get symptoms with NLP
    s_res = await db.execute(
        select(SymptomEntry)
        .where(SymptomEntry.patient_id == patient_id)
        .options(selectinload(SymptomEntry.nlp_analysis))
        .order_by(SymptomEntry.created_at.desc())
    )
    symptoms = s_res.scalars().all()

    # Get prescriptions
    p_res = await db.execute(
        select(Prescription)
        .where(Prescription.patient_id == patient_id)
        .order_by(Prescription.created_at.desc())
    )
    prescriptions = p_res.scalars().all()

    return {
        "patient": user_to_dict(patient),
        "symptoms": [entry_to_dict(e) for e in symptoms],
        "prescriptions": [
            {
                "id": p.id,
                "medication": p.medication,
                "dosage": p.dosage,
                "instructions": p.instructions,
                "created_at": p.created_at.isoformat(),
            }
            for p in prescriptions
        ],
    }


@app.post("/doctor/patients/{patient_id}/prescriptions")
async def add_prescription(
    patient_id: int,
    req: PrescriptionRequest,
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(select(User).where(User.id == patient_id, User.role == "patient"))
    patient = r.scalar_one_or_none()
    if not patient:
        raise HTTPException(404, "Patient introuvable.")

    presc = Prescription(
        patient_id=patient_id,
        doctor_id=doctor.id,
        medication=req.medication,
        dosage=req.dosage,
        instructions=req.instructions,
    )
    db.add(presc)
    await db.commit()
    await db.refresh(presc)
    return {"id": presc.id, "medication": presc.medication, "dosage": presc.dosage}


@app.get("/doctor/alerts")
async def get_doctor_alerts(
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    # Get all alerts for all patients
    result = await db.execute(
        select(Alert, User.name.label("patient_name"))
        .join(User, Alert.patient_id == User.id)
        .order_by(Alert.created_at.desc())
    )
    rows = result.all()
    return [
        {**alert_to_dict(row[0]), "patient_name": row[1]}
        for row in rows
    ]


@app.get("/doctor/profile")
async def get_doctor_profile(
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor.id))
    profile = result.scalar_one_or_none()
    return {
        "has_stamp": bool(profile and profile.stamp_image_path),
        "stamp_path": profile.stamp_image_path if profile else None
    }


@app.post("/doctor/stamp")
async def upload_doctor_stamp(
    file: UploadFile = File(...),
    doctor: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(400, "Le fichier doit être une image.")

    file_ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    file_path = os.path.join(STAMPS_DIR, f"stamp_{doctor.id}_{int(datetime.utcnow().timestamp())}.{file_ext}")
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    result = await db.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor.id))
    profile = result.scalar_one_or_none()
    
    if profile:
        profile.stamp_image_path = file_path
    else:
        profile = DoctorProfile(user_id=doctor.id, stamp_image_path=file_path)
        db.add(profile)
        
    await db.commit()
    return {"message": "Cachet mis à jour avec succès.", "stamp_path": file_path}


# ==================== HEALTH CHECK ====================

@app.get("/")
async def root():
    return {"status": "ok", "app": "SympTrack API", "version": "1.0.0"}
