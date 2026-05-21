from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy import String, Float, Boolean, DateTime, ForeignKey, Text, Integer
from datetime import datetime

DATABASE_URL = "sqlite+aiosqlite:///./symptrack.db"

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20))  # 'patient' | 'doctor'
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    symptoms: Mapped[list["SymptomEntry"]] = relationship(back_populates="patient", foreign_keys="SymptomEntry.patient_id")
    prescriptions: Mapped[list["Prescription"]] = relationship(back_populates="patient", foreign_keys="Prescription.patient_id")
    alerts: Mapped[list["Alert"]] = relationship(back_populates="patient", foreign_keys="Alert.patient_id")


class SymptomEntry(Base):
    __tablename__ = "symptom_entries"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    description: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    patient: Mapped["User"] = relationship(back_populates="symptoms", foreign_keys=[patient_id])
    nlp_analysis: Mapped["NLPAnalysis | None"] = relationship(back_populates="entry", uselist=False)


class NLPAnalysis(Base):
    __tablename__ = "nlp_analyses"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("symptom_entries.id"), unique=True)
    entities_json: Mapped[str] = mapped_column(Text, default="[]")  # JSON list
    diagnoses_json: Mapped[str] = mapped_column(Text, default="[]")  # JSON list
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    risk_level: Mapped[str] = mapped_column(String(20), default="LOW")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    entry: Mapped["SymptomEntry"] = relationship(back_populates="nlp_analysis")


class Prescription(Base):
    __tablename__ = "prescriptions"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    doctor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    medication: Mapped[str] = mapped_column(String(200))
    dosage: Mapped[str] = mapped_column(String(200))
    instructions: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    patient: Mapped["User"] = relationship(back_populates="prescriptions", foreign_keys=[patient_id])
    doctor: Mapped["User"] = relationship(foreign_keys=[doctor_id])


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(String(20))  # 'CRITICAL' | 'REMINDER'
    message: Mapped[str] = mapped_column(Text)
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    patient: Mapped["User"] = relationship(back_populates="alerts", foreign_keys=[patient_id])


class DoctorProfile(Base):
    __tablename__ = "doctor_profiles"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    stamp_image_path: Mapped[str] = mapped_column(String(255))

    user: Mapped["User"] = relationship(foreign_keys=[user_id])


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
