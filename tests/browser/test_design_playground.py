"""Jalankan terhadap playground lokal atau build statis di PLAYGROUND_URL."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


URL = os.environ.get("PLAYGROUND_URL", "http://127.0.0.1:5199/").split("#")[0]
PREVIEWS = Path(__file__).resolve().parents[2] / "resources/design-system/previews"


def check_catalog(browser, mobile):
    page = browser.new_page(viewport={"width": 390 if mobile else 1366, "height": 844}, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.method) if r.method not in ("GET", "HEAD") else None)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(URL + "#Button")
    expect(page.locator("[data-preview=Button]")).to_be_visible()
    links = page.locator("aside nav a").evaluate_all("links => links.map(a => a.hash.slice(1))")
    demos = {f.stem for f in PREVIEWS.glob("*.tsx")}
    assert len(set(links)) == len(links)
    assert set(links) == demos | {"colors", "type", "spacing"}
    if mobile:
        page.get_by_role("button", name="Tema gelap").click()

    for key in links:
        page.evaluate("key => { location.hash = key }", key)
        expect(page.locator("aside [aria-current]")).to_have_attribute("href", "#" + key)
        if key in demos:
            preview = page.locator(f'[data-preview="{key}"]')
            expect(preview).to_be_visible()
            assert "Contoh gagal dimuat" not in preview.inner_text(), key
            assert page.locator("main dl dt").count(), key
            if key == "BankLogo":
                expect(preview.locator("img")).to_have_count(8)
                for logo in preview.locator("img").all():
                    assert logo.evaluate("image => image.decode().then(() => image.naturalWidth > 0)")
            if key == "Tabs":
                assert preview.evaluate("e => e.scrollWidth <= e.clientWidth")
                preview.get_by_role("tab", name="Neraca").click()
                expect(preview).to_contain_text("Semua nilai tersedia")
            page.locator("#viewer-tab-code").click()
            expect(page.locator("#viewer-panel-code pre")).to_contain_text("import ")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), key

    if mobile:
        page.get_by_role("button", name="Buka katalog").click()
    else:
        page.keyboard.press("/")
    search = page.locator("[data-search]:visible")
    search.fill("CurrencyInput")
    search.press("Enter")
    expect(page.locator("[data-preview=CurrencyInput]")).to_be_visible()
    page.reload()
    expect(page.locator("[data-preview=CurrencyInput]")).to_be_visible()
    assert page.evaluate("document.documentElement.classList.contains('dark')") == mobile

    page.goto(URL + "#QuickAddCategoryDialog")
    preview = page.locator("[data-preview=QuickAddCategoryDialog]")
    trigger = preview.get_by_role("button", name="Tambah Kategori")
    trigger.click()
    dialog = page.get_by_role("dialog", name="Tambah Kategori")
    dialog.get_by_role("radio", name="Kelompok", exact=True).click()
    dialog.get_by_role("button", name="Tambah", exact=True).click()
    expect(dialog.get_by_text("Nama kategori wajib diisi")).to_be_visible()
    dialog.get_by_role("textbox", name="Nama Kelompok *").fill("Kelompok Contoh")
    dialog.get_by_role("button", name="Tambah", exact=True).click()
    expect(dialog).to_be_hidden()
    expect(trigger).to_be_focused()
    expect(preview.get_by_text("Kelompok Contoh")).to_be_visible()
    page.get_by_role("button", name="Atur ulang pratinjau").click()
    expect(preview.get_by_text("Kelompok Contoh")).to_have_count(0)

    assert not errors, errors
    print(f"{len(links)} halaman lulus pada lebar {page.viewport_size['width']} px")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chrome = playwright.chromium.launch(channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
        for small in (False, True):
            check_catalog(chrome, small)
        chrome.close()
