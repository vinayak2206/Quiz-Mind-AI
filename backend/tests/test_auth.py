"""Auth endpoints: register, login, me"""
import uuid
import requests


class TestAuth:
    def test_root(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/", timeout=10)
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_admin_login(self, api_client, base_url):
        r = api_client.post(
            f"{base_url}/api/auth/login",
            json={"email": "admin@quizmind.ai", "password": "Admin@123"},
            timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        assert "token" in d and isinstance(d["token"], str) and len(d["token"]) > 10
        assert d["user"]["email"] == "admin@quizmind.ai"
        assert d["user"]["role"] == "admin"

    def test_login_bad_password(self, api_client, base_url):
        r = api_client.post(
            f"{base_url}/api/auth/login",
            json={"email": "admin@quizmind.ai", "password": "wrong-pw"},
            timeout=15,
        )
        assert r.status_code == 401

    def test_register_success_and_me(self, api_client, base_url):
        email = f"TEST_reg+{uuid.uuid4().hex[:8]}@quizmind.ai"
        r = api_client.post(
            f"{base_url}/api/auth/register",
            json={"name": "Reg User", "email": email, "password": "Student@123"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["user"]["email"].lower() == email.lower()
        token = d["token"]

        # /me with bearer
        r2 = requests.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
        assert r2.status_code == 200
        assert r2.json()["email"].lower() == email.lower()

    def test_register_duplicate(self, api_client, base_url, test_user):
        r = api_client.post(
            f"{base_url}/api/auth/register",
            json={"name": test_user["name"], "email": test_user["email"], "password": "Student@123"},
            timeout=15,
        )
        assert r.status_code == 400

    def test_me_without_token(self, api_client, base_url):
        r = requests.get(f"{base_url}/api/auth/me", timeout=10)
        assert r.status_code == 401
