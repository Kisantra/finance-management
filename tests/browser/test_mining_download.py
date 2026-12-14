"""Unduh revisi tersimpan langsung setelah login dari tautan laporan QC."""

import os
import zipfile
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def check_download(page, url):
    report = urlsplit(url)
    if report.hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("Gunakan server QA lokal")
    page.goto(url)
    page.locator('input[type="email"]').first.fill(os.environ["QC_EMAIL"])
    page.locator('input[type="password"]').first.fill(os.environ["QC_PASSWORD"])
    page.locator('button[type="submit"]').first.click()

    # Jangan muat ulang setelah login. Itu akan menyamarkan prefix yang hilang
    # saat tautan unduhan pertama kali dirender.
    link = page.get_by_role("link", name="Unduh Excel", exact=True)
    expect(link).to_be_visible()
    assert urlsplit(link.get_attribute("href")).path == report.path + "/export"
    with page.expect_download() as event:
        link.click()
    download = event.value
    assert download.suggested_filename.endswith(".xlsx")
    with zipfile.ZipFile(download.path()) as workbook:
        assert workbook.testzip() is None
        for index in range(1, 7):
            assert f"xl/worksheets/sheet{index}.xml" in workbook.namelist()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        check_download(browser.new_page(), os.environ["QC_MINING_REPORT_URL"])
        browser.close()
