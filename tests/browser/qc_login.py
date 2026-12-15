"""Login akun admin QC pada server loopback."""

import os
from urllib.parse import urlsplit


def local_qc_url(url):
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or parts.hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("Gunakan server QA lokal")
    return parts


def login_as_qc_admin(page):
    local_qc_url(page.url)
    email = os.environ.get("QC_EMAIL")
    password = os.environ.get("QC_PASSWORD")
    if bool(email) != bool(password):
        raise ValueError("Setel QC_EMAIL dan QC_PASSWORD bersama")
    page.locator('input[type="email"]').first.fill(email or "admin@gmail.com")
    page.locator('input[type="password"]').first.fill(password or "password")
    page.locator('button[type="submit"]').first.click()
