import requests
import json

base_url = "http://127.0.0.1:8000"

def test_root():
    res = requests.get(f"{base_url}/")
    print(f"Root: {res.status_code} - {res.json()}")

def test_login_fail():
    payload = {"email": "test@example.com", "password": "wrongpassword"}
    res = requests.post(f"{base_url}/api/auth/login", json=payload)
    print(f"Login Fail: {res.status_code} - {res.json()}")

if __name__ == "__main__":
    try:
        test_root()
        test_login_fail()
    except Exception as e:
        print(f"Test crashed: {e}")
