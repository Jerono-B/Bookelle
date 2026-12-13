import base64
import time
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

import requests
from django.conf import settings


class MpesaError(Exception):
    pass


_tokens = {}  # consumer key -> (token, expiry time)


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


def credentials_for(store):
    """The payment details to use for one store's orders."""
    from .models import StorePaymentAccount

    acct = StorePaymentAccount.objects.filter(store=store).first()
    if acct and acct.is_active and acct.is_configured:
        s = acct.get_secrets()
        return {
            "consumer_key": s["consumer_key"],
            "consumer_secret": s["consumer_secret"],
            "passkey": s["passkey"],
            "shortcode": acct.shortcode,
            "party_b": acct.party_b,
            "transaction_type": acct.transaction_type,
        }
    if settings.MPESA_ENV == "sandbox":
        # Development fallback so testing works before a store has its own account
        return {
            "consumer_key": settings.MPESA_CONSUMER_KEY,
            "consumer_secret": settings.MPESA_CONSUMER_SECRET,
            "passkey": settings.MPESA_PASSKEY,
            "shortcode": settings.MPESA_SHORTCODE,
            "party_b": settings.MPESA_PARTY_B,
            "transaction_type": settings.MPESA_TRANSACTION_TYPE,
        }
    raise MpesaError("This store hasn't set up payments yet. Please contact Bookelle.")


def get_access_token(consumer_key, consumer_secret, force=False):
    cached = _tokens.get(consumer_key)
    if cached and not force and time.time() < cached[1]:
        return cached[0]
    try:
        res = requests.get(
            f"{_base_url()}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(consumer_key, consumer_secret),
            timeout=20,
        )
    except requests.RequestException:
        raise MpesaError("M-Pesa is not responding. Please try again in a moment.")
    if res.status_code != 200:
        print("Daraja OAuth status:", res.status_code)
        print("Daraja OAuth response:", res.text[:500])
        raise MpesaError("Could not connect to M-Pesa with these credentials.")

    data = res.json()
    token = data["access_token"]
    _tokens[consumer_key] = (
     token,
    time.time() + int(data.get("expires_in", 3599)) - 60
)
    return token


def stk_push(*, creds, phone, amount, reference, description):
    """Asks Safaricom to show the M-Pesa PIN prompt on the customer's phone."""
    amount = Decimal(amount)
    if amount != amount.to_integral_value() or amount < 1:
        raise MpesaError("M-Pesa needs the order total to be a whole number of shillings.")

    timestamp = datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")
    password = base64.b64encode(
        f"{creds['shortcode']}{creds['passkey']}{timestamp}".encode()
    ).decode()

    payload = {
        "BusinessShortCode": creds["shortcode"],
        "Password": password,
        "Timestamp": timestamp,
        "TransactionType": creds["transaction_type"],
        "Amount": int(amount),
        "PartyA": phone,
        "PartyB": creds["party_b"],
        "PhoneNumber": phone,
        "CallBackURL": settings.MPESA_CALLBACK_URL,
        "AccountReference": reference[:12],
        "TransactionDesc": description[:13],
    }
    try:
        token = get_access_token(creds["consumer_key"], creds["consumer_secret"])
        res = requests.post(
            f"{_base_url()}/mpesa/stkpush/v1/processrequest",
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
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