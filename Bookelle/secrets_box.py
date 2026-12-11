"""Encrypts store payment credentials before they are saved to the database."""
import json

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings


def _fernet():
    key = settings.PAYMENT_ENCRYPTION_KEY
    if not key:
        raise RuntimeError("PAYMENT_ENCRYPTION_KEY is not set in .env")
    return Fernet(key.encode())


def encrypt_json(data: dict) -> str:
    return _fernet().encrypt(json.dumps(data).encode()).decode()


def decrypt_json(token: str) -> dict:
    if not token:
        return {}
    try:
        return json.loads(_fernet().decrypt(token.encode()))
    except InvalidToken:
        return {}