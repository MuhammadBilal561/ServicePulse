import os

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

# Tests do not use a real database. Set a local URL with no credentials
# before importing the app so settings validation passes.
os.environ.setdefault(
    "DATABASE_URL", "postgresql+psycopg://servicepulse@localhost:5432/servicepulse"
)

from app.db.session import get_db  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)


class FakeResult:
    def __init__(self, value: int) -> None:
        self._value = value

    def scalar_one(self) -> int:
        return self._value


class FakeSession:
    def __init__(self, value: int = 1, error: Exception | None = None) -> None:
        self._value = value
        self._error = error

    def execute(self, statement):
        if self._error is not None:
            raise self._error
        return FakeResult(self._value)


def teardown_function():
    app.dependency_overrides.clear()


def test_health_without_database():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_health_db_ok():
    def override_ok():
        yield FakeSession(1)

    app.dependency_overrides[get_db] = override_ok
    response = client.get("/health/db")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_health_db_unavailable_returns_503():
    def override_fail():
        error = OperationalError("SELECT 1", {}, Exception("database down"))
        yield FakeSession(error=error)

    app.dependency_overrides[get_db] = override_fail
    response = client.get("/health/db")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}


def test_health_db_unexpected_result_returns_503():
    def override_wrong_value():
        yield FakeSession(0)

    app.dependency_overrides[get_db] = override_wrong_value
    response = client.get("/health/db")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
