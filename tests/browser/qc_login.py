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
    page.locator('input[type="email"]').first.fill(os.environ["QC_EMAIL"])
    page.locator('input[type="password"]').first.fill(os.environ["QC_PASSWORD"])
    page.locator('button[type="submit"]').first.click()
