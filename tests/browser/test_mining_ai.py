"""Regresi pascalogin. Gunakan periode QC kosong, AI aktif, tanpa transaksi."""

import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from qc_login import local_qc_url, login_as_qc_admin


def check_empty_period(page, url):
    report = local_qc_url(url)
    if not report.path.startswith("/c/qc"):
        raise ValueError("Gunakan server dan perusahaan QC lokal")
    page.goto(url)
    login_as_qc_admin(page)

    # Jangan reload. Dokumen login masih memuat token meta untuk sesi sebelumnya.
    data_menu = page.get_by_role("button", name="Kelola data", exact=True)
    data_menu.click()
    suggestions = page.get_by_role("menuitem", name="Usulan AI", exact=True)
    expect(suggestions).to_be_enabled(timeout=15_000)
    with page.expect_response("**/reports/mining/suggestions") as posted:
        suggestions.click()
    response = posted.value
    assert response.status == 200
    assert urlsplit(response.url).path == report.path + "/suggestions"
    assert response.json() == {"suggestions": [], "uncategorized": 0, "unresolved": []}
    dialog = page.get_by_role("dialog", name="Usulan pemetaan kategori", exact=True)
    expect(dialog.get_by_text("Tidak ada usulan pemetaan", exact=True)).to_be_visible()
    page.keyboard.press("Escape")
    expect(data_menu).to_be_focused()
    expect(page.get_by_text(re.compile(r"^Perubahan belum disimpan"))).to_have_count(0)


def check_report_layout(page, url):
    quarter = int(parse_qs(urlsplit(url).query)["quarter"][0])
    profit = page.get_by_role("tab", name="Laba Rugi", exact=True)
    profit.click()
    expect(profit).to_have_accessible_description(re.compile(r"^0/\d+ terisi$"))
    details = page.get_by_role("button", name="Kelengkapan isian", exact=True)
    details.click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_contain_text("Kelengkapan isian")
    expect(dialog).to_contain_text(re.compile(r"0 dari \d+ isian terisi"))
    expect(dialog).to_contain_text("Produksi")
    expect(dialog).not_to_contain_text("Laba Bersih")
    page.keyboard.press("Escape")
    expect(details).to_be_focused()
    sources = page.get_by_role("button", name="Sumber data", exact=True)
    exploration = page.locator('[data-cell="bF14"]')
    expect(exploration).to_have_attribute("data-source", "unmapped")
    expect(page.locator('[data-cell="bE14"]')).to_have_attribute("data-source", "manual")
    expect(page.locator('[data-cell="bJ14"]')).to_have_attribute("data-source", "formula")
    header = page.get_by_role("columnheader", name="Triwulan I", exact=True)
    expect(header).to_have_accessible_description(re.compile("Belum dipetakan"))
    sources.click()
    expect(dialog).to_contain_text("Triwulan I (F14)")
    expect(dialog).to_contain_text("Belum dipetakan")
    page.keyboard.press("Escape")
    expect(sources).to_be_focused()
    page.get_by_role("button", name=re.compile(r"^Ubah Eksplorasi, Triwulan I ")).click()
    expect(dialog).to_contain_text("Belum dipetakan")
    dialog.locator("input").first.fill("0")
    dialog.get_by_role("button", name="Terapkan", exact=True).click()
    expect(profit).to_have_accessible_description(re.compile(r"^1/\d+ terisi$"))
    expect(exploration).to_have_attribute("data-source", "override")
    expect(header).to_have_accessible_description(re.compile("Pengganti manual 1"))
    sources.click()
    expect(dialog).to_contain_text("Triwulan I (F14)")
    dialog.get_by_role("checkbox", name="Hanya isian kosong").check()
    expect(dialog).not_to_contain_text("Triwulan I (F14)")
    expect(dialog).to_contain_text("Triwulan I (F15)")
    page.keyboard.press("Escape")
    details.click()
    expect(dialog).to_contain_text(re.compile(r"1 dari \d+ isian terisi"))
    page.keyboard.press("Escape")
    expect(details).to_be_focused()
    page.get_by_role("button", name=re.compile(r"^Ubah Eksplorasi, Triwulan I ")).click()
    dialog.get_by_role("button", name="Kosongkan isian", exact=True).click()
    expect(exploration).to_have_attribute("data-source", "unmapped")
    expect(profit).to_have_accessible_description(re.compile(r"^0/\d+ terisi$"))
    expect(details).to_be_visible()
    table = page.get_by_role("region", name="Laba Rugi", exact=True)
    for period, label in enumerate(("I", "II", "III", "IV"), 1):
        header = table.get_by_role("columnheader", name=f"Triwulan {label}", exact=True)
        expect(header).to_have_count(int(period <= quarter))
    expect(table.get_by_role("columnheader", name="Total Realisasi")).to_be_visible()
    group = table.get_by_role("button", name="Beban Operasi", exact=True)
    detail = table.get_by_role("rowheader", name="Beban Umum", exact=True)
    group.click()
    expect(detail).to_have_count(0)
    expect(table.get_by_role("rowheader", name="Jumlah Beban Operasi")).to_be_visible()
    group.click()
    expect(detail).to_be_visible()

    toggle = page.get_by_role("button", name="Ringkasan", exact=True)
    validation = page.get_by_text(re.compile(r"temuan validasi$"))
    expect(toggle).to_have_attribute("aria-expanded", "true")
    expect(validation).to_be_visible()
    toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "false")
    expect(validation).to_be_visible()
    toggle.click()
    page.set_viewport_size({"width": 390, "height": 844})
    expect(page.locator("#mining-context")).to_have_count(0)
    expect(validation).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    sources.click()
    empty_filter = dialog.get_by_role("checkbox", name="Hanya isian kosong")
    expect(empty_filter).to_be_visible()
    # Judul dan filter memakai tepi yang sama, dengan ruang di bawah pemisah.
    assert empty_filter.evaluate("""checkbox => {
        const panel = checkbox.closest('[role="dialog"]')
        const title = panel.querySelector('h2')
        const box = checkbox.getBoundingClientRect()
        return panel.clientWidth === panel.scrollWidth
            && panel.getBoundingClientRect().left >= 15
            && Math.abs(title.getBoundingClientRect().left - box.left) < 1
            && box.top - title.parentElement.getBoundingClientRect().bottom >= 16
    }""")
    page.keyboard.press("Escape")
    expect(sources).to_be_focused()
    expect(table.get_by_role("columnheader")).to_have_count(2)
    page.get_by_role("button", name="Pilih kolom", exact=True).click()
    page.get_by_role("menuitemradio", name="Semua kolom", exact=True).click()
    expect(table.get_by_role("columnheader", name="Rencana Tahunan", exact=True)).to_be_visible()
    table.evaluate("element => element.scrollLeft = element.scrollWidth")
    assert table.evaluate("element => element.scrollLeft > 0")
    expect(table.get_by_role("columnheader").first).to_be_in_viewport()
    toggle.click()
    expect(page.get_by_role("dialog")).to_contain_text("Laba bersih sejak Januari")
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_have_count(0)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        url = os.environ["QC_MINING_EMPTY_URL"]
        check_empty_period(page, url)
        check_report_layout(page, url)
        browser.close()
