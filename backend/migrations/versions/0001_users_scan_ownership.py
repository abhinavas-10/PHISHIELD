"""Create users and add nullable scan ownership."""

revision = "0001_users_scan_ownership"


def upgrade(connection):
    connection.execute(
        """CREATE TABLE users (
            id INTEGER NOT NULL PRIMARY KEY,
            email VARCHAR(254) NOT NULL UNIQUE,
            password_hash VARCHAR(512) NOT NULL,
            created_at DATETIME NOT NULL
        )"""
    )
    connection.execute("CREATE INDEX ix_users_email ON users (email)")
    connection.execute(
        "ALTER TABLE prediction_history ADD COLUMN user_id INTEGER "
        "REFERENCES users (id) ON DELETE SET NULL"
    )
    connection.execute(
        "CREATE INDEX ix_prediction_history_user_id "
        "ON prediction_history (user_id)"
    )


def downgrade(connection):
    connection.execute("DROP INDEX ix_prediction_history_user_id")
    connection.execute(
        """CREATE TABLE prediction_history_new (
            id INTEGER NOT NULL PRIMARY KEY,
            url VARCHAR(2048) NOT NULL,
            prediction VARCHAR(20) NOT NULL,
            confidence FLOAT NOT NULL,
            risk VARCHAR(20) NOT NULL,
            reason TEXT NOT NULL,
            created_at DATETIME NOT NULL
        )"""
    )
    connection.execute(
        """INSERT INTO prediction_history_new
        (id, url, prediction, confidence, risk, reason, created_at)
        SELECT id, url, prediction, confidence, risk, reason, created_at
        FROM prediction_history"""
    )
    connection.execute("DROP TABLE prediction_history")
    connection.execute(
        "ALTER TABLE prediction_history_new RENAME TO prediction_history"
    )
    connection.execute("DROP INDEX ix_users_email")
    connection.execute("DROP TABLE users")
