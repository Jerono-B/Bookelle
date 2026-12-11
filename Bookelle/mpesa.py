import base64
import time
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

import requests
from django.conf import settings


class MpesaError(Exception):
    pass


_token = {"value": "", "expires": 0.0}


def _base_url():
    if settings.MPESA_ENV == "production":
        return "https://api.safaricom.co.ke"
    return "https://sandbox.safaricom.co.ke"


def normalize_phone(raw):
    """Turns 0712345678, 712345678 or +254712345678 into 254712345678."""
    digits = "".join(ch for ch in str(raw) if ch.isdigit())
    if len(digits) == 10 and digits[0] == "0":
        digits = "254" + digits[1:]
    elif len(digits) == 9 and digits[0] in "71":
        digits = "254" + digits
    if not (len(digits) == 12 and digits.startswith("254")):
        raise MpesaError("Enter a valid Safaricom number, for example 0712345678.")
    return digits


def get_access_token():
    if _token["value"] and time.time() < _token["expires"]:
        return _token["value"]
    try:
        res = requests.get(
            f"{_base_url()}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
            timeout=20,
        )
    except requests.RequestException:
        raise MpesaError("M-Pesa is not responding. Please try again in a moment.")
    if res.status_code != 200:
        raise MpesaError("Could not connect to M-Pesa. Please try again later.")
    data = res.json()
    _token["value"] = data["access_token"]
    _token["expires"] = time.time() + int(data.get("expires_in", 3599)) - 60
    return _token["value"]


def stk_push(*, phone, amount, reference, description):
    """Asks Safaricom to show the M-Pesa PIN prompt on the customer's phone."""
    amount = Decimal(amount)
    if amount != amount.to_integral_value() or amount < 1:
        raise MpesaError("M-Pesa needs the order total to be a whole number of shillings.")

    timestamp = datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")
    password = base64.b64encode(
        f"{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}".encode()
    ).decode()

    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": password,
        "Timestamp": timestamp,
        "TransactionType": settings.MPESA_TRANSACTION_TYPE,
        "Amount": int(amount),
        "PartyA": phone,
        "PartyB": settings.MPESA_PARTY_B,
        "PhoneNumber": phone,
        "CallBackURL": settings.MPESA_CALLBACK_URL,
        "AccountReference": reference[:12],
        "TransactionDesc": description[:13],
    }
    try:
        res = requests.post(
            f"{_base_url()}/mpesa/stkpush/v1/processrequest",
            json=payload,
            headers={"Authorization": f"Bearer {get_access_token()}"},
            timeout=30,
        )
        data = res.json()
    except (requests.RequestException, ValueError):
        raise MpesaError("M-Pesa is not responding. Please try again in a moment.")

    if res.status_code != 200 or str(data.get("ResponseCode")) != "0":
        raise MpesaError(
            data.get("errorMessage")
            or data.get("ResponseDescription")
            or "M-Pesa rejected the request."
        )
    return data