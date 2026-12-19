"""puls_linkedin.py uchun testlar: soxta LinkedIn serveri bilan, haqiqiy LinkedIn'ga hech narsa yuborilmaydi.

Ishga tushirish:  python3 -m unittest -v tools/linkedin/test_puls_linkedin.py
"""
import contextlib
import http.server
import io
import json
import os
import sys
import tempfile
import threading
import time
import unittest
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import puls_linkedin as pl  # noqa: E402

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
WEBP = b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"\x00" * 32


class Fake:
    calls = []
    posts = []
    uploads = []
    token_status = 200
    post_status = 201


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body=b"", ctype="application/json", headers=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def _authed(self):
        return self.headers.get("Authorization") == "Bearer AT-1"

    def do_GET(self):  # noqa: N802
        Fake.calls.append(("GET", self.path, dict(self.headers)))
        base = "http://127.0.0.1:%d" % self.server.server_port
        if self.path == "/v2/userinfo":
            if not self._authed() or Fake.token_status != 200:
                return self._send(401, {"status": 401, "serviceErrorCode": 65600, "message": "Invalid access token"})
            return self._send(200, {"sub": "abc123", "name": "Test Muallif"})
        if self.path == "/uz/banklar/maqola/":
            html = (
                '<html><head><meta property="og:title" content="Sarlavha (test)"/>'
                '<meta property="og:description" content="Qisqa tavsif"/>'
                '<meta property="og:url" content="%s/uz/banklar/maqola/"/>'
                '<meta property="og:image" content="%s/img.png"/>'
                '<meta property="og:image:alt" content="Bino surati"/></head></html>' % (base, base)
            )
            return self._send(200, html.encode(), "text/html; charset=utf-8")
        if self.path == "/uz/webp/":
            html = '<meta property="og:title" content="W"/><meta property="og:image" content="%s/img.webp"/>' % base
            return self._send(200, html.encode(), "text/html")
        if self.path == "/img.png":
            return self._send(200, PNG, "image/png")
        if self.path == "/img.webp":
            return self._send(200, WEBP, "image/webp")
        return self._send(404, {"message": "not found"})

    def do_POST(self):  # noqa: N802
        body = self._body()
        Fake.calls.append(("POST", self.path, dict(self.headers)))
        base = "http://127.0.0.1:%d" % self.server.server_port
        if self.path == "/oauth/v2/accessToken":
            q = urllib.parse.parse_qs(body.decode())
            if q.get("code") != ["CODE-1"] or q.get("client_secret") != ["SECRET"]:
                return self._send(400, {"error": "invalid_request", "error_description": "bad code"})
            return self._send(200, {"access_token": "AT-1", "expires_in": 5184000, "scope": "openid,profile,w_member_social"})
        if self.path == "/rest/images?action=initializeUpload":
            assert self.headers.get("LinkedIn-Version")
            n = len(Fake.uploads) + 1
            return self._send(200, {"value": {"uploadUrl": "%s/upload/%d" % (base, n), "image": "urn:li:image:IMG%d" % n}})
        if self.path == "/rest/posts":
            if not self._authed():
                return self._send(401, {"status": 401, "message": "Invalid access token"})
            if Fake.post_status != 201:
                return self._send(Fake.post_status, {"status": Fake.post_status, "message": "boom"})
            Fake.posts.append((json.loads(body.decode("utf-8")), dict(self.headers)))
            return self._send(201, b"", headers={"x-restli-id": "urn:li:share:7000%d" % len(Fake.posts)})
        return self._send(404, {"message": "not found"})

    def do_PUT(self):  # noqa: N802
        body = self._body()
        Fake.calls.append(("PUT", self.path, dict(self.headers)))
        if self.path.startswith("/upload/") and self._authed():
            Fake.uploads.append((self.path, self.headers.get("Content-Type"), len(body)))
            return self._send(201)
        return self._send(403, {"message": "no"})

    def do_DELETE(self):  # noqa: N802
        Fake.calls.append(("DELETE", self.path, dict(self.headers)))
        if self.path.startswith("/rest/posts/urn%3Ali%3Ashare%3A") and self._authed():
            return self._send(204)
        return self._send(404, {"message": "not found"})


def rj(p):
    with open(p) as f:
        return json.load(f)


def wj(p, data):
    with open(p, "w") as f:
        json.dump(data, f)


def wb(p, data):
    with open(p, "wb") as f:
        f.write(data)


def run(*argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = pl.main(list(argv))
    out = buf.getvalue()
    try:
        data = json.loads(out)
    except ValueError:
        data = out
    return code, data


class LinkedInToolTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.base = "http://127.0.0.1:%d" % cls.srv.server_port
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.env = {
            "PULS_LINKEDIN_DIR": self.dir,
            "LINKEDIN_API_BASE": self.base,
            "LINKEDIN_OAUTH_BASE": self.base,
            "PULS_LINKEDIN_ALLOW_HTTP": "1",
        }
        self._old = {k: os.environ.get(k) for k in list(self.env) + ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_VERSION"]}
        for k in ("LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_VERSION"):
            os.environ.pop(k, None)
        os.environ.update(self.env)
        Fake.calls, Fake.posts, Fake.uploads = [], [], []
        Fake.token_status, Fake.post_status = 200, 201

    def tearDown(self):
        for k, v in self._old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    def _setup_and_auth(self):
        sf = os.path.join(self.dir, "secret.txt")
        with open(sf, "w") as f:
            f.write("SECRET\n")
        code, out = run("setup", "--client-id", "CID", "--client-secret-file", sf)
        self.assertEqual(code, 0, out)
        code, out = run("auth", "--manual")
        self.assertEqual(code, 0, out)
        url = out["open_this_url"]
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
        self.assertEqual(q["scope"], ["openid profile w_member_social"])
        self.assertEqual(q["redirect_uri"], ["http://localhost:8765/callback"])
        state = q["state"][0]
        code, out = run("auth", "--callback-url", "http://localhost:8765/callback?code=CODE-1&state=" + state)
        self.assertEqual(code, 0, out)
        return out

    # --- little text -------------------------------------------------------------
    def test_escape_reserved(self):
        self.assertEqual(pl.escape_little_text("a (b) [c] *d* _e_ ~f~ <g> {h} |i| @j \\k #l"),
                         "a \\(b\\) \\[c\\] \\*d\\* \\_e\\_ \\~f\\~ \\<g\\> \\{h\\} \\|i\\| \\@j \\\\k \\#l")

    def test_hashtags(self):
        self.assertEqual(pl.to_commentary("Yangi maqola #fintex va #Banklar (UZ)"),
                         "Yangi maqola {hashtag|\\#|fintex} va {hashtag|\\#|Banklar} \\(UZ\\)")
        # '#' so'z ichida yoki raqamsiz bo'lsa hashtag emas
        self.assertEqual(pl.to_commentary("C# va # bo'sh"), "C\\# va \\# bo'sh")
        self.assertEqual(pl.to_commentary("#O‘zbekiston"), "{hashtag|\\#|O}‘zbekiston")

    # --- setup / auth ------------------------------------------------------------
    def test_setup_files_private(self):
        st = self._setup_and_auth()
        self.assertEqual(st["author"], "urn:li:person:abc123")
        self.assertTrue(st["ok"])
        self.assertGreater(st["days_left"], 59)
        for name in ("app.json", "token.json"):
            mode = os.stat(os.path.join(self.dir, name)).st_mode & 0o777
            self.assertEqual(mode, 0o600, name)
        self.assertFalse(os.path.exists(os.path.join(self.dir, "pending_auth.json")))

    def test_auth_state_mismatch(self):
        sf = os.path.join(self.dir, "s")
        wb(sf, b"SECRET")
        run("setup", "--client-id", "CID", "--client-secret-file", sf)
        run("auth", "--manual")
        code, out = run("auth", "--callback-url", "http://localhost:8765/callback?code=CODE-1&state=WRONG")
        self.assertNotEqual(code, 0)
        self.assertIn("state", out["error"])

    def test_auth_org_scope(self):
        os.environ["LINKEDIN_CLIENT_ID"], os.environ["LINKEDIN_CLIENT_SECRET"] = "CID", "SECRET"
        code, out = run("auth", "--manual", "--org")
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(out["open_this_url"]).query)
        self.assertIn("w_organization_social", q["scope"][0])

    def test_status_without_keys(self):
        code, out = run("status")
        self.assertEqual(code, 2)
        self.assertEqual(out["next"], "setup")

    def test_local_callback_server(self):
        os.environ["LINKEDIN_CLIENT_ID"], os.environ["LINKEDIN_CLIENT_SECRET"] = "CID", "SECRET"
        os.environ["LINKEDIN_REDIRECT_URI"] = "http://localhost:18765/callback"
        try:
            res = {}

            def go():
                res["r"] = run("auth", "--no-browser", "--timeout", "10")

            t = threading.Thread(target=go)
            t.start()
            state = None
            for _ in range(50):
                p = os.path.join(self.dir, "pending_auth.json")
                if os.path.exists(p):
                    state = rj(p)["state"]
                    break
                time.sleep(0.1)
            time.sleep(0.3)
            import urllib.request
            with urllib.request.urlopen("http://127.0.0.1:18765/callback?code=CODE-1&state=%s" % state, timeout=5) as r:
                r.read()
            t.join(15)
            code, out = res["r"]
            self.assertEqual(code, 0, out)
            self.assertEqual(out["author"], "urn:li:person:abc123")
        finally:
            os.environ.pop("LINKEDIN_REDIRECT_URI", None)

    # --- post --------------------------------------------------------------------
    def test_dry_run_sends_nothing_even_without_token(self):
        code, out = run("post", "--text", "Salom #fintex", "--article-url", self.base + "/uz/banklar/maqola/")
        self.assertEqual(code, 0, out)
        self.assertTrue(out["dry_run"])
        self.assertFalse(out["sent"])
        art = out["request_body"]["content"]["article"]
        self.assertEqual(art["title"], "Sarlavha (test)")
        self.assertEqual(art["description"], "Qisqa tavsif")
        self.assertEqual(art["source"], self.base + "/uz/banklar/maqola/")
        self.assertIn("yuklanadi", art["thumbnail"])
        self.assertEqual(Fake.posts, [])
        self.assertEqual(Fake.uploads, [])
        self.assertFalse([c for c in Fake.calls if c[1].startswith("/rest/")])

    def test_article_post_confirm(self):
        self._setup_and_auth()
        code, out = run("post", "--text", "Yangi tahlil (UZ) #banklar", "--article-url",
                        self.base + "/uz/banklar/maqola/", "--label", "puls-230", "--confirm")
        self.assertEqual(code, 0, out)
        self.assertTrue(out["sent"])
        self.assertEqual(out["post_urn"], "urn:li:share:70001")
        self.assertEqual(out["post_url"], "https://www.linkedin.com/feed/update/urn:li:share:70001/")
        body, headers = Fake.posts[0]
        headers = {k.lower(): v for k, v in headers.items()}
        self.assertEqual(body["author"], "urn:li:person:abc123")
        self.assertEqual(body["commentary"], "Yangi tahlil \\(UZ\\) {hashtag|\\#|banklar}")
        self.assertEqual(body["visibility"], "PUBLIC")
        self.assertEqual(body["lifecycleState"], "PUBLISHED")
        self.assertEqual(body["content"]["article"]["thumbnail"], "urn:li:image:IMG1")
        self.assertEqual(headers["linkedin-version"], pl.DEFAULT_LINKEDIN_VERSION)
        self.assertEqual(headers["x-restli-protocol-version"], "2.0.0")
        self.assertEqual(Fake.uploads[0][1], "image/png")
        # takroriy post bloklanadi
        code, out = run("post", "--text", "yana", "--article-url", self.base + "/uz/banklar/maqola/", "--confirm")
        self.assertEqual(code, 6, out)
        self.assertEqual(len(Fake.posts), 1)
        code, out = run("log")
        self.assertEqual(out[-1]["label"], "puls-230")

    def test_image_post_and_delete(self):
        self._setup_and_auth()
        img = os.path.join(self.dir, "c.png")
        wb(img, PNG)
        code, out = run("post", "--text", "Surat bilan", "--image", img, "--alt", "Alt matn", "--confirm")
        self.assertEqual(code, 0, out)
        body, _ = Fake.posts[0]
        self.assertEqual(body["content"], {"media": {"id": "urn:li:image:IMG1", "altText": "Alt matn"}})
        code, out = run("delete", out["post_urn"])
        self.assertTrue(out["dry_run"])
        code, out = run("delete", "urn:li:share:70001", "--confirm")
        self.assertEqual(code, 0, out)
        self.assertTrue([c for c in Fake.calls if c[0] == "DELETE"])

    def test_deleted_post_can_be_reposted(self):
        self._setup_and_auth()
        url = self.base + "/uz/banklar/maqola/"
        code, out = run("post", "--text", "1", "--article-url", url, "--confirm")
        run("delete", out["post_urn"], "--confirm")
        code, out = run("post", "--text", "2", "--article-url", url, "--confirm")
        self.assertEqual(code, 0, out)

    def test_webp_thumbnail_without_converter_degrades(self):
        self._setup_and_auth()
        old_which = pl.shutil.which
        pl.shutil.which = lambda name: None
        try:
            code, out = run("post", "--text", "w", "--article-url", self.base + "/uz/webp/", "--confirm")
        finally:
            pl.shutil.which = old_which
        self.assertEqual(code, 0, out)
        self.assertIn("Muqova qo'yilmadi", out["warning"])
        self.assertNotIn("thumbnail", Fake.posts[0][0]["content"]["article"])

    def test_expired_token_blocks_confirm(self):
        self._setup_and_auth()
        p = os.path.join(self.dir, "token.json")
        t = rj(p)
        t["expires_at"] = time.time() - 10
        wj(p, t)
        code, out = run("post", "--text", "x", "--confirm")
        self.assertEqual(code, 3)
        self.assertIn("auth", out["error"])
        self.assertEqual(Fake.posts, [])

    def test_revoked_token_message(self):
        self._setup_and_auth()
        p = os.path.join(self.dir, "token.json")
        t = rj(p)
        t["access_token"] = "REVOKED"
        wj(p, t)
        code, out = run("post", "--text", "x", "--confirm")
        self.assertEqual(code, 5)
        self.assertIn("401", out["error"])
        self.assertIn("auth", out["error"])

    def test_org_requires_scope(self):
        self._setup_and_auth()
        code, out = run("post", "--text", "x", "--as-org", "urn:li:organization:123", "--confirm")
        self.assertNotEqual(code, 0)
        self.assertIn("w_organization_social", out["error"])

    def test_too_long_and_https_only(self):
        os.environ.pop("PULS_LINKEDIN_ALLOW_HTTP")
        code, out = run("post", "--text", "x" * 3001)
        self.assertNotEqual(code, 0)
        self.assertIn("3000", out["error"])
        code, out = run("post", "--text", "x", "--link", "http://example.uz/")
        self.assertIn("https", out["error"])

    def test_bad_version(self):
        self._setup_and_auth()
        os.environ["LINKEDIN_VERSION"] = "2026-11"
        code, out = run("post", "--text", "x", "--confirm")
        self.assertIn("LINKEDIN_VERSION", out["error"])


if __name__ == "__main__":
    unittest.main()
