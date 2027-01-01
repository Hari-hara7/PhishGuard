"""Render a copy of public markup. Browser requests never reach the network."""

import asyncio
import os
import sys
from dataclasses import dataclass
from urllib.parse import quote, urljoin

import h11
from lxml import html

from app.services.analysis import parse_address
from app.services.public_page import MAX_HTML, PageUnavailable, fetch_html

MAX_FILES = 8
MAX_BUNDLE = 4 * 1024 * 1024
RENDER_SLOT = asyncio.Semaphore(1)
CSP = (
    "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; "
    "connect-src 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; "
    "object-src 'none'; base-uri 'self'; sandbox allow-scripts allow-same-origin"
)
EXECUTABLE = {"", "module", "text/javascript", "application/javascript", "application/ecmascript", "text/ecmascript"}


@dataclass
class Snapshot:
    markup: bytes
    files: int
    incomplete: bool


def script_plan(content, url, host):
    """Allow only script files declared by the original HTML, never JS-generated URLs."""
    tree = html.fromstring(content, parser=html.HTMLParser(no_network=True, huge_tree=False))
    base = tree.find(".//base[@href]")
    root = urljoin(url, base.get("href", "")) if base is not None else url
    paths = {}
    runnable = False
    for node in tree.iter("script"):
        if node.get("type","").partition(";")[0].lower().strip() not in EXECUTABLE:
            continue
        src = node.get("src","").strip()
        runnable |= bool(src or (node.text or "").strip())
        if not src or len(src)>4096:
            continue
        try:
            addr, target = parse_address(urljoin(root,src))
        except ValueError:
            continue
        if (target==host and addr.scheme=="https" and addr.port in (443,None)
                and addr.path.lower().endswith((".js",".mjs")) and not addr.path.startswith("//")):
            paths.setdefault(addr.path,addr)
            if len(paths)>=MAX_FILES:
                break
    return runnable, list(paths.values())


async def collect_scripts(paths,host):
    # No cookies, no query strings and no redirects. Reuse the verified public transport.
    files = {}
    remaining = MAX_BUNDLE
    for path in paths:
        try:
            body = await fetch_html(path,host,script=True)
        except (PageUnavailable,OSError,ValueError,h11.ProtocolError):
            continue
        if len(body)>remaining:
            break
        key = quote(path.path,safe="/%:@!$&'()*+,;=-._~")
        files[key]=body
        remaining -= len(body)
    return files


# Use a separate JS world so the page cannot replace the DOM methods used for extraction.
# Strip field contents before any markup leaves the browser. Never return this DOM to a client.
DOM_SNAPSHOT = r"""(() => {
  const root = document.documentElement;
  if (!root || document.getElementsByTagName('*').length > 12000) return null;
  const copy = root.cloneNode(true);
  copy.querySelectorAll('script,style,noscript,template').forEach(n=>n.remove());
  copy.querySelectorAll('input,button,textarea,select,option').forEach(n=>{
    n.removeAttribute('value');
    if (n.localName === 'textarea') n.textContent = '';
  });
  const result = copy.outerHTML;
  return result.length <= 524288 ? result : null;
})()"""


async def offline_browser(content, url, host, files):
    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        channel = os.getenv("PHISHGUARD_BROWSER", "chrome" if sys.platform=="win32" else "")
        if channel not in ("","chrome","msedge","chromium"):
            raise PageUnavailable("The browser configuration is unavailable.")
        browser = await pw.chromium.launch(
            channel=channel or None, headless=True, chromium_sandbox=True,
            timeout=8000,
            args=["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND",
                  "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
                  "--deny-permission-prompts","--js-flags=--max-old-space-size=96"],
        )
        try:
            context = await browser.new_context(
                offline=True, service_workers="block", accept_downloads=False, permissions=[]
            )
            served = False
            incomplete = False
            used = set()
            requests = 0

            async def respond(route):
                nonlocal served, incomplete, requests
                request=route.request
                requests+=1
                if not served and request.resource_type=="document" and request.method=="GET":
                    served=True
                    await route.fulfill(status=200,body=content,headers={
                        "content-type":"text/html; charset=utf-8",
                        "content-security-policy":CSP,
                        "referrer-policy":"no-referrer",
                        "x-dns-prefetch-control":"off",
                    })
                    return
                if requests<=64 and request.resource_type=="script" and request.method=="GET":
                    try:
                        address, target=parse_address(request.url)
                        if (address.scheme=="https" and target==host and address.port in (None,443)
                            and address.path in files):
                            used.add(address.path)
                            await route.fulfill(status=200,content_type="application/javascript",body=files[address.path])
                            return
                    except ValueError:
                        pass
                if request.resource_type in ("document","script","fetch","xhr"):
                    incomplete=True
                await route.abort()

            def failed(_):
                nonlocal incomplete
                incomplete=True

            await context.route("**/*",respond)
            await context.route_web_socket("**/*",lambda ws:ws.close())
            page=await context.new_page()
            page.on("pageerror",failed)
            async with asyncio.timeout(6):
                await page.goto(url,wait_until="domcontentloaded",timeout=4500)
                # Allow deferred components and short timers to mount; bound the entire visit.
                await asyncio.sleep(1.5)
                session=await context.new_cdp_session(page)
                frame=(await session.send("Page.getFrameTree"))["frameTree"]["frame"]["id"]
                world=await session.send("Page.createIsolatedWorld",{"frameId":frame,"worldName":"phishguard"})
                response=await session.send("Runtime.evaluate",{
                    "expression":DOM_SNAPSHOT, "contextId":world["executionContextId"], "returnByValue":True
                })
                markup=response["result"].get("value")
                if not served or not markup or len(markup.encode())>MAX_HTML:
                    raise PageUnavailable("Rendered content was empty or too large.")
                return Snapshot(markup.encode(),len(used),incomplete)
        finally:
            await asyncio.wait_for(browser.close(),timeout=3)


def run_browser(content,url,host,files):
    # A dedicated event loop supports subprocesses even when the API uses a Windows selector loop.
    return asyncio.run(offline_browser(content,url,host,files))


async def render(content, address, host):
    url="https://"+host+(address.path or "/")
    runnable, paths=await asyncio.to_thread(script_plan,content,url,host)
    if not runnable:
        return None
    if os.getenv("PHISHGUARD_JS_RENDERING","1")=="0":
        raise PageUnavailable("JavaScript rendering is disabled on this server.")
    if RENDER_SLOT.locked():
        raise PageUnavailable("The JavaScript renderer is busy. Try again shortly.")
    async with RENDER_SLOT:
        try:
            async with asyncio.timeout(10):
                files=await collect_scripts(paths,host)
            return await asyncio.to_thread(run_browser,content,url,host,files)
        except PageUnavailable:
            raise
        except Exception as error:  # noqa: BLE001 - keep browser and subprocess details private
            raise PageUnavailable("JavaScript rendering was unavailable or exceeded its time limit.") from error
