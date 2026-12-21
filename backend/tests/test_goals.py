from datetime import date, timedelta

from tests.conftest import new_user

FUTURE = (date.today() + timedelta(days=60)).isoformat()


def payload(**over):
    body = {"name": "Holiday trip", "target_amount": "100000", "saved_amount": "5000", "target_date": FUTURE,
            "color": "#0EA5E9", "icon": "plane", "note": "Goa in January"}
    body.update(over)
    return body


def test_requires_authentication(client):
    r = client.get("/api/goals")
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "UNAUTHORIZED"
    assert client.get("/api/goals", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_create_and_read_goal_with_decimal_maths(client, auth):
    r = client.post("/api/goals", json=payload(), headers=auth)
    assert r.status_code == 201, r.text
    g = r.json()
    assert g["status"] == "ACTIVE"
    assert g["currency"] == "INR"  # app default
    assert g["color"] == "#0ea5e9"
    assert (g["target_amount"], g["saved_amount"], g["remaining_amount"], g["progress_percent"]) == ("100000.00", "5000.00", "95000.00", "5.00")
    assert client.get(f"/api/goals/{g['id']}", headers=auth).json()["name"] == "Holiday trip"
    listing = client.get("/api/goals", headers=auth).json()
    assert len(listing["items"]) == 1 and listing["counts"] == {"ACTIVE": 1, "PAUSED": 0, "REACHED": 0}


def test_decimal_precision_no_float_drift(client, auth):
    g = client.post("/api/goals", json=payload(target_amount="0.30", saved_amount="0.10"), headers=auth).json()
    assert g["progress_percent"] == "33.33"
    assert g["remaining_amount"] == "0.20"


def test_validation_messages(client, auth):
    cases = {
        "Goal name is required": payload(name="   "),
        "Target amount must be greater than zero": payload(target_amount="0"),
        "Saved amount cannot be negative": payload(saved_amount="-1"),
        "Saved amount cannot exceed the target amount": payload(saved_amount="200000"),
        "Target amount can have at most 2 decimal places": payload(target_amount="10.555"),
    }
    for message, body in cases.items():
        r = client.post("/api/goals", json=body, headers=auth)
        assert r.status_code == 422, body
        assert r.json()["error"]["message"] == message
    r = client.post("/api/goals", json=payload(target_date="2026-02-31"), headers=auth)
    assert r.status_code == 422 and r.json()["error"]["details"][0]["field"] == "target_date"


def test_auto_reached_and_status_rules(client, auth):
    g = client.post("/api/goals", json=payload(target_amount="1000", saved_amount="400"), headers=auth).json()
    gid = g["id"]
    # pause → not active; can't be paused twice from a non-active state
    assert client.patch(f"/api/goals/{gid}/status", json={"status": "PAUSED"}, headers=auth).json()["status"] == "PAUSED"
    assert client.get("/api/goals?status=ACTIVE", headers=auth).json()["items"] == []
    # saving while paused keeps it paused
    assert client.put(f"/api/goals/{gid}", json={"saved_amount": "1000"}, headers=auth).json()["status"] == "PAUSED"
    # resuming a goal that is already fully saved is refused
    r = client.patch(f"/api/goals/{gid}/status", json={"status": "ACTIVE"}, headers=auth)
    assert r.status_code == 409 and r.json()["error"]["code"] == "CONFLICT"
    # mark complete
    done = client.patch(f"/api/goals/{gid}/status", json={"status": "REACHED"}, headers=auth).json()
    assert done["status"] == "REACHED" and done["progress_percent"] == "100.00"
    # raising the target re-opens it
    reopened = client.put(f"/api/goals/{gid}", json={"target_amount": "2000"}, headers=auth).json()
    assert reopened["status"] == "ACTIVE" and reopened["progress_percent"] == "50.00"
    # saving the rest reaches it automatically
    assert client.put(f"/api/goals/{gid}", json={"saved_amount": "2000"}, headers=auth).json()["status"] == "REACHED"


def test_create_already_reached(client, auth):
    g = client.post("/api/goals", json=payload(target_amount="500", saved_amount="500"), headers=auth).json()
    assert g["status"] == "REACHED" and g["progress_percent"] == "100.00" and g["remaining_amount"] == "0.00"


def test_update_validation(client, auth):
    gid = client.post("/api/goals", json=payload(), headers=auth).json()["id"]
    r = client.put(f"/api/goals/{gid}", json={"saved_amount": "100001"}, headers=auth)
    assert r.status_code == 422 and r.json()["error"]["message"] == "Saved amount cannot exceed the target amount"
    assert client.put(f"/api/goals/{gid}", json={"name": None}, headers=auth).status_code == 422
    # unchanged after the failed updates
    assert client.get(f"/api/goals/{gid}", headers=auth).json()["saved_amount"] == "5000.00"
    edited = client.put(f"/api/goals/{gid}", json={"name": "Bali trip", "color": "#22c55e", "icon": "palmtree", "note": ""}, headers=auth).json()
    assert (edited["name"], edited["color"], edited["icon"], edited["note"]) == ("Bali trip", "#22c55e", "palmtree", None)


def test_ownership_isolation(client, auth):
    gid = client.post("/api/goals", json=payload(), headers=auth).json()["id"]
    other = new_user(client)
    assert client.get("/api/goals", headers=other).json()["items"] == []
    for method, extra in (("get", {}), ("put", {"json": {"name": "x"}}), ("delete", {})):
        r = getattr(client, method)(f"/api/goals/{gid}", headers=other, **extra)
        assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"
    assert client.patch(f"/api/goals/{gid}/status", json={"status": "PAUSED"}, headers=other).status_code == 404


def test_delete(client, auth):
    gid = client.post("/api/goals", json=payload(), headers=auth).json()["id"]
    assert client.delete(f"/api/goals/{gid}", headers=auth).status_code == 204
    assert client.get(f"/api/goals/{gid}", headers=auth).status_code == 404
    assert client.delete(f"/api/goals/{gid}", headers=auth).status_code == 404


def test_contribution_is_atomic_and_auto_reaches(client, auth):
    g = client.post("/api/goals", json=payload(target_amount="1000", saved_amount="900"), headers=auth).json()
    url = f"/api/goals/{g['id']}/contributions"
    assert client.post(url, json={"amount": "0"}, headers=auth).status_code == 422
    r = client.post(url, json={"amount": "150"}, headers=auth)
    assert r.status_code == 422 and r.json()["error"]["details"][0]["field"] == "amount"
    r = client.post(url, json={"amount": "60.50"}, headers=auth).json()
    assert (r["saved_amount"], r["status"]) == ("960.50", "ACTIVE")
    r = client.post(url, json={"amount": "39.50"}, headers=auth).json()
    assert (r["saved_amount"], r["progress_percent"], r["status"]) == ("1000.00", "100.00", "REACHED")
    assert client.post(url, json={"amount": "1"}, headers=auth).status_code == 409
    other = new_user(client)
    assert client.post(url, json={"amount": "1"}, headers=other).status_code == 404


def test_concurrent_contributions_never_lose_updates(client, auth):
    """Ten parallel contributions through separate async DB sessions must all be applied (row lock)."""
    import asyncio
    import uuid as _uuid
    from decimal import Decimal

    from app.models.goal import SavingsGoal
    from app.services.goal_service import GoalService
    from tests.conftest import make_sessionmaker

    g = client.post("/api/goals", json=payload(target_amount="1000", saved_amount="0"), headers=auth).json()
    uid = _uuid.UUID(client.get("/api/v1/auth/me", headers=auth).json()["id"])
    gid = _uuid.UUID(g["id"])

    async def run() -> Decimal:
        Session = make_sessionmaker()

        async def one() -> None:
            async with Session() as db:
                await GoalService(db).contribute(uid, gid, Decimal("10"))

        await asyncio.gather(*(one() for _ in range(10)))
        async with Session() as db:
            return (await db.get(SavingsGoal, gid)).saved_amount

    assert asyncio.run(run()) == Decimal("100.00")
