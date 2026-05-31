"""
TRANSCO Power Purchase Decision-Support System
Backend Database Models — SQLAlchemy + SQLite
"""

from sqlalchemy import create_engine, Column, Integer, Float, String, Boolean, DateTime, JSON, Text
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./transco.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class GeneratorDB(Base):
    __tablename__ = "generators"
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)   # 'state' | 'central' | 'ipp'
    cost = Column(Float, nullable=False)
    min_capacity = Column(Float, nullable=False)
    max_capacity = Column(Float, nullable=False)
    ramp_rate = Column(Float, nullable=False)
    fuel_type = Column(String, default="coal")
    plant = Column(String, default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MarketDB(Base):
    __tablename__ = "markets"
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    max_capacity = Column(Float, nullable=False)
    is_active = Column(Boolean, default=True)


class DispatchBlockDB(Base):
    __tablename__ = "dispatch_blocks"
    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String, nullable=False)
    block = Column(Integer, nullable=False)
    time_str = Column(String)
    demand = Column(Float)
    solar = Column(Float)
    wind = Column(Float)
    hydro = Column(Float)
    ipp = Column(Float)
    thermal_total = Column(Float)
    market_buy_rtm = Column(Float, default=0)
    market_buy_iex = Column(Float, default=0)
    market_buy_pxil = Column(Float, default=0)
    market_sell_rtm = Column(Float, default=0)
    market_sell_iex = Column(Float, default=0)
    market_sell_pxil = Column(Float, default=0)
    unserved_shortage = Column(Float, default=0)
    curtailment = Column(Float, default=0)
    total_cost = Column(Float)
    marginal_cost = Column(Float)
    generator_outputs = Column(JSON)
    warnings = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)


class AlertDB(Base):
    __tablename__ = "alerts"
    id = Column(String, primary_key=True)
    date = Column(String, nullable=False)
    block = Column(Integer, nullable=False)
    alert_type = Column(String)     # 'info' | 'warning' | 'critical' | 'success'
    category = Column(String)       # 'weather' | 'shortage' | 'surplus' | 'market' | 'system'
    message = Column(Text)
    detail = Column(Text)
    action_required = Column(Boolean, default=False)
    approved = Column(Boolean, default=False)
    rejected = Column(Boolean, default=False)
    action_details = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime)


class MarketPriceDB(Base):
    __tablename__ = "market_prices"
    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String, nullable=False)
    block = Column(Integer, nullable=False)
    market_id = Column(String, nullable=False)
    buy_price = Column(Float)
    sell_price = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)


class ExcelUploadDB(Base):
    __tablename__ = "excel_uploads"
    id = Column(Integer, primary_key=True, autoincrement=True)
    filename = Column(String)
    upload_date = Column(DateTime, default=datetime.utcnow)
    record_count = Column(Integer)
    status = Column(String, default="pending")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_tables():
    Base.metadata.create_all(bind=engine)
