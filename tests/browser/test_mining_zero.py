"""Regresi C03. Gunakan URL draf TW III QC berbahasa Indonesia dengan saldo otomatis bukan nol."""

import os
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def check_zero(page):
    cash = page.get_by_role("button", name=re.compile(r"^Ubah Kas dan Bank, Triwulan III ·"))
    expect(cash).to_be_visible()
    original = cash.get_attribute("aria-label")
    assert not original.endswith(("· 0", "· —")), "Sediakan saldo otomatis selain nol"
    dialog = page.get_by_role("dialog")
    amount = dialog.get_by_label("Isian manual", exact=True)
    apply = dialog.get_by_role("button", name="Terapkan", exact=True)
    cash.click()
    expect(dialog.get_by_text("Nilai otomatis", exact=True)).to_be_visible()
    expect(amount).to_have_value("")
    amount.fill("0")
    amount.blur()
    expect(amount).to_have_value("0")
    apply.click()
    expect(cash).to_have_attribute("aria-label", re.compile(r"· 0$"))
    cash.click()
    expect(amount).to_have_value("0")
    amount.fill("")
    amount.blur()
    expect(amount).to_have_value("")
    apply.click()
    expect(cash).to_have_attribute("aria-label", original)


if __name__ == "__main__":
    url = os.environ["QC_MINING_DRAFT_URL"]
    parts = urlsplit(url)
    if parts.hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("Gunakan server QA lokal")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.goto(parts._replace(path="/login", query="", fragment="").geturl())
        page.locator('input[type="email"]').first.fill(os.environ["QC_EMAIL"])
        page.locator('input[type="password"]').first.fill(os.environ["QC_PASSWORD"])
        page.locator('button[type="submit"]').first.click()
        page.wait_for_url(lambda current: "/login" not in current)
        page.goto(url, wait_until="networkidle")
        check_zero(page)
        browser.close()
