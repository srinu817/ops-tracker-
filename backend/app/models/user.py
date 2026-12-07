from sqlalchemy import Column, Integer, String, Boolean
from app.database.connection import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    full_name = Column(String(100), nullable=False)

    email = Column(
        String(255),
        unique=True,
        nullable=False,
        index=True
    )

    hashed_password = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False, default="User", server_default="User")
    department = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)