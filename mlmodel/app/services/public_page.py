"""One bounded public HTTPS GET. Only the opt-in page route uses this transport."""

import asyncio
import ipaddress
import os
import re
import socket
import ssl
import time
from collections import deque
from urllib.parse import quote

import certifi
import h11

MAX_HTML = 512 * 1024
MAX_WIRE = MAX_HTML + 65536
TIMEOUT = 8
TLS = ssl.create_default_context()
TLS.load_verify_locations(cafile=certifi.where())
slots = asyncio.Semaphore(3)
recent = deque()
LOCAL_ORIGINS = {
    f"http://{host}:{port}" for host in ("localhost", "127.0.0.1", "[::1]") for port in (3000, 3001)
}
LOCAL_SUFFIXES = {
    "local",
    "localhost",
    "invalid",
    "test",
    "internal",
    "lan",
    "onion",
    "example",
    "arpa",
    "home",
    "corp",
}


class PageUnavailable(Exception):
    """A fixed user-facing reason. Never pass through third-party response text."""


def permitted(origin: str | None, client: str | None) -> bool:
    if os.getenv("PHISHGUARD_PAGE_CHECKS", "1") == "0":
        return False
    local = client in {"127.0.0.1", "::1"}
    if not origin:
        return local
    allowed = {s.strip() for s in os.getenv("PHISHGUARD_PAGE_ORIGINS", "").split(",") if s.strip()}
    return (local and origin in LOCAL_ORIGINS) or origin in allowed


async def resolve_public(host: str) -> str:
    # Resolve an absolute DNS name once, never use a search domain. Dial only
    # the numeric IPv4 we validated. No OS proxy, redirects, cookies or retries.
    rows = await asyncio.get_running_loop().getaddrinfo(
        host + ".", 443, family=socket.AF_INET, type=socket.SOCK_STREAM
    )
    addresses = [ipaddress.IPv4Address(row[4][0]) for row in rows]
    if not addresses or any(
        not ip.is_global
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_loopback
        or ip.is_link_local
        or str(ip) == "168.63.129.16"
        for ip in addresses
    ):
        raise PageUnavailable("Page checks require a public HTTPS destination.")
    return str(addresses[0])


async def read_html(reader, conn: h11.Connection) -> bytes:
    body = bytearray()
    received = 0
    while True:
        event = conn.next_event()
        if event is h11.NEED_DATA:
            data = await reader.read(16384)
            received += len(data)
            if received > MAX_WIRE:
                raise PageUnavailable("The page exceeds the download limit.")
            conn.receive_data(data)
        elif isinstance(event, h11.Response):
            if 300 <= event.status_code < 400:
                raise PageUnavailable(
                    "The site redirected the request. Redirects are never followed."
                )
            if event.status_code != 200:
                raise PageUnavailable("The site did not return a readable public page.")
            headers = dict(event.headers)
            mime = headers.get(b"content-type", b"").split(b";")[0].strip().lower()
            if (
                mime not in (b"text/html", b"application/xhtml+xml")
                or headers.get(b"content-encoding", b"identity").lower() != b"identity"
                or b"attachment" in headers.get(b"content-disposition", b"").lower()
            ):
                raise PageUnavailable("Only uncompressed HTML pages can be inspected.")
            if int(headers.get(b"content-length", b"0")) > MAX_HTML:
                raise PageUnavailable("The page exceeds the 512 KB inspection limit.")
        elif isinstance(event, h11.Data):
            if len(body) + len(event.data) > MAX_HTML:
                raise PageUnavailable("The page exceeds the 512 KB inspection limit.")
            body.extend(event.data)
        elif isinstance(event, h11.EndOfMessage):
            if not body.strip():
                raise PageUnavailable("The site returned an empty page.")
            return bytes(body)
        elif not isinstance(event, h11.InformationalResponse) or event.status_code == 101:
            raise PageUnavailable("The site did not return a readable public page.")


async def fetch_html(address, host: str) -> bytes:
    suffix = host.rsplit(".", 1)[-1]
    if (
        address.scheme != "https"
        or address.port not in (None, 443)
        or "." not in host
        or not re.fullmatch("[a-z]{2,63}", suffix)
        or suffix in LOCAL_SUFFIXES
        or not address.hostname.isascii()
        or address.username is not None
        or not re.fullmatch("[a-z0-9.-]+", host)
    ):
        raise PageUnavailable(
            "Use a public HTTPS domain on the standard port. Local and numeric addresses are excluded."
        )
    now = time.monotonic()
    while recent and recent[0] <= now - 60:
        recent.popleft()
    if slots.locked() or len(recent) >= 20:
        raise PageUnavailable("Page checks are busy. Try again in a minute.")
    recent.append(now)
    # Send only the path. Query strings and fragments can contain personal tokens.
    path = quote(address.path or "/", safe="/%:@!$&'()*+,;=-._~")
    if not path.startswith("/") or path.startswith("//"):
        raise PageUnavailable("This URL path is unsupported for page inspection.")
    async with slots, asyncio.timeout(TIMEOUT):
        ip = await resolve_public(host)
        reader, writer = await asyncio.open_connection(
            ip, 443, family=socket.AF_INET, ssl=TLS, server_hostname=host, limit=32768
        )
        try:
            conn = h11.Connection(h11.CLIENT, max_incomplete_event_size=32768)
            request = h11.Request(
                method="GET",
                target=path.encode("ascii"),
                headers=[
                    ("Host", host),
                    ("Accept", "text/html,application/xhtml+xml"),
                    ("Accept-Encoding", "identity"),
                    ("User-Agent", "PhishGuard/3.1 page check"),
                    ("Connection", "close"),
                ],
            )
            writer.write(conn.send(request) + conn.send(h11.EndOfMessage()))
            await writer.drain()
            return await read_html(reader, conn)
        finally:
            writer.close()
