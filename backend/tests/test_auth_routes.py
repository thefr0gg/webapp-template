from datetime import timedelta

from backend.auth.auth import Auth
from backend.database.tables import AuthLog, RefreshToken
from conftest import PASSWORD

AUTH = "/api/v1/auth"


class TestRegister:
    def test_creates_user_without_leaking_password(self, client):
        res = client.post(f"{AUTH}/register", json={"email": "a@example.com", "password": PASSWORD})
        assert res.status_code == 201
        body = res.json()
        assert body["email"] == "a@example.com"
        assert body["is_active"] is True
        assert "password" not in body and "password_hash" not in body

    def test_duplicate_email_rejected(self, client, make_user):
        make_user("dup@example.com")
        res = client.post(
            f"{AUTH}/register", json={"email": "dup@example.com", "password": PASSWORD}
        )
        assert res.status_code == 400
        assert res.json()["detail"] == "Email already registered"

    def test_validates_input(self, client):
        assert (
            client.post(
                f"{AUTH}/register", json={"email": "nope", "password": PASSWORD}
            ).status_code
            == 422
        )
        assert (
            client.post(
                f"{AUTH}/register", json={"email": "a@example.com", "password": "short"}
            ).status_code
            == 422
        )

    def test_password_is_hashed(self, client, db, make_user):
        make_user("hash@example.com")
        from backend.database.tables import User

        stored = db.query(User).filter_by(email="hash@example.com").one()
        assert stored.password_hash != PASSWORD
        assert stored.password_hash.startswith("$2")  # bcrypt

    def test_rate_limited(self, client):
        codes = [
            client.post(
                f"{AUTH}/register", json={"email": f"u{i}@example.com", "password": PASSWORD}
            ).status_code
            for i in range(7)
        ]
        assert codes[:5] == [201] * 5
        assert codes[5:] == [429, 429]


class TestLogin:
    def test_returns_tokens_and_user_without_cookies(self, client, make_user, login):
        make_user()
        res = login()
        assert res.status_code == 200
        body = res.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"] and body["refresh_token"]
        assert body["expires_in"] == 15 * 60
        assert body["user"]["email"] == "user@example.com"
        assert "set-cookie" not in res.headers

    def test_wrong_password(self, client, make_user, login):
        make_user()
        res = login(password="WrongPassword1")
        assert res.status_code == 401
        assert res.json()["detail"] == "Invalid email or password"

    def test_unknown_user(self, client, login):
        assert login("ghost@example.com").status_code == 401

    def test_writes_auth_log_and_refresh_record(self, client, db, make_user, login):
        make_user()
        login()
        assert db.query(AuthLog).filter_by(event_type="login").count() == 1
        assert db.query(RefreshToken).filter_by(revoked=False).count() == 1

    def test_rate_limited(self, client, login):
        codes = [login("x@example.com").status_code for _ in range(12)]
        assert codes[:10] == [401] * 10
        assert codes[10:] == [429, 429]


class TestMe:
    def test_requires_token(self, client):
        res = client.get(f"{AUTH}/me")
        assert res.status_code == 401
        assert res.json()["detail"] == "Missing access token"
        assert res.headers["www-authenticate"] == "Bearer"

    def test_with_valid_token(self, client, auth_headers):
        res = client.get(f"{AUTH}/me", headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["email"] == "user@example.com"

    def test_rejects_non_bearer_scheme(self, client, auth_headers):
        token = auth_headers["Authorization"].split()[1]
        assert (
            client.get(f"{AUTH}/me", headers={"Authorization": f"Basic {token}"}).status_code == 401
        )
        assert client.get(f"{AUTH}/me", headers={"Authorization": "Bearer"}).status_code == 401

    def test_rejects_garbage_token(self, client):
        res = client.get(f"{AUTH}/me", headers={"Authorization": "Bearer not.a.jwt"})
        assert res.status_code == 401

    def test_cookies_are_not_accepted(self, client, auth_headers):
        token = auth_headers["Authorization"].split()[1]
        client.cookies.set("access_token", token)
        assert client.get(f"{AUTH}/me").status_code == 401

    def test_expired_token_rejected(self, client, db, make_user):
        _, user = make_user()
        token = Auth(db=db).create_access_token(user["id"], [], expires=timedelta(seconds=-5))
        res = client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 401

    def test_refresh_token_is_not_an_access_token(self, client, make_user, login):
        make_user()
        refresh = login().json()["refresh_token"]
        res = client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {refresh}"})
        assert res.status_code == 401

    def test_token_for_deleted_user(self, client, db, auth_headers):
        from backend.database.tables import User

        db.query(User).delete()
        db.commit()
        assert client.get(f"{AUTH}/me", headers=auth_headers).status_code == 401


class TestRefresh:
    def test_rotates_tokens(self, client, make_user, login):
        make_user()
        first = login().json()
        res = client.post(f"{AUTH}/refresh", json={"refresh_token": first["refresh_token"]})
        assert res.status_code == 200
        second = res.json()
        assert second["refresh_token"] != first["refresh_token"]
        assert (
            client.get(
                f"{AUTH}/me", headers={"Authorization": f"Bearer {second['access_token']}"}
            ).status_code
            == 200
        )

    def test_old_refresh_token_is_revoked_after_rotation(self, client, make_user, login):
        make_user()
        old = login().json()["refresh_token"]
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": old}).status_code == 200
        res = client.post(f"{AUTH}/refresh", json={"refresh_token": old})
        assert res.status_code == 401

    def test_access_token_is_not_a_refresh_token(self, client, auth_headers):
        access = auth_headers["Authorization"].split()[1]
        res = client.post(f"{AUTH}/refresh", json={"refresh_token": access})
        assert res.status_code == 401

    def test_invalid_token(self, client):
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": "junk"}).status_code == 401

    def test_requires_body(self, client):
        assert client.post(f"{AUTH}/refresh").status_code == 422


class TestLogout:
    def test_revokes_refresh_token(self, client, db, make_user, login):
        make_user()
        refresh = login().json()["refresh_token"]
        res = client.post(f"{AUTH}/logout", json={"refresh_token": refresh})
        assert res.status_code == 200
        assert res.json() == {"message": "Logged out"}
        assert db.query(RefreshToken).filter_by(revoked=False).count() == 0
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": refresh}).status_code == 401

    def test_is_idempotent_for_invalid_tokens(self, client):
        res = client.post(f"{AUTH}/logout", json={"refresh_token": "junk"})
        assert res.status_code == 200
