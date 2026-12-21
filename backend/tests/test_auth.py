from sqlalchemy import create_engine, text

from tests.conftest import TEST_URL, register

AUTH = "/api/v1/auth"


def test_register_hashes_password_normalises_email_and_returns_tokens(client):
    body = register(client, email="  Asha@Example.COM ", password="correct-horse")
    assert body["user"]["email"] == "asha@example.com"
    assert body["user"]["currency"] == "INR" and body["token_type"] == "bearer" and body["expires_in"] == 900
    assert body["access_token"] and body["refresh_token"]
    assert "walletai_refresh" in client.cookies
    with create_engine(TEST_URL).connect() as c:
        stored = c.execute(text("select hashed_password from users where email='asha@example.com'")).scalar_one()
    assert stored.startswith("$2b$") and "correct-horse" not in stored
    me = client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200 and me.json()["full_name"] == "Test User"


def test_register_validation_and_duplicate_email(client):
    r = client.post(f"{AUTH}/register", json={"full_name": " ", "email": "not-an-email", "password": "short"})
    assert r.status_code == 422
    fields = {d["field"] for d in r.json()["error"]["details"]}
    assert {"full_name", "email", "password"} <= fields
    register(client, email="dup@example.com")
    r = client.post(f"{AUTH}/register", json={"full_name": "X", "email": "DUP@example.com", "password": "another-pass"})
    assert r.status_code == 409 and r.json()["error"]["details"][0]["field"] == "email"


def test_login_failure_does_not_reveal_which_field_was_wrong(client):
    register(client, email="me@example.com", password="right-password")
    wrong_pw = client.post(f"{AUTH}/login", json={"email": "me@example.com", "password": "nope-nope"})
    no_user = client.post(f"{AUTH}/login", json={"email": "ghost@example.com", "password": "nope-nope"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()
    assert wrong_pw.json()["error"] == {"code": "INVALID_CREDENTIALS", "message": "Invalid email or password", "details": []}
    ok = client.post(f"{AUTH}/login", json={"email": "ME@example.com", "password": "right-password", "remember_me": True})
    assert ok.status_code == 200 and ok.json()["user"]["email"] == "me@example.com"
    assert "Max-Age" in ok.headers["set-cookie"] and "HttpOnly" in ok.headers["set-cookie"]
    session = client.post(f"{AUTH}/login", json={"email": "me@example.com", "password": "right-password"})
    assert "Max-Age" not in session.headers["set-cookie"]  # remember me off → session cookie


def test_refresh_rotates_and_detects_reuse(client):
    first = register(client)["refresh_token"]
    client.cookies.clear()
    r = client.post(f"{AUTH}/refresh", json={"refresh_token": first})
    assert r.status_code == 200
    second = r.json()["refresh_token"]
    assert second != first
    assert client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"}).status_code == 200
    client.cookies.clear()
    # replaying the rotated token is treated as theft: it fails AND kills the newer token too
    assert client.post(f"{AUTH}/refresh", json={"refresh_token": first}).status_code == 401
    client.cookies.clear()
    assert client.post(f"{AUTH}/refresh", json={"refresh_token": second}).status_code == 401


def test_refresh_via_cookie_and_logout_revokes(client):
    register(client)
    assert client.post(f"{AUTH}/refresh").status_code == 200  # uses the HTTP-only cookie
    assert client.post(f"{AUTH}/logout").status_code == 204
    assert "walletai_refresh" not in client.cookies
    assert client.post(f"{AUTH}/refresh").status_code == 401


def test_bad_tokens_are_rejected(client):
    assert client.get(f"{AUTH}/me").status_code == 401
    assert client.get(f"{AUTH}/me", headers={"Authorization": "Bearer abc.def.ghi"}).status_code == 401
    refresh = register(client)["refresh_token"]
    # a refresh token is not an access token
    assert client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {refresh}"}).status_code == 401


def test_users_only_see_their_own_goals(client):
    a = {"Authorization": f"Bearer {register(client)['access_token']}"}
    b = {"Authorization": f"Bearer {register(client)['access_token']}"}
    g = client.post("/api/goals", json={"name": "Mine", "target_amount": "100", "target_date": "2030-01-01", "color": "#22c55e", "icon": "target"}, headers=a).json()
    assert client.get("/api/goals", headers=b).json()["items"] == []
    assert client.get(f"/api/goals/{g['id']}", headers=b).status_code == 404


def test_demo_account_is_seeded_once(client):
    r = client.post(f"{AUTH}/demo")
    assert r.status_code == 200 and r.json()["user"]["email"] == "demo@walletai.app"
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    goals = client.get("/api/goals", headers=h).json()
    assert len(goals["items"]) == 3 and goals["counts"]["REACHED"] == 1
    client.post(f"{AUTH}/demo")
    assert len(client.get("/api/goals", headers=h).json()["items"]) == 3
    # the demo account has no password, so it cannot be signed into with one
    assert client.post(f"{AUTH}/login", json={"email": "demo@walletai.app", "password": "anything!"}).status_code == 401


def test_forgot_password_is_identical_for_known_and_unknown_emails(client):
    register(client, email="known@example.com")
    a = client.post(f"{AUTH}/forgot-password", json={"email": "known@example.com"})
    b = client.post(f"{AUTH}/forgot-password", json={"email": "unknown@example.com"})
    assert a.status_code == b.status_code == 202 and a.json() == b.json()
