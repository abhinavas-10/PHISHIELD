import re
from flask import Blueprint, jsonify, request, session
from flask import current_app
import secrets
from sqlalchemy.exc import IntegrityError

from extensions import db, limiter
from models.user import User

auth_bp = Blueprint("auth", __name__)
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def current_user():
    user_id = session.get("user_id")
    return db.session.get(User, user_id) if user_id else None


@auth_bp.get("/auth/csrf")
def csrf_token():
    nonce = session.get("_csrf_nonce")
    if not nonce:
        nonce = secrets.token_urlsafe(32)
        session["_csrf_nonce"] = nonce
    token = current_app.extensions["phishield_csrf_serializer"].dumps(nonce)
    return jsonify(status="success", csrf_token=token)


@auth_bp.get("/auth/me")
def me():
    user = current_user()
    return jsonify(status="success", data={"user": {"id": user.id, "email": user.email} if user else None})


@auth_bp.post("/auth/register")
@limiter.limit("5 per hour")
def register():
    data = request.get_json(silent=True)
    email = data.get("email", "").strip().lower() if isinstance(data, dict) and isinstance(data.get("email"), str) else ""
    password = data.get("password", "") if isinstance(data, dict) else ""
    if len(email) > 254 or not EMAIL_PATTERN.fullmatch(email) or not isinstance(password, str) or len(password) < 12 or len(password) > 1024:
        return jsonify(status="error", message="Enter a valid email and a password between 12 and 1,024 characters."), 400
    user = User(email=email)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify(status="error", message="An account with that email already exists."), 409
    session.clear()
    session["user_id"] = user.id
    session["_csrf_nonce"] = secrets.token_urlsafe(32)
    return jsonify(status="success", data={"user": {"id": user.id, "email": user.email}}), 201


@auth_bp.post("/auth/login")
@limiter.limit("10 per minute")
def login():
    data = request.get_json(silent=True)
    email = data.get("email", "").strip().lower() if isinstance(data, dict) and isinstance(data.get("email"), str) else ""
    password = data.get("password", "") if isinstance(data, dict) else ""
    user = User.query.filter_by(email=email).first()
    if not user or not isinstance(password, str) or not user.check_password(password):
        return jsonify(status="error", message="Email or password is incorrect."), 401
    session.clear()
    session["user_id"] = user.id
    session["_csrf_nonce"] = secrets.token_urlsafe(32)
    return jsonify(status="success", data={"user": {"id": user.id, "email": user.email}})


@auth_bp.post("/auth/logout")
def logout():
    session.clear()
    return jsonify(status="success", message="You have been signed out.")
