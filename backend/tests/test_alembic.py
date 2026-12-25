from pathlib import Path

from alembic.config import Config

BACKEND_DIR = Path(__file__).resolve().parents[1]


def test_alembic_config_loads_and_points_to_migrations():
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    script_location = config.get_main_option("script_location")
    assert script_location
    location = Path(script_location.replace("%(here)s", str(BACKEND_DIR)))
    assert (location / "env.py").is_file()
    assert (location / "script.py.mako").is_file()
    assert (location / "versions").is_dir()


def test_alembic_ini_has_no_database_url():
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    assert config.get_main_option("sqlalchemy.url") is None
