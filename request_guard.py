"""What stands in front of this pack's own server routes (request_guard.install) and in front of the addresses they call.

Requests: a web site open in the user's browser can send requests to ComfyUI on the same PC. ComfyUI's own check for that is off as soon
as ComfyUI runs with --enable-cors-header, so this pack checks for itself. Refused are
  - a page of another web site (its Origin is neither this page's address, nor on this PC / the local network, nor allowed), and
  - a web site whose name was pointed at this PC (DNS rebinding): its Origin and Host agree, but the name is a public one without TLS.
Everything else works as before: the ComfyUI page on this PC, another PC or a phone, a tunnel or RunPod (https), the web apps, and
programs that are not browsers. More addresses are allowed with ComfyUI's --enable-cors-header or "allowed_origins" in
<ComfyUI user folder>/tj_reflib.json (the list ComfyUI-TJ_NODE uses too): {"allowed_origins": ["https://studio.example.com"]}

Addresses: LLM servers may be on this PC, the local network or the internet (https only), never a cloud machine's metadata service;
pictures are downloaded from public addresses only."""
import http.client
import ipaddress
import json
import logging
import os
import socket
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from aiohttp import web

METADATA = {ipaddress.ip_address("fd00:ec2::254"), ipaddress.ip_address("100.100.100.200")}


# ── requests ────────────────────────────────────────────────────────────────────────
def _split(address):
    """(scheme, name) of an Origin / Referer, or of "//host:port"; ("", "") when it is not an address."""
    try:
        u = urlsplit(address.strip().lower())
        return u.scheme, (u.hostname or "").rstrip(".")
    except ValueError:
        return "", ""


def _ip(name):
    try:
        ip = ipaddress.ip_address(str(name or "").split("%")[0])
    except ValueError:
        return None
    return getattr(ip, "ipv4_mapped", None) or ip


def _local_name(name):
    """A name no web site on the internet can have: this PC, a local network address, or a name without a public domain."""
    ip = _ip(name)
    if ip is not None:
        return not ip.is_global
    return bool(name) and ("." not in name or name.endswith((".localhost", ".local")))


def refusal(method, headers, remote, allowed=lambda: ()):
    """None when the request may go on, else the reason. `allowed` gives the extra addresses ("*" = all)."""
    if headers.get("Sec-Fetch-Site") == "same-origin":      # the browser's own word; a page cannot set it
        return None
    origin = headers.get("Origin") or ("" if method in ("GET", "HEAD") else headers.get("Referer") or "")
    if not origin:
        return None                                         # a program, or a browser only reading
    scheme, name = _split(origin)
    host = _split("//" + headers.get("Host", ""))[1]
    if _local_name(name):
        return None
    same = bool(name) and name in (host, _split("//" + headers.get("X-Forwarded-Host", ""))[1])
    ip = _ip(remote)
    rebound = same and scheme == "http" and _ip(name) is None and ip is not None and ip.is_loopback
    if same and not rebound:
        return None
    listed = allowed()
    if "*" in listed or f"{scheme}://{name}" in {"://".join(_split(a)) for a in listed}:
        return None
    return (f"Requests from {origin[:200]} are not allowed. To allow this address, add it to \"allowed_origins\" in tj_reflib.json in "
            f"ComfyUI's user folder, for example {{\"allowed_origins\": [\"https://studio.example.com\"]}}")


def allowed_origins():
    import folder_paths
    listed = []
    try:
        with open(os.path.join(folder_paths.get_user_directory(), "tj_reflib.json"), "r", encoding="utf-8") as f:
            listed = json.load(f).get("allowed_origins") or []
    except (OSError, ValueError, AttributeError):
        pass
    try:
        from comfy.cli_args import args
        listed = [*listed, args.enable_cors_header or ""]
    except Exception:
        pass
    return [str(a).strip() for a in listed if a]


def install(package):
    """Puts the check in front of every route whose handler belongs to `package` (call at import, before the server starts)."""
    from server import PromptServer

    @web.middleware
    async def tj_request_guard(request, handler):
        owner = getattr(request.match_info.handler, "__module__", None) or ""
        if owner == package or owner.startswith(package + "."):
            why = refusal(request.method, request.headers, request.remote, allowed_origins)
            if why:
                logging.warning("[TJ_STUDIO_ONE] %s refused: %s", request.path, why)
                return web.json_response({"ok": False, "error": why}, status=403)
        return await handler(request)

    PromptServer.instance.app.middlewares.append(tj_request_guard)


# ── addresses ───────────────────────────────────────────────────────────────────────
def _addresses(host, port):
    try:
        return {_ip(info[4][0]) for info in socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)}
    except (OSError, UnicodeError) as e:
        raise ValueError(f"cannot resolve {host}: {e}")


def check_llm_url(url):
    """The address of an LLM server without the last slash, or ValueError. Public hosts need https; plain http is for this PC and the
    local network, so nothing crosses the internet unencrypted."""
    url = str(url or "").strip().rstrip("/")
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ValueError("The address must start with http:// or https:// (e.g. http://localhost:3000/v1)")
    if parts.username or parts.password:
        raise ValueError("The address must not contain a user name or password.")
    found = _addresses(parts.hostname, parts.port or (443 if parts.scheme == "https" else 80))
    if any(a is None or a in METADATA or a.is_multicast or (a.version == 4 and a.is_link_local) for a in found):
        raise ValueError("This address cannot be used for an LLM server.")
    if parts.scheme == "http" and not (found and all(a.is_loopback or a.is_private or a.is_link_local for a in found)):
        raise ValueError("Public endpoints require HTTPS; loopback and private LAN addresses may use HTTP.")
    return url


def server_of(url):
    """(scheme, host, port): a stored API key belongs to one of these and is sent to no other."""
    parts = urlsplit(str(url or "").strip().lower())
    return parts.scheme, parts.hostname, parts.port or (443 if parts.scheme == "https" else 80)


class SameServerRedirect(urllib.request.HTTPRedirectHandler):
    """urllib takes the Authorization header along to wherever a server redirects it. Here another server ends the request."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if server_of(newurl) != server_of(req.full_url):
            raise urllib.error.URLError("the server redirects to another address")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _is_public(ip):
    return ip is not None and ip.is_global and not ip.is_multicast


def check_public_url(url):
    """ValueError unless `url` is http(s) and its host has public addresses only."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https"):
        raise ValueError("only http(s) URLs are allowed")
    if not parts.hostname:
        raise ValueError("no host in URL")
    if not all(_is_public(a) for a in _addresses(parts.hostname, parts.port or (443 if parts.scheme == "https" else 80))):
        raise ValueError("host resolves to a non-public address")


class _PublicPeer:
    """The name was checked before, but it can resolve to something else when the connection is made: check what was really reached."""
    def connect(self):
        super().connect()
        if not _is_public(_ip(self.sock.getpeername()[0])):
            self.close()
            raise OSError("host resolves to a non-public address")


class _PublicHTTP(_PublicPeer, http.client.HTTPConnection):
    pass


class _PublicHTTPS(_PublicPeer, http.client.HTTPSConnection):
    pass


class _PublicHTTPHandler(urllib.request.HTTPHandler):
    def http_open(self, req):
        return self.do_open(_PublicHTTP, req)


class _PublicHTTPSHandler(urllib.request.HTTPSHandler):
    def https_open(self, req):
        return self.do_open(_PublicHTTPS, req)


class _PublicRedirect(urllib.request.HTTPRedirectHandler):
    max_redirections = 5

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        try:
            check_public_url(newurl)
        except ValueError as e:
            raise urllib.error.URLError(f"redirect blocked: {e}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_public(url, limit, timeout=30):
    """The bytes (at most `limit`) behind a public address; every redirect is checked too."""
    check_public_url(url)
    handlers = [_PublicRedirect]
    if not urllib.request.getproxies():                      # with a system proxy the connection goes to the proxy
        handlers += [_PublicHTTPHandler, _PublicHTTPSHandler]
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.build_opener(*handlers).open(req, timeout=timeout) as resp:
        return resp.read(limit)
