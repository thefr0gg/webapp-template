import time

import pytest

from backend.cache.cache_manager import CacheManager


def test_home_endpoint(client):
    res = client.get("/api/v1/")
    assert res.status_code == 200
    assert res.json() == {"status_code": 200}


def test_home_endpoint_is_rate_limited(client):
    codes = [client.get("/api/v1/").status_code for _ in range(12)]
    assert codes[:10] == [200] * 10
    assert 429 in codes[10:]


def test_cors_allows_configured_origin_without_credentials(client):
    res = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-credentials" not in res.headers


def test_cors_blocks_other_origins(client):
    res = client.options(
        "/api/v1/auth/login",
        headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in res.headers


class TestCacheManager:
    def test_set_get_delete(self):
        cache = CacheManager(max_size=10, ttl=60)
        assert cache.get("k") is None
        cache.set("k", 1)
        assert cache.get("k") == 1
        assert cache.exists("k")
        assert cache.delete("k") is True
        assert cache.get("k") is None

    def test_clear(self):
        cache = CacheManager(max_size=10, ttl=60)
        cache.set("a", 1)
        cache.set("b", 2)
        cache.clear()
        assert cache.is_empty()

    def test_max_size_evicts(self):
        cache = CacheManager(max_size=2, ttl=60)
        for i in range(5):
            cache.set(str(i), i)
        assert cache.get_size() <= 2

    def test_ttl_expiry(self):
        cache = CacheManager(max_size=10, ttl=1)
        cache.set("k", 1)
        time.sleep(1.2)
        assert cache.get("k") is None


def test_health_endpoint_is_unprefixed_and_not_rate_limited(client):
    for _ in range(30):
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json() == {"status": "ok"}
