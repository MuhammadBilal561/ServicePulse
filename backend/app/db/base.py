from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy models.

    Future models must inherit from this class so that Alembic autogenerate
    can detect them through Base.metadata.
    """
