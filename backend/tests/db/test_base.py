"""Tests for the shared SQLAlchemy declarative base."""

from sqlalchemy.orm import DeclarativeBase

from app.db.base import Base


def test_base_is_a_sqlalchemy_declarative_base() -> None:
    assert issubclass(Base, DeclarativeBase)


def test_base_exposes_shared_metadata() -> None:
    assert Base.metadata is not None
    assert Base.metadata.naming_convention is not None
