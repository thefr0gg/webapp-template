"""Unit tests for the Auth class, without going through HTTP."""

from datetime import timedelta

import pytest
from backend.auth.auth import Auth
from backend.settings import settings
from fastapi import HTTPException
from jose import jwt


@pytest.fixture()
def auth(db):
    return Auth(db=db)


@pytest.fixture()
def user(auth):
    from backend.database.tables import User

    u = User(email="unit@example.com", password_hash=auth.hash_password("Passw0rdXyz"))
    auth._save_user(u)
    return u


def decode(token):
    return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])


class TestPasswords:
    def test_hash_and_verify(self, auth):
        hashed = auth.hash_password("secret-password")
        assert hashed != "secret-password"
        assert auth.verify_password("secret-password", hashed)
        assert not auth.verify_password("other", hashed)

    def test_hashes_are_salted(self, auth):
        assert auth.hash_password("same") != auth.hash_password("same")


class TestTokens:
    def test_access_token_claims(self, auth, user):
        payload = decode(auth.create_access_token(user.id, ["admin"]))
        assert payload["sub"] == user.id
        assert payload["scopes"] == ["admin"]
        assert payload["type"] == "access"
        assert payload["jti"]

    def test_verify_access_token_roundtrip(self, auth, user):
        data = auth.verify_access_token(auth.create_access_token(user.id, ["a", "b"]))
        assert data.sub == user.id
        assert data.scopes == ["a", "b"]

    def test_expired_access_token(self, auth, user):
        token = auth.create_access_token(user.id, [], expires=timedelta(seconds=-1))
        with pytest.raises(HTTPException) as exc:
            auth.verify_access_token(token)
        assert exc.value.status_code == 401

    def test_token_signed_with_other_key_rejected(self, auth, user):
        forged = jwt.encode(
            {"sub": user.id, "jti": "x", "type": "access", "exp": 9999999999}, "wrong-key"
        )
        with pytest.raises(HTTPException):
            auth.verify_access_token(forged)

    def test_refresh_token_cannot_be_used_as_access_token(self, auth, user):
        refresh = auth.create_refresh_token(user.id, device_id="d")
        assert decode(refresh)["type"] == "refresh"
        with pytest.raises(HTTPException):
            auth.verify_access_token(refresh)

    def test_access_token_cannot_be_used_as_refresh_token(self, auth, user):
        with pytest.raises(HTTPException):
            auth.verify_refresh_token(auth.create_access_token(user.id, []))


class TestRefreshLifecycle:
    def test_rotate_revokes_old_and_issues_new(self, auth, user):
        old = auth.create_refresh_token(user.id, "device")
        new = auth.rotate_refresh_token(old)
        assert new != old
        with pytest.raises(HTTPException):
            auth.verify_refresh_token(old)
        assert auth.verify_refresh_token(new).user_id == user.id

    def test_rotation_keeps_device_id(self, auth, user):
        new = auth.rotate_refresh_token(auth.create_refresh_token(user.id, "my-device"))
        assert auth.verify_refresh_token(new).device_id == "my-device"

    def test_revoke_all_user_tokens(self, auth, user):
        tokens = [auth.create_refresh_token(user.id, f"d{i}") for i in range(3)]
        auth.revoke_all_user_tokens(user.id)
        for t in tokens:
            with pytest.raises(HTTPException):
                auth.verify_refresh_token(t)


class TestAuthenticate:
    def test_good_credentials(self, auth, user):
        assert auth.authenticate_user("unit@example.com", "Passw0rdXyz").id == user.id

    def test_bad_password(self, auth, user):
        assert auth.authenticate_user("unit@example.com", "nope") is None

    def test_unknown_email(self, auth):
        assert auth.authenticate_user("ghost@example.com", "x") is None

    def test_change_password_revokes_sessions(self, auth, user):
        refresh = auth.create_refresh_token(user.id, "d")
        auth.change_password(user.id, "Passw0rdXyz", "NewPassw0rd!")
        assert auth.authenticate_user("unit@example.com", "NewPassw0rd!")
        assert auth.authenticate_user("unit@example.com", "Passw0rdXyz") is None
        with pytest.raises(HTTPException):
            auth.verify_refresh_token(refresh)

    def test_change_password_requires_old_password(self, auth, user):
        with pytest.raises(HTTPException) as exc:
            auth.change_password(user.id, "wrong", "NewPassw0rd!")
        assert exc.value.status_code == 403


class TestBearerExtraction:
    class FakeRequest:
        def __init__(self, header=None):
            self.headers = {"authorization": header} if header else {}

    @pytest.mark.parametrize("header", [None, "", "Bearer", "Bearer   ", "Token abc", "abc"])
    def test_rejects_bad_headers(self, header):
        with pytest.raises(HTTPException) as exc:
            Auth.get_bearer_token(self.FakeRequest(header))
        assert exc.value.status_code == 401

    def test_extracts_token_case_insensitive_scheme(self):
        assert Auth.get_bearer_token(self.FakeRequest("bearer abc.def")) == "abc.def"
        assert Auth.get_bearer_token(self.FakeRequest("Bearer abc.def")) == "abc.def"
