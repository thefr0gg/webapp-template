USERS = "/api/v1/users"


def _me(client, headers):
    return client.get("/api/v1/auth/me", headers=headers).json()


class TestListAndDelete:
    def test_list_requires_auth(self, client):
        assert client.get(f"{USERS}/").status_code == 401

    def test_list_forbidden_for_regular_user(self, client, auth_headers):
        assert client.get(f"{USERS}/", headers=auth_headers).status_code == 403

    def test_admin_can_list_with_pagination(self, client, make_user, make_admin):
        headers = make_admin()
        make_user("b@example.com")
        make_user("c@example.com")
        res = client.get(f"{USERS}/?limit=2&offset=0", headers=headers)
        assert res.status_code == 200
        body = res.json()
        assert body["total"] == 3
        assert len(body["items"]) == 2
        assert body["limit"] == 2 and body["offset"] == 0
        rest = client.get(f"{USERS}/?limit=2&offset=2", headers=headers).json()
        assert len(rest["items"]) == 1

    def test_delete_forbidden_for_regular_user(self, client, auth_headers):
        me = _me(client, auth_headers)
        assert client.delete(f"{USERS}/{me['id']}", headers=auth_headers).status_code == 403

    def test_admin_can_delete(self, client, make_user, make_admin):
        headers = make_admin()
        _, victim = make_user("victim@example.com")
        assert client.delete(f"{USERS}/{victim['id']}", headers=headers).status_code == 204
        assert client.get(f"{USERS}/{victim['id']}", headers=headers).status_code == 404

    def test_delete_missing_user(self, client, make_admin):
        headers = make_admin()
        assert client.delete(f"{USERS}/does-not-exist", headers=headers).status_code == 404


class TestGet:
    def test_user_can_read_self(self, client, auth_headers):
        me = _me(client, auth_headers)
        res = client.get(f"{USERS}/{me['id']}", headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["email"] == "user@example.com"

    def test_user_cannot_read_others(self, client, make_user, auth_headers):
        _, other = make_user("other@example.com")
        assert client.get(f"{USERS}/{other['id']}", headers=auth_headers).status_code == 403

    def test_admin_can_read_others(self, client, make_user, make_admin):
        headers = make_admin()
        _, other = make_user("other@example.com")
        assert client.get(f"{USERS}/{other['id']}", headers=headers).status_code == 200

    def test_admin_gets_404_for_missing_user(self, client, make_admin):
        assert client.get(f"{USERS}/nope", headers=make_admin()).status_code == 404


class TestUpdate:
    def test_user_can_change_own_email(self, client, auth_headers):
        me = _me(client, auth_headers)
        res = client.patch(
            f"{USERS}/{me['id']}", json={"email": "new@example.com"}, headers=auth_headers
        )
        assert res.status_code == 200
        assert res.json()["email"] == "new@example.com"
        assert _me(client, auth_headers)["email"] == "new@example.com"

    def test_invalid_email_rejected(self, client, auth_headers):
        me = _me(client, auth_headers)
        assert (
            client.patch(
                f"{USERS}/{me['id']}", json={"email": "bad"}, headers=auth_headers
            ).status_code
            == 422
        )

    def test_user_cannot_update_others(self, client, make_user, auth_headers):
        _, other = make_user("other@example.com")
        res = client.patch(
            f"{USERS}/{other['id']}", json={"email": "x@example.com"}, headers=auth_headers
        )
        assert res.status_code == 403

    def test_only_admin_can_change_is_active(self, client, auth_headers):
        me = _me(client, auth_headers)
        res = client.patch(f"{USERS}/{me['id']}", json={"is_active": False}, headers=auth_headers)
        assert res.status_code == 403
        assert res.json()["detail"] == "Only admins can change is_active"

    def test_admin_can_deactivate_user(self, client, make_user, make_admin):
        headers = make_admin()
        _, other = make_user("other@example.com")
        res = client.patch(f"{USERS}/{other['id']}", json={"is_active": False}, headers=headers)
        assert res.status_code == 200
        assert res.json()["is_active"] is False

    def test_requires_auth(self, client):
        assert client.patch(f"{USERS}/x", json={"email": "a@example.com"}).status_code == 401
