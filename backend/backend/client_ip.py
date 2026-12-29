"""
Resolve the real client IP, without trusting forgeable headers.

X-Forwarded-For can be set by anyone, so it is only used when
``TRUSTED_PROXY_COUNT`` says how many reverse proxies sit in front of the API.
Each trusted proxy appends the address it received the request from, so the
client's address is the Nth entry from the *right*; anything to its left was
supplied by the client and is ignored.


file: backend/backend/client_ip.py
"""

from backend.settings import settings
from starlette.requests import HTTPConnection


def get_client_ip(request: HTTPConnection) -> str:
    peer = request.client.host if request.client else "unknown"
    proxies = settings.trusted_proxy_count
    if proxies <= 0:
        return peer

    hops = [h.strip() for h in request.headers.get("x-forwarded-for", "").split(",") if h.strip()]
    if len(hops) >= proxies:
        return hops[-proxies]
    return peer  # header shorter than expected: not from our proxy chain, don't trust it
