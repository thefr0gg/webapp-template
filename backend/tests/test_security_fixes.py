"""Regression tests for: forged X-Forwarded-For, duplicate-email updates, refresh-token reuse."""

import pytest
from backend.client_ip import get_client_ip
from backend.database.tables import RefreshToken
from backend.settings import settings

AUTH = "/api/v1/auth"
USERS = "/api/v1/users"


class FakeConn:
    def __init__(self, peer="10.0.0.9", xff=None):
        self.client = type("C", (), {"host": peer})() if peer else None
        self.headers = {"x-forwarded-for": xff} if xff is not None else {}


@pytest.fixture()
def proxies(monkeypatch):
    def _set(n):
        monkeypatch.setattr(settings, "trusted_proxy_count", n)

    return _set


class TestClientIp:
    def test_header_ignored_by_default(self):
        assert get_client_ip(FakeConn(xff="1.2.3.4")) == "10.0.0.9"

    def test_no_client(self):
        assert get_client_ip(FakeConn(peer=None)) == "unknown"

    def test_one_trusted_proxy_uses_rightmost_hop(self, proxies):
        proxies(1)
        # "6.6.6.6" was supplied by the client; the proxy appended the real address.
        assert get_client_ip(FakeConn(xff="6.6.6.6, 203.0.113.7")) == "203.0.113.7"

    def test_two_trusted_proxies(self, proxies):
        proxies(2)
        assert get_client_ip(FakeConn(xff="6.6.6.6, 203.0.113.7, 10.1.1.1")) == "203.0.113.7"

    def test_short_or_missing_header_falls_back_to_peer(self, proxies):
        proxies(2)
        assert get_client_ip(FakeConn(xff="203.0.113.7")) == "10.0.0.9"
        assert get_client_ip(FakeConn()) == "10.0.0.9"

    def test_ignores_blank_entries(self, proxies):
        proxies(1)
        assert get_client_ip(FakeConn(xff="1.1.1.1, ,")) == "1.1.1.1"


class TestRateLimitCannotBeSpoofed:
    def _hammer(self, client, login, n=12, vary_header=True):
        codes = []
        for i in range(n):
            headers = {"X-Forwarded-For": f"9.9.9.{i}"} if vary_header else {}
            res = client.post(
                f"{AUTH}/login",
                json={"email": "x@example.com", "password": "Wrong-password1"},
                headers=headers,
            )
            codes.append(res.status_code)
        return codes

    def test_rotating_forwarded_for_does_not_reset_the_limit(self, client, login):
        codes = self._hammer(client, login)
        assert codes[:10] == [401] * 10
        assert codes[10:] == [429, 429]

    def test_behind_a_trusted_proxy_each_real_client_has_its_own_bucket(self, client, proxies):
        proxies(1)

        def attempt(real_ip, spoof="6.6.6.6"):
            return client.post(
                f"{AUTH}/login",
                json={"email": "x@example.com", "password": "Wrong-password1"},
                headers={"X-Forwarded-For": f"{spoof}, {real_ip}"},
            ).status_code

        assert [attempt("203.0.113.1") for _ in range(11)][-1] == 429
        # A different real client is unaffected, and the forged left-hand entry is irrelevant.
        assert attempt("203.0.113.2") == 401
        assert attempt("203.0.113.1", spoof="7.7.7.7") == 429


class TestDuplicateEmailOnUpdate:
    def test_changing_to_a_taken_email_is_a_400_not_a_500(self, client, make_user, auth_headers):
        make_user("taken@example.com")
        me = client.get(f"{AUTH}/me", headers=auth_headers).json()
        res = client.patch(
            f"{USERS}/{me['id']}", json={"email": "taken@example.com"}, headers=auth_headers
        )
        assert res.status_code == 400
        assert res.json()["detail"] == "Email already registered"

    def test_failed_update_leaves_the_account_usable(self, client, make_user, auth_headers):
        make_user("taken@example.com")
        me = client.get(f"{AUTH}/me", headers=auth_headers).json()
        client.patch(
            f"{USERS}/{me['id']}", json={"email": "taken@example.com"}, headers=auth_headers
        )
        after = client.get(f"{AUTH}/me", headers=auth_headers)
        assert after.status_code == 200
        assert after.json()["email"] == "user@example.com"
        ok = client.patch(
            f"{USERS}/{me['id']}", json={"email": "free@example.com"}, headers=auth_headers
        )
        assert ok.status_code == 200

    def test_setting_your_own_email_again_is_fine(self, client, auth_headers):
        me = client.get(f"{AUTH}/me", headers=auth_headers).json()
        res = client.patch(f"{USERS}/{me['id']}", json={"email": me["email"]}, headers=auth_headers)
        assert res.status_code == 200


class TestRefreshTokenReuse:
    def test_replaying_a_rotated_token_is_reported_as_reuse(self, client, make_user, login):
        make_user()
        first = login().json()["refresh_token"]
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": first}).status_code == 200
        res = client.post(f"{AUTH}/refresh", json={"refresh_token": first})
        assert res.status_code == 401
        assert res.json()["detail"] == "Token reuse detected"

    def test_reuse_revokes_every_session_of_that_user(self, client, db, make_user, login):
        make_user()
        stolen = login().json()["refresh_token"]
        legit = client.post(f"{AUTH}/refresh", json={"refresh_token": stolen}).json()
        other_device = login().json()["refresh_token"]

        client.post(f"{AUTH}/refresh", json={"refresh_token": stolen})  # attacker replays

        assert db.query(RefreshToken).filter_by(revoked=False).count() == 0
        for token in (legit["refresh_token"], other_device):
            assert client.post(f"{AUTH}/refresh", json={"refresh_token": token}).status_code == 401

    def test_reuse_only_affects_the_offending_user(self, client, make_user, login):
        make_user("a@example.com")
        make_user("b@example.com")
        a = login("a@example.com").json()["refresh_token"]
        b = login("b@example.com").json()["refresh_token"]
        client.post(f"{AUTH}/refresh", json={"refresh_token": a})
        client.post(f"{AUTH}/refresh", json={"refresh_token": a})
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": b}).status_code == 200

    def test_unknown_token_does_not_revoke_anyone(self, client, db, make_user, login):
        make_user()
        login()
        from backend.auth.auth import Auth

        forged = Auth(db=db).create_access_token("nobody", [])  # wrong type, never stored
        assert client.post(f"{AUTH}/refresh", json={"refresh_token": forged}).status_code == 401
        assert db.query(RefreshToken).filter_by(revoked=False).count() == 1

    def test_replaying_a_logged_out_token_also_counts_as_reuse(self, client, make_user, login):
        make_user()
        token = login().json()["refresh_token"]
        client.post(f"{AUTH}/logout", json={"refresh_token": token})
        res = client.post(f"{AUTH}/refresh", json={"refresh_token": token})
        assert res.status_code == 401
        assert res.json()["detail"] == "Token reuse detected"
