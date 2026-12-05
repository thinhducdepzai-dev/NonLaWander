"""Check Library navigation using local data and a stubbed street-map tile."""
import json
import base64
import os

from playwright.sync_api import expect, sync_playwright

origin = "http://127.0.0.1:4319"
review_api = f"{origin}/api/library/review"
tile = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7AAAAABJRU5ErkJggg=="
)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.route("**/tile.openstreetmap.org/**", lambda route: route.fulfill(
        content_type="image/png", body=tile
    ))
    page.goto(f"{origin}/#library?q=ca+phe+dinh&view=map")
    pin = page.locator(".wander-pin").first
    pin.click()
    preview = page.locator("#map-preview")
    expect(preview).to_contain_text("Cà phê Đinh")
    preview.locator("a").click()
    page.wait_for_url("**/#library/dinh-cafe*")
    page.go_back()
    expect(preview).to_be_visible()
    expect(preview).to_contain_text("Cà phê Đinh")
    page.keyboard.press("Escape")
    expect(preview).to_be_hidden()
    page.reload()
    expect(pin).to_be_visible()
    expect(preview).to_be_hidden()
    assert page.request.post(review_api, data={}, headers={"Origin": origin}).status == 401
    viewer = browser.new_context()
    viewer.add_cookies([{"name": "session", "value": "viewer", "url": origin}])
    assert viewer.request.post(review_api, data={}, headers={"Origin": origin}).status == 403
    viewer.close()
    page.context.add_cookies([{"name": "session", "value": "reviewer-a", "url": origin}])
    for width, address in ((1440, "38 Quán Sứ"), (390, "40 Quán Sứ")):
        # Each viewport approves its own record in the shared SQLite store.
        candidate = {
            "id": f"live:pin-regression-{width}",
            "name": f"Drop In Café & Bistro {width}",
            "address": address,
            "sources": [{"url": "https://example.invalid/menu", "supports": ["name", "address"]}],
        }
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(f"{origin}/library-review.html")
        page.locator("#review-file").set_input_files({
            "name": "handoff.json", "mimeType": "application/json",
            "buffer": json.dumps({"version": 1, "candidates": [candidate]}).encode(),
        })
        page.locator("#review-rows input[type=checkbox]").check()
        page.locator("#review-publish").click()
        row = page.locator("#review-pins li").filter(has_text=candidate["name"])
        row.get_by_role("button", name="Đặt ghim").click()
        page.locator("#pin-map.leaflet-container").click()
        page.get_by_role("button", name="Lưu vị trí").click()
        expect(page.locator("#pin-editor")).to_be_hidden()
        page.reload()
        row.get_by_role("button", name="Chỉnh ghim").click()
        assert page.locator("[name=lat]").input_value()
        page.goto(f"{origin}/#library?q=drop+in+cafe+bistro+{width}&view=map")
        page.locator(".wander-pin").first.click()
        expect(page.locator("#map-preview")).to_contain_text(candidate["name"])
    browser.close()
