"""Offline page fixtures. These tests never resolve or visit real sites."""

import asyncio
import os
import socket
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, Mock, patch

import h11

from app.services.analysis import parse_address
from app.services.page_check import assess_page, inspect_html
from app.services.public_page import (
    MAX_HTML,
    PageUnavailable,
    fetch_html,
    permitted,
    read_html,
    recent,
    resolve_public,
)


class PageTests(IsolatedAsyncioTestCase):
    def setUp(self):
        self.target = parse_address("https://example.org/")
        recent.clear()

    async def test_static_login_is_not_itself_phishing(self):
        body = b"""<html><script>urgent account locked</script><body>
        <form method="post" action="/session"><input type="password"></form>
        <a href="/help">Contact support</a></body></html>"""
        page, findings = inspect_html(body, *self.target)
        self.assertEqual(page.status, "checked")
        self.assertEqual((page.forms, page.links, page.sensitive_fields), (1, 1, 1))
        self.assertFalse(findings)

    async def test_context_elevates_risk_without_exposing_page_data(self):
        body = b"""<body>Final warning. Account locked.
        <form action="http://other.example/unused" method="post">
        <input type="password" value="private-value"></form>
        <a href="https://different.example/">https://example.org/</a></body>"""
        with patch("app.services.page_check.fetch_html", return_value=body):
            result = await assess_page(*self.target)
        self.assertEqual(result.status, "malicious")
        self.assertEqual(
            {f.category for f in result.findings}
            & {"Unencrypted form", "External form", "Pressure", "Misleading link"},
            {"Unencrypted form", "External form", "Pressure", "Misleading link"},
        )
        for hidden in ("private-value", "other.example", "/unused", "different.example"):
            self.assertNotIn(hidden, result.model_dump_json())

    async def test_partial_or_failed_never_safe(self):
        for value in [b"<script>ignore</script>", b"<body>Short</body>"]:
            with patch("app.services.page_check.fetch_html", return_value=value):
                result = await assess_page(*self.target)
                self.assertEqual(result.page.status, "limited")
                self.assertNotEqual(result.status, "safe")
        with patch("app.services.page_check.fetch_html", side_effect=TimeoutError("hidden")):
            result = await assess_page(*self.target)
            self.assertEqual(result.page.status, "unavailable")
            self.assertNotIn("hidden", result.model_dump_json())
            self.assertNotEqual(result.status, "safe")

    async def test_no_attempt_for_unsupported_targets(self):
        with patch("app.services.public_page.resolve_public") as resolve:
            for url in (
                "localhost",
                "127.0.0.1",
                "[::1]",
                "office.local",
                "example.org:8443",
                "http://example.org",
                "site.invalid",
            ):
                result = await assess_page(*parse_address(url))
                self.assertEqual(result.page.status, "unavailable")
                self.assertNotEqual(result.status, "safe")
            await assess_page(*self.target, allowed=False)
            resolve.assert_not_called()

    async def test_dns_rejects_non_public_and_mixed_answers(self):
        def row(ip):
            return (socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, 443))

        for address in [
            "0.0.0.0",
            "10.0.0.1",
            "127.0.0.1",
            "169.254.169.254",
            "192.168.0.1",
            "224.0.0.1",
            "168.63.129.16",
            "100.64.0.1",
        ]:
            with (
                patch.object(
                    asyncio.get_running_loop(),
                    "getaddrinfo",
                    return_value=[row("93.184.216.34"), row(address)],
                ),
                self.assertRaises(PageUnavailable),
            ):
                await resolve_public("example.org")

    async def test_pinned_address_and_query_privacy(self):
        reader = asyncio.StreamReader()
        reader.feed_data(
            b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 6\r\n\r\nsample"
        )
        reader.feed_eof()
        with (
            patch(
                "app.services.public_page.resolve_public", return_value="93.184.216.34"
            ) as resolve,
            patch("asyncio.open_connection") as connect,
        ):
            writer = Mock()
            writer.drain = AsyncMock()
            connect.return_value = (reader, writer)
            target = parse_address("https://example.org/report?token=secret#ignored")
            self.assertEqual(await fetch_html(*target), b"sample")
            resolve.assert_awaited_once_with("example.org")
            self.assertEqual(connect.await_args.args, ("93.184.216.34", 443))
            self.assertEqual(connect.await_args.kwargs["server_hostname"], "example.org")
            self.assertTrue(connect.await_args.kwargs["ssl"].check_hostname)
            request = writer.write.call_args.args[0]
            self.assertTrue(request.startswith(b"GET /report HTTP/1.1"))
            for value in (b"secret", b"ignored", b"Cookie:", b"Authorization:"):
                self.assertNotIn(value, request)
            writer.close.assert_called_once()
            page, _ = inspect_html(
                b"<p>Public example website with sufficient readable page text.</p>", *target
            )
            self.assertEqual(page.status, "limited")

    async def test_response_limits_and_redirects(self):
        for response in [
            b"302 Found\r\nLocation: https://other.example/",
            b"200 OK\r\nContent-Type: image/jpeg",
            b"200 OK\r\nContent-Type: text/html\r\nContent-Encoding: gzip",
            b"200 OK\r\nContent-Type: text/html\r\nContent-Length: " + str(MAX_HTML + 1).encode(),
            b"200 OK\r\nContent-Type: text/html\r\n\r\n" + b"x" * (MAX_HTML + 1),
        ]:
            reader = asyncio.StreamReader()
            reader.feed_data(b"HTTP/1.1 " + response + b"\r\n\r\n")
            reader.feed_eof()
            conn = h11.Connection(h11.CLIENT)
            conn.send(h11.Request(method="GET", target="/", headers=[("Host", "example.org")]))
            conn.send(h11.EndOfMessage())
            with self.assertRaises(PageUnavailable):
                await read_html(reader, conn)

    async def test_browser_origin_and_kill_switch(self):
        with patch.dict(os.environ, {"PHISHGUARD_PAGE_ORIGINS": "", "PHISHGUARD_PAGE_CHECKS": "1"}):
            self.assertTrue(permitted("http://localhost:3000", "127.0.0.1"))
            self.assertFalse(permitted("https://other.example", "127.0.0.1"))
            self.assertFalse(permitted(None, "192.168.1.12"))
            os.environ["PHISHGUARD_PAGE_CHECKS"] = "0"
            self.assertFalse(permitted(None, "127.0.0.1"))

    async def test_challenge_is_not_a_clean_page(self):
        response = (
            b"<p>Please enable JavaScript and cookies to continue to the requested website.</p>"
        )
        with patch("app.services.page_check.fetch_html", return_value=response):
            result = await assess_page(*self.target)
            self.assertEqual(result.page.status, "limited")
            self.assertNotEqual(result.status, "safe")
