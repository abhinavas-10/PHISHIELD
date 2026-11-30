"""Apply migrations to an explicitly selected SQLite database."""

import argparse
import importlib.util
import os
import sqlite3
from pathlib import Path

from config import BASE_DIR


MIGRATION_DIR = BASE_DIR / "migrations" / "versions"


def migrate(database_path):
    target = Path(database_path).expanduser().resolve()
    production_path = (BASE_DIR / "database.db").resolve()
    if target == production_path:
        raise ValueError(
            "Refusing to migrate backend/database.db. Run against a verified copy."
        )
    if not target.is_file():
        raise FileNotFoundError(f"Database does not exist: {target}")

    connection = sqlite3.connect(target)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute(
            """CREATE TABLE IF NOT EXISTS schema_migrations (
                revision TEXT PRIMARY KEY,
                applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"""
        )
        applied = {
            row[0]
            for row in connection.execute("SELECT revision FROM schema_migrations")
        }
        for migration_path in sorted(MIGRATION_DIR.glob("*.py")):
            spec = importlib.util.spec_from_file_location(
                migration_path.stem, migration_path
            )
            migration = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(migration)
            if migration.revision in applied:
                continue
            with connection:
                migration.upgrade(connection)
                connection.execute(
                    "INSERT INTO schema_migrations (revision) VALUES (?)",
                    (migration.revision,),
                )
        violations = connection.execute("PRAGMA foreign_key_check").fetchall()
        if violations:
            raise RuntimeError(f"Foreign key check failed: {violations}")
    finally:
        connection.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--database",
        required=True,
        help="Explicit SQLite database path. Production database is refused.",
    )
    arguments = parser.parse_args()
    migrate(arguments.database)
