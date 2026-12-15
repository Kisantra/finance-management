"""Unduh revisi tersimpan langsung setelah login dari tautan laporan QC."""

import os
import zipfile
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from qc_login import local_qc_url, login_as_qc_admin


def check_download(page, url):
    report = local_qc_url(url)
    page.goto(url)
    login_as_qc_admin(page)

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
