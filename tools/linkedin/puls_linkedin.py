#!/usr/bin/env python3
"""puls. -> LinkedIn: Hamdam uchun LinkedIn'ga post qilish vositasi.

Faqat Python 3 standart kutubxonasi (macOS'dagi /usr/bin/python3 yetarli, pip kerak emas).

Asosiy buyruqlar:
  setup    LinkedIn ilovasining Client ID / Client Secret'ini saqlash
  auth     LinkedIn'da ruxsat berish (OAuth 2.0) va tokenni saqlash
  status   token holati, muallif, muddati
  post     post tayyorlash (standart: faqat ko'rib chiqish, hech narsa yubormaydi)
           --confirm bilan LinkedIn'ga haqiqatan yuboradi
  delete   o'z postini o'chirish (--confirm bilan)
  log      yuborilgan postlar jurnali

Batafsil: docs/linkedin-api/HANDOFF.md
"""
from __future__ import annotations

import argparse
import datetime as _dt
import getpass
import html.parser
import http.server
import json
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser

TOOL_VERSION = "1.0.0"

# LinkedIn versiyalangan API (YYYYMM). Har versiya kamida 12 oy ishlaydi.
# Eskirsa (426 NONEXISTENT_VERSION / VERSION_MISSING) LINKEDIN_VERSION muhit o'zgaruvchisi bilan yangisini bering.
DEFAULT_LINKEDIN_VERSION = "202611"

DEFAULT_REDIRECT_URI = "http://localhost:8765/callback"
MEMBER_SCOPES = ["openid", "profile", "w_member_social"]
ORG_SCOPE = "w_organization_social"

COMMENTARY_MAX = 3000
TIMEOUT = 30

TZ_SAMARKAND = _dt.timezone(_dt.timedelta(hours=5), "Asia/Samarkand")


class CliError(Exception):
    """Foydalanuvchiga ko'rsatiladigan xato (traceback'siz)."""

    def __init__(self, message: str, code: int = 1):
        super().__init__(message)
        self.code = code


# --------------------------------------------------------------------------------------
# Sozlamalar va fayllar
# --------------------------------------------------------------------------------------


def config_dir() -> str:
    d = os.environ.get("PULS_LINKEDIN_DIR") or os.path.join(os.path.expanduser("~"), ".config", "puls", "linkedin")
    return d


def _path(name: str) -> str:
    return os.path.join(config_dir(), name)


def _ensure_dir() -> None:
    d = config_dir()
    os.makedirs(d, exist_ok=True)
    try:
        os.chmod(d, 0o700)
    except OSError:
        pass


def write_private_json(name: str, data: dict) -> str:
    """Faylni faqat egasi o'qiy oladigan (600) qilib yozadi."""
    _ensure_dir()
    p = _path(name)
    tmp = p + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, p)
    os.chmod(p, 0o600)
    return p


def read_json(name: str):
    p = _path(name)
    if not os.path.exists(p):
        return None
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def api_base() -> str:
    return os.environ.get("LINKEDIN_API_BASE", "https://api.linkedin.com").rstrip("/")


def oauth_base() -> str:
    return os.environ.get("LINKEDIN_OAUTH_BASE", "https://www.linkedin.com").rstrip("/")


def linkedin_version() -> str:
    v = os.environ.get("LINKEDIN_VERSION", DEFAULT_LINKEDIN_VERSION).strip()
    if not re.fullmatch(r"\d{6}(\.\d{2})?", v):
        raise CliError("LINKEDIN_VERSION noto'g'ri: %r (namuna: 202611)" % v)
    return v


def load_app() -> dict:
    app = read_json("app.json") or {}
    cid = os.environ.get("LINKEDIN_CLIENT_ID") or app.get("client_id")
    secret = os.environ.get("LINKEDIN_CLIENT_SECRET") or app.get("client_secret")
    redirect = os.environ.get("LINKEDIN_REDIRECT_URI") or app.get("redirect_uri") or DEFAULT_REDIRECT_URI
    if not cid or not secret:
        raise CliError(
            "LinkedIn ilova kalitlari yo'q. Avval: python3 puls_linkedin.py setup --client-id <ID> "
            "--client-secret-file <fayl>  (yoki LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET)."
        )
    return {"client_id": cid, "client_secret": secret, "redirect_uri": redirect}


def load_token(required: bool = True):
    tok = read_json("token.json")
    if not tok:
        if required:
            raise CliError("LinkedIn tokeni yo'q. Avval: python3 puls_linkedin.py auth")
        return None
    return tok


def token_days_left(tok: dict) -> float:
    return (float(tok.get("expires_at", 0)) - time.time()) / 86400.0


def require_live_token() -> dict:
    tok = load_token()
    if token_days_left(tok) <= 0:
        raise CliError("LinkedIn tokeni muddati tugagan. Qayta ruxsat bering: python3 puls_linkedin.py auth", 3)
    return tok


# --------------------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------------------


class HttpResult:
    def __init__(self, status: int, headers, body: bytes):
        self.status = status
        self.headers = headers
        self.body = body

    def json(self):
        if not self.body:
            return None
        try:
            return json.loads(self.body.decode("utf-8"))
        except ValueError:
            return None

    def header(self, name: str):
        if self.headers is None:
            return None
        for k, v in self.headers.items():
            if k.lower() == name.lower():
                return v
        return None


def http_request(method: str, url: str, headers=None, body: bytes | None = None, timeout: int = TIMEOUT) -> HttpResult:
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("User-Agent", "puls-linkedin/%s" % TOOL_VERSION)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return HttpResult(resp.status, resp.headers, resp.read())
    except urllib.error.HTTPError as e:
        return HttpResult(e.code, e.headers, e.read() if e.fp else b"")
    except urllib.error.URLError as e:
        raise CliError("Tarmoq xatosi (%s): %s" % (urllib.parse.urlsplit(url).netloc, e.reason), 4)


def linkedin_error(res: HttpResult, what: str) -> CliError:
    data = res.json() or {}
    msg = data.get("message") or data.get("error_description") or data.get("error") or res.body[:300].decode("utf-8", "replace")
    code = data.get("serviceErrorCode") or data.get("code")
    hint = ""
    if res.status == 401:
        hint = " -> Token yaroqsiz yoki eskirgan: python3 puls_linkedin.py auth"
    elif res.status == 403:
        hint = " -> Ruxsat yetarli emas (scope). Shaxsiy post uchun w_member_social, kompaniya sahifasi uchun w_organization_social kerak."
    elif res.status == 426 or "VERSION" in str(code or "") or "version" in str(msg).lower():
        hint = " -> LinkedIn-Version eskirgan bo'lishi mumkin. Yangi versiya: LINKEDIN_VERSION=YYYYMM"
    elif res.status == 429:
        hint = " -> LinkedIn limiti (a'zo uchun kuniga ~150 post). Keyinroq urinib ko'ring."
    return CliError("%s: LinkedIn %s xato qaytardi%s: %s%s" % (what, res.status, " (%s)" % code if code else "", msg, hint), 5)


def rest_headers(tok: dict, json_body: bool = True) -> dict:
    h = {
        "Authorization": "Bearer %s" % tok["access_token"],
        "LinkedIn-Version": linkedin_version(),
        "X-Restli-Protocol-Version": "2.0.0",
    }
    if json_body:
        h["Content-Type"] = "application/json"
    return h


# --------------------------------------------------------------------------------------
# LinkedIn "little text" formati
# --------------------------------------------------------------------------------------

_RESERVED = set("|{}@[]()<>#\\*_~")
_HASHTAG_RE = re.compile(r"(?<![\w#＃])[#＃]([^\W_][\w]*)", re.UNICODE)


def escape_little_text(text: str) -> str:
    """LinkedIn commentary'dagi barcha maxsus belgilarni qochiradi (aks holda matn kesilib qolishi mumkin)."""
    return "".join("\\" + ch if ch in _RESERVED else ch for ch in text)


def to_commentary(text: str, hashtags: bool = True) -> str:
    """Oddiy matnni LinkedIn commentary'ga aylantiradi: #teg -> {hashtag|\\#|teg}, qolgan maxsus belgilar qochiriladi."""
    text = text.replace("\r\n", "\n").strip()
    if not hashtags:
        return escape_little_text(text)
    out = []
    pos = 0
    for m in _HASHTAG_RE.finditer(text):
        out.append(escape_little_text(text[pos : m.start()]))
        sign = m.group(0)[0]
        out.append("{hashtag|\\%s|%s}" % (sign, escape_little_text(m.group(1))))
        pos = m.end()
    out.append(escape_little_text(text[pos:]))
    return "".join(out)


# --------------------------------------------------------------------------------------
# OAuth
# --------------------------------------------------------------------------------------


def build_auth_url(app: dict, scopes, state: str) -> str:
    q = urllib.parse.urlencode(
        {
            "response_type": "code",
            "client_id": app["client_id"],
            "redirect_uri": app["redirect_uri"],
            "state": state,
            "scope": " ".join(scopes),
        },
        quote_via=urllib.parse.quote,
    )
    return "%s/oauth/v2/authorization?%s" % (oauth_base(), q)


def exchange_code(app: dict, code: str) -> dict:
    body = urllib.parse.urlencode(
        {
            "grant_type": "authorization_code",
            "code": code,
            "client_id": app["client_id"],
            "client_secret": app["client_secret"],
            "redirect_uri": app["redirect_uri"],
        }
    ).encode()
    res = http_request(
        "POST", oauth_base() + "/oauth/v2/accessToken", {"Content-Type": "application/x-www-form-urlencoded"}, body
    )
    if res.status != 200:
        raise linkedin_error(res, "Tokenni olish")
    return res.json() or {}


def fetch_userinfo(access_token: str) -> dict:
    res = http_request("GET", api_base() + "/v2/userinfo", {"Authorization": "Bearer %s" % access_token})
    if res.status != 200:
        raise linkedin_error(res, "Profilni o'qish (userinfo)")
    return res.json() or {}


def save_token(tok_resp: dict) -> dict:
    access = tok_resp.get("access_token")
    if not access:
        raise CliError("LinkedIn javobida access_token yo'q.")
    info = fetch_userinfo(access)
    sub = info.get("sub")
    if not sub:
        raise CliError("userinfo javobida 'sub' yo'q: 'Sign In with LinkedIn using OpenID Connect' mahsuloti ulanganini tekshiring.")
    now = time.time()
    data = {
        "access_token": access,
        "expires_at": now + int(tok_resp.get("expires_in", 0)),
        "obtained_at": now,
        "scope": tok_resp.get("scope", ""),
        "person_urn": "urn:li:person:%s" % sub,
        "name": info.get("name") or " ".join(x for x in [info.get("given_name"), info.get("family_name")] if x),
    }
    if tok_resp.get("refresh_token"):
        data["refresh_token"] = tok_resp["refresh_token"]
        data["refresh_expires_at"] = now + int(tok_resp.get("refresh_token_expires_in", 0))
    write_private_json("token.json", data)
    return data


def parse_callback(url_or_code: str):
    """Qaytgan to'liq URL'dan (yoki faqat koddan) code va state'ni ajratadi."""
    s = url_or_code.strip()
    if "://" not in s and "code=" not in s:
        return s, None
    qs = urllib.parse.parse_qs(urllib.parse.urlsplit(s).query if "://" in s else s.lstrip("?"))
    if "error" in qs:
        raise CliError("LinkedIn ruxsat bermadi: %s %s" % (qs.get("error", [""])[0], qs.get("error_description", [""])[0]))
    code = qs.get("code", [None])[0]
    if not code:
        raise CliError("URL ichida code topilmadi.")
    return code, qs.get("state", [None])[0]


def run_local_callback(app: dict, state: str, timeout_s: int):
    parts = urllib.parse.urlsplit(app["redirect_uri"])
    if parts.hostname not in ("localhost", "127.0.0.1"):
        raise CliError("Lokal kutish faqat localhost redirect bilan ishlaydi. --manual dan foydalaning.")
    port = parts.port or 80
    path = parts.path or "/"
    result = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            u = urllib.parse.urlsplit(self.path)
            if u.path != path:
                self.send_response(404)
                self.end_headers()
                return
            result["url"] = "http://localhost" + self.path
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(
                "<p style='font-family:Arial'>puls. &mdash; LinkedIn javobi qabul qilindi. Oynani yopishingiz mumkin.</p>".encode()
            )

        def log_message(self, *a):
            pass

    srv = http.server.HTTPServer(("127.0.0.1", port), Handler)
    srv.timeout = 1
    deadline = time.time() + timeout_s
    try:
        while "url" not in result and time.time() < deadline:
            srv.handle_request()
    finally:
        srv.server_close()
    if "url" not in result:
        raise CliError("LinkedIn javobi %d soniyada kelmadi." % timeout_s)
    return result["url"]


def finish_auth(app: dict, url_or_code: str, expected_state):
    code, state = parse_callback(url_or_code)
    if expected_state and state and state != expected_state:
        raise CliError("state mos kelmadi (xavfsizlik tekshiruvi). auth'ni boshidan boshlang.")
    tok = save_token(exchange_code(app, code))
    try:
        os.remove(_path("pending_auth.json"))
    except OSError:
        pass
    return tok


# --------------------------------------------------------------------------------------
# Sahifa meta (og:*) va suratlar
# --------------------------------------------------------------------------------------


class _MetaParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            key = a.get("property") or a.get("name")
            if key and "content" in a and key not in self.meta:
                self.meta[key] = a["content"]
        elif tag == "link" and (a.get("rel") or "").lower() == "canonical":
            self.canonical = a.get("href")


def _check_url(url: str) -> None:
    scheme = urllib.parse.urlsplit(url).scheme
    if scheme == "https" or (scheme == "http" and os.environ.get("PULS_LINKEDIN_ALLOW_HTTP") == "1"):
        return
    raise CliError("Faqat https:// manzil qabul qilinadi: %s" % url)


def fetch_page_meta(url: str) -> dict:
    _check_url(url)
    res = http_request("GET", url, {"Accept": "text/html"})
    if res.status != 200:
        raise CliError("Sahifa ochilmadi (%s): %s" % (res.status, url))
    p = _MetaParser()
    p.feed(res.body.decode("utf-8", "replace"))
    m = p.meta
    return {
        "url": m.get("og:url") or p.canonical or url,
        "title": m.get("og:title") or m.get("twitter:title"),
        "description": m.get("og:description") or m.get("description"),
        "image": m.get("og:image"),
        "image_alt": m.get("og:image:alt"),
    }


def sniff_image(data: bytes):
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def download(url: str, dest_dir: str) -> str:
    _check_url(url)
    res = http_request("GET", url)
    if res.status != 200 or not res.body:
        raise CliError("Surat yuklab olinmadi (%s): %s" % (res.status, url))
    name = os.path.basename(urllib.parse.urlsplit(url).path) or "image"
    p = os.path.join(dest_dir, name)
    with open(p, "wb") as f:
        f.write(res.body)
    return p


def convert_to_jpeg(src: str, dest_dir: str) -> str:
    """LinkedIn faqat JPG/PNG/GIF qabul qiladi. WebP'ni macOS sips (yoki ImageMagick) bilan JPG'ga o'giradi."""
    out = os.path.join(dest_dir, os.path.splitext(os.path.basename(src))[0] + ".jpg")
    if shutil.which("sips"):
        cmd = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", "90", src, "--out", out]
    elif shutil.which("magick"):
        cmd = ["magick", src, "-quality", "90", out]
    elif shutil.which("convert"):
        cmd = ["convert", src, "-quality", "90", out]
    else:
        raise CliError("WebP suratni JPG'ga o'girish uchun sips (macOS) yoki ImageMagick topilmadi.")
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0 or not os.path.exists(out):
        raise CliError("Suratni o'girib bo'lmadi: %s" % r.stderr.decode("utf-8", "replace")[:300])
    return out


def prepare_image(path_or_url: str, work_dir: str) -> str:
    p = path_or_url
    if re.match(r"^https?://", p):
        p = download(p, work_dir)
    if not os.path.isfile(p):
        raise CliError("Surat fayli topilmadi: %s" % p)
    with open(p, "rb") as f:
        kind = sniff_image(f.read(16))
    if kind in ("image/jpeg", "image/png", "image/gif"):
        return p
    if kind == "image/webp":
        return convert_to_jpeg(p, work_dir)
    raise CliError("Surat formati qo'llab-quvvatlanmaydi (JPG, PNG, GIF yoki WebP kerak): %s" % p)


def upload_image(tok: dict, owner: str, path: str) -> str:
    body = json.dumps({"initializeUploadRequest": {"owner": owner}}).encode()
    res = http_request("POST", api_base() + "/rest/images?action=initializeUpload", rest_headers(tok), body)
    if res.status not in (200, 201):
        raise linkedin_error(res, "Suratni yuklashni boshlash")
    val = (res.json() or {}).get("value") or {}
    upload_url, urn = val.get("uploadUrl"), val.get("image")
    if not upload_url or not urn:
        raise CliError("LinkedIn uploadUrl/image qaytarmadi.")
    with open(path, "rb") as f:
        data = f.read()
    ctype = sniff_image(data[:16]) or mimetypes.guess_type(path)[0] or "application/octet-stream"
    up = http_request(
        "PUT", upload_url, {"Authorization": "Bearer %s" % tok["access_token"], "Content-Type": ctype}, data, timeout=120
    )
    if up.status not in (200, 201):
        raise linkedin_error(up, "Suratni yuklash")
    return urn


# --------------------------------------------------------------------------------------
# Post
# --------------------------------------------------------------------------------------


def build_post_body(author, commentary, visibility, article=None, image=None, alt=None) -> dict:
    body = {
        "author": author,
        "commentary": commentary,
        "visibility": visibility,
        "distribution": {"feedDistribution": "MAIN_FEED", "targetEntities": [], "thirdPartyDistributionChannels": []},
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False,
    }
    if image:
        media = {"id": image}
        if alt:
            media["altText"] = alt[:4086]
        body["content"] = {"media": media}
    elif article:
        art = {"source": article["source"]}
        for k in ("title", "description", "thumbnail"):
            if article.get(k):
                art[k] = article[k]
        body["content"] = {"article": art}
    return body


def post_url(urn: str) -> str:
    return "https://www.linkedin.com/feed/update/%s/" % urn


def _read_log():
    p = _path("posts.jsonl")
    if not os.path.exists(p):
        return []
    rows = []
    with open(p, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                try:
                    rows.append(json.loads(line))
                except ValueError:
                    pass
    return rows


def _append_log(row: dict) -> None:
    _ensure_dir()
    p = _path("posts.jsonl")
    fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def _now_local() -> str:
    return _dt.datetime.now(TZ_SAMARKAND).isoformat(timespec="seconds")


def _out(obj) -> None:
    print(json.dumps(obj, ensure_ascii=False, indent=2))


# --------------------------------------------------------------------------------------
# Buyruqlar
# --------------------------------------------------------------------------------------


def cmd_setup(a) -> int:
    if a.client_secret_file:
        with open(os.path.expanduser(a.client_secret_file), encoding="utf-8") as f:
            secret = f.read().strip()
    elif a.client_secret_stdin:
        secret = sys.stdin.readline().strip()
    else:
        secret = getpass.getpass("LinkedIn Client Secret: ").strip()
    if not a.client_id.strip() or not secret:
        raise CliError("Client ID va Client Secret bo'sh bo'lmasligi kerak.")
    p = write_private_json(
        "app.json", {"client_id": a.client_id.strip(), "client_secret": secret, "redirect_uri": a.redirect_uri}
    )
    _out({"ok": True, "saved": p, "redirect_uri": a.redirect_uri,
          "next": "LinkedIn Developer Portal -> Auth -> Authorized redirect URLs ga shu redirect_uri ni qo'shing, so'ng: auth"})
    return 0


def cmd_auth(a) -> int:
    app = load_app()
    if a.callback_url:
        pending = read_json("pending_auth.json") or {}
        tok = finish_auth(app, a.callback_url, pending.get("state"))
        _out(_status_obj(tok))
        return 0
    scopes = list(MEMBER_SCOPES) + ([ORG_SCOPE] if a.org else [])
    state = secrets.token_urlsafe(24)
    url = build_auth_url(app, scopes, state)
    write_private_json("pending_auth.json", {"state": state, "created_at": time.time(), "scopes": scopes})
    if a.manual:
        _out({"ok": True, "step": "1/2",
              "open_this_url": url,
              "then": "LinkedIn'da 'Allow' bosing. Brauzer localhost sahifasiga o'tadi (ochilmasa ham mayli): "
                      "manzil satridagi to'liq URL'ni nusxa olib, bering: "
                      "python3 puls_linkedin.py auth --callback-url '<URL>'"})
        return 0
    print("LinkedIn ruxsat sahifasi ochilmoqda. Ochilmasa, shu manzilni brauzerga qo'ying:\n%s\n" % url, file=sys.stderr)
    if not a.no_browser:
        try:
            webbrowser.open(url)
        except Exception:  # noqa: BLE001
            pass
    cb = run_local_callback(app, state, a.timeout)
    tok = finish_auth(app, cb, state)
    _out(_status_obj(tok))
    return 0


def _status_obj(tok: dict) -> dict:
    days = token_days_left(tok)
    exp = _dt.datetime.fromtimestamp(tok["expires_at"], TZ_SAMARKAND).isoformat(timespec="minutes")
    o = {
        "ok": days > 0,
        "author": tok.get("person_urn"),
        "name": tok.get("name"),
        "scopes": tok.get("scope"),
        "expires_at": exp,
        "days_left": round(days, 1),
        "linkedin_version": linkedin_version(),
    }
    if days <= 0:
        o["warning"] = "Token muddati tugagan: auth ni qayta bajaring."
    elif days < 7:
        o["warning"] = "Token %d kunda eskiradi: Abdulladan auth ni yangilashni so'rang." % int(days)
    return o


def cmd_status(a) -> int:
    tok = load_token(required=False)
    if not tok:
        app = read_json("app.json")
        _out({"ok": False, "app_configured": bool(app or os.environ.get("LINKEDIN_CLIENT_ID")), "token": None,
              "next": "auth" if (app or os.environ.get("LINKEDIN_CLIENT_ID")) else "setup"})
        return 2
    o = _status_obj(tok)
    if a.check and o["ok"]:
        info = fetch_userinfo(tok["access_token"])
        o["checked_live"] = True
        o["live_name"] = info.get("name")
    _out(o)
    return 0 if o["ok"] else 3


def _read_text(a) -> str:
    if a.text_file:
        with open(os.path.expanduser(a.text_file), encoding="utf-8") as f:
            return f.read()
    if a.text == "-":
        return sys.stdin.read()
    return a.text or ""


def cmd_post(a) -> int:
    raw_text = _read_text(a)
    if not raw_text.strip():
        raise CliError("Post matni bo'sh (--text yoki --text-file).")
    commentary = escape_little_text(raw_text.strip()) if a.no_hashtags else to_commentary(raw_text, True)
    if a.raw:
        commentary = raw_text.strip()
    if len(commentary) > COMMENTARY_MAX:
        raise CliError("Post matni juda uzun: %d belgi (LinkedIn chegarasi %d)." % (len(commentary), COMMENTARY_MAX))

    link = a.link
    meta = {}
    if a.article_url:
        meta = fetch_page_meta(a.article_url)
        link = link or meta["url"]
    if link:
        _check_url(link)
    title = a.title or meta.get("title")
    description = a.description or meta.get("description")
    image_src = a.image
    thumb_src = None
    if not image_src and link and not a.no_thumbnail:
        thumb_src = a.thumbnail or meta.get("image")
    alt = a.alt or meta.get("image_alt")

    if a.confirm:
        tok = require_live_token()
        author = a.as_org or tok["person_urn"]
    else:
        tok = load_token(required=False)
        author = a.as_org or (tok or {}).get("person_urn") or "urn:li:person:<auth dan keyin aniqlanadi>"
    if a.as_org:
        if not re.fullmatch(r"urn:li:organization:\d+", a.as_org):
            raise CliError("--as-org formati: urn:li:organization:<raqam>")
        if a.confirm and ORG_SCOPE not in (tok.get("scope") or ""):
            raise CliError("Token'da w_organization_social yo'q: kompaniya sahifasi uchun Community Management API "
                           "tasdiqlangandan keyin 'auth --org' bilan qayta ruxsat bering.")

    if not a.allow_duplicate and link:
        rows = _read_log()
        deleted = {r.get("post_urn") for r in rows if r.get("status") == "deleted"}
        for row in rows:
            if (row.get("link") == link and row.get("status") == "posted" and row.get("author") == author
                    and row.get("post_urn") not in deleted):
                raise CliError(
                    "Bu havola allaqachon post qilingan (%s, %s). Qayta yuborish uchun --allow-duplicate."
                    % (row.get("post_url"), row.get("at")), 6)

    work = tempfile.mkdtemp(prefix="puls-li-")
    try:
        image_file = prepare_image(image_src, work) if image_src else None
        thumb_file = None
        thumb_note = None
        if thumb_src:
            try:
                thumb_file = prepare_image(thumb_src, work)
            except CliError as e:
                thumb_note = "Muqova qo'yilmadi: %s" % e

        article = {"source": link, "title": title, "description": description} if (link and not image_file) else None

        if not a.confirm:
            preview = build_post_body(
                author, commentary, a.visibility,
                article=dict(article, thumbnail="<yuklanadi: %s>" % os.path.basename(thumb_file)) if (article and thumb_file) else article,
                image="<yuklanadi: %s>" % os.path.basename(image_file) if image_file else None,
                alt=alt,
            )
            o = {"dry_run": True, "sent": False,
                 "note": "Hech narsa yuborilmadi. Abdulla tasdiqlagandan keyin shu buyruqni --confirm bilan qayta ishga tushiring.",
                 "author": author, "chars": len(commentary), "text_as_shown": raw_text.strip(), "request_body": preview}
            if thumb_note:
                o["warning"] = thumb_note
            _out(o)
            return 0

        image_urn = upload_image(tok, author, image_file) if image_file else None
        if article and thumb_file:
            article["thumbnail"] = upload_image(tok, author, thumb_file)
        body = build_post_body(author, commentary, a.visibility, article=article, image=image_urn, alt=alt)
        res = http_request("POST", api_base() + "/rest/posts", rest_headers(tok), json.dumps(body, ensure_ascii=False).encode("utf-8"))
        if res.status != 201:
            _append_log({"at": _now_local(), "status": "failed", "http": res.status, "author": author, "link": link})
            raise linkedin_error(res, "Post yaratish")
        urn = res.header("x-restli-id") or res.header("x-linkedin-id")
        if not urn:
            raise CliError("Post yaratildi (201), lekin LinkedIn post ID qaytarmadi. LinkedIn profilida tekshiring.")
        row = {"at": _now_local(), "status": "posted", "post_urn": urn, "post_url": post_url(urn),
               "author": author, "link": link, "chars": len(commentary), "label": a.label}
        _append_log(row)
        o = {"ok": True, "sent": True, **row}
        if thumb_note:
            o["warning"] = thumb_note
        _out(o)
        return 0
    finally:
        shutil.rmtree(work, ignore_errors=True)


def cmd_delete(a) -> int:
    urn = a.post_urn
    if not re.fullmatch(r"urn:li:(share|ugcPost):\d+", urn):
        raise CliError("Post URN formati: urn:li:share:<raqam> yoki urn:li:ugcPost:<raqam>")
    if not a.confirm:
        _out({"dry_run": True, "sent": False, "would_delete": urn, "note": "O'chirish uchun --confirm qo'shing."})
        return 0
    tok = require_live_token()
    h = rest_headers(tok, json_body=False)
    h["X-RestLi-Method"] = "DELETE"
    res = http_request("DELETE", api_base() + "/rest/posts/" + urllib.parse.quote(urn, safe=""), h)
    if res.status not in (200, 204):
        raise linkedin_error(res, "Postni o'chirish")
    _append_log({"at": _now_local(), "status": "deleted", "post_urn": urn})
    _out({"ok": True, "deleted": urn})
    return 0


def cmd_log(a) -> int:
    rows = _read_log()
    _out(rows[-a.limit :] if a.limit else rows)
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="puls_linkedin.py", description="puls. -> LinkedIn (Hamdam uchun)")
    p.add_argument("--version", action="version", version=TOOL_VERSION)
    sub = p.add_subparsers(dest="cmd")

    s = sub.add_parser("setup", help="LinkedIn ilova kalitlarini saqlash")
    s.add_argument("--client-id", required=True)
    g = s.add_mutually_exclusive_group()
    g.add_argument("--client-secret-file", help="Client Secret yozilgan fayl")
    g.add_argument("--client-secret-stdin", action="store_true", help="Client Secret'ni stdin'dan o'qish")
    s.add_argument("--redirect-uri", default=DEFAULT_REDIRECT_URI)
    s.set_defaults(fn=cmd_setup)

    s = sub.add_parser("auth", help="LinkedIn'da ruxsat berish (token 60 kun amal qiladi)")
    s.add_argument("--manual", action="store_true", help="URL chiqarish; qaytgan URL'ni --callback-url bilan berish")
    s.add_argument("--callback-url", help="LinkedIn qaytargan to'liq URL (yoki code)")
    s.add_argument("--org", action="store_true", help="Kompaniya sahifasi ruxsatini ham so'rash (w_organization_social)")
    s.add_argument("--no-browser", action="store_true")
    s.add_argument("--timeout", type=int, default=300)
    s.set_defaults(fn=cmd_auth)

    s = sub.add_parser("status", help="Token holati")
    s.add_argument("--check", action="store_true", help="LinkedIn'dan jonli tekshirish")
    s.set_defaults(fn=cmd_status)

    s = sub.add_parser("post", help="Post (standart: faqat ko'rib chiqish)")
    s.add_argument("--text", help="Post matni ('-' = stdin)")
    s.add_argument("--text-file")
    s.add_argument("--article-url", help="puls. maqola URL: sarlavha, tavsif va muqova og: teglaridan olinadi")
    s.add_argument("--link", help="Havola (article karta)")
    s.add_argument("--title")
    s.add_argument("--description")
    s.add_argument("--thumbnail", help="Havola kartasi uchun surat (fayl yoki https URL)")
    s.add_argument("--no-thumbnail", action="store_true")
    s.add_argument("--image", help="Surat post (fayl yoki https URL); havola kartasi o'rniga")
    s.add_argument("--alt", help="Surat uchun alt matn")
    s.add_argument("--visibility", choices=["PUBLIC", "CONNECTIONS"], default="PUBLIC")
    s.add_argument("--as-org", help="urn:li:organization:<id> (Community Management API kerak)")
    s.add_argument("--no-hashtags", action="store_true", help="#so'zlarni hashtag qilmaslik")
    s.add_argument("--raw", action="store_true", help="Matnni o'zgarishsiz yuborish (little text formatida yozilgan bo'lsa)")
    s.add_argument("--label", help="Jurnal uchun belgi, masalan puls maqola ID")
    s.add_argument("--allow-duplicate", action="store_true")
    s.add_argument("--confirm", action="store_true", help="LinkedIn'ga HAQIQATAN yuborish")
    s.set_defaults(fn=cmd_post)

    s = sub.add_parser("delete", help="O'z postini o'chirish")
    s.add_argument("post_urn")
    s.add_argument("--confirm", action="store_true")
    s.set_defaults(fn=cmd_delete)

    s = sub.add_parser("log", help="Yuborilgan postlar jurnali")
    s.add_argument("--limit", type=int, default=20)
    s.set_defaults(fn=cmd_log)
    return p


def main(argv=None) -> int:
    p = build_parser()
    a = p.parse_args(argv)
    if not getattr(a, "fn", None):
        p.print_help()
        return 2
    try:
        return a.fn(a)
    except CliError as e:
        _out({"ok": False, "error": str(e)})
        return e.code
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
