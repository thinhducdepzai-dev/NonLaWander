"""Offline 2.6 benchmark. Use Playwright 1.56.0 and the real Wander UI."""
import argparse
import base64
import json
import os
import platform
import statistics
import subprocess
import tempfile
from importlib.metadata import version
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROMPT = "Xếp Cà phê Đinh 14–15h → Chụp ảnh lúc 16h → Phở lúc 19h, 200–300k/người"
TRIP_DATE = "2026-12-18"
TILE_DELAY_MS = 150
TILE = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7AAAAABJRU5ErkJggg=="
)
START_SERVER = """
import { createWanderServer } from './server.mjs';
const server = createWanderServer({ testData: true, env: { NONLA_LIBRARY_DB: process.argv[1], NONLA_LLM_MODE: 'mock' } });
server.listen(0, '127.0.0.1', () => console.log(server.address().port));
"""


def stats(values):
    return {"median": statistics.median(values), "min": min(values), "max": max(values)}


def measure(browser, origin):
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    counted = {"tile_requests": 0, "model_posts": 0}

    def route_request(route):
        address = urlsplit(route.request.url)
        if address.netloc == "tile.openstreetmap.org":
            counted["tile_requests"] += 1
            route.fulfill(content_type="image/png", body=TILE)
        elif f"{address.scheme}://{address.netloc}" == origin:
            if address.path == "/api/wander-ai/options" and route.request.method == "POST":
                counted["model_posts"] += 1
            route.continue_()
        else:
            route.abort()

    context.route("**/*", route_request)
    page = context.new_page()
    # One browser-side delay per tile batch simulates tile latency independently of pin setup.
    page.add_init_script("""(function () {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        ...descriptor,
        set(url) {
          if (String(url).startsWith('https://tile.openstreetmap.org/')) {
            setTimeout(() => descriptor.set.call(this, url), %d);
          } else descriptor.set.call(this, url);
        }
      });
    })()""" % TILE_DELAY_MS)
    try:
        page.goto(origin + "/#library", wait_until="commit")
        library = page.wait_for_function("""() => {
          const search = document.querySelector('#library-query');
          const link = document.querySelector('#library-places a[href]');
          return search?.checkVisibility() && !search.disabled && link?.checkVisibility()
            ? { ms: performance.now(), count: document.querySelectorAll('#library-places a[href]').length } : null;
        }""").json_value()

        page.locator("#library-query").fill("ca phe dinh")
        expect(page.locator("#library-places a")).to_have_count(1)
        page.locator("#library-map-mode").evaluate("""link => link.addEventListener('click', () => {
          const start = performance.now();
          const result = window.baselineMap = {};
          function check() {
            const pin = document.querySelector('.wander-pin[data-place-id="dinh-cafe"]');
            if (result.pinMs === undefined && pin?.checkVisibility() && pin.tabIndex >= 0) {
              const rect = pin.getBoundingClientRect();
              if (pin.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) {
                result.pinMs = performance.now() - start;
              }
            }
            const tiles = [...document.querySelectorAll('.leaflet-tile-pane img')];
            if (result.tilesMs === undefined && tiles.length && tiles.every(img => img.classList.contains('leaflet-tile-loaded'))) {
              result.tilesMs = performance.now() - start;
              result.tileImages = tiles.length;
            }
            if (result.pinMs === undefined || result.tilesMs === undefined) requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        }, { capture: true, once: true })""")
        page.locator("#library-map-mode").click()
        mapping = page.wait_for_function("""() => window.baselineMap?.pinMs !== undefined &&
              window.baselineMap?.tilesMs !== undefined ? window.baselineMap : null""").json_value()
        page.locator('.wander-pin[data-place-id="dinh-cafe"]').click()
        expect(page.locator("#map-preview")).to_contain_text("Cà phê Đinh")
        assert counted["tile_requests"] >= mapping["tileImages"] > 0

        page.goto(origin + "/#home")
        page.locator("#home-create-trip").click()
        for field, value in {"startDate": TRIP_DATE, "endDate": TRIP_DATE, "startTime": "08:00", "endTime": "23:00"}.items():
            page.locator(f'#calendar-range-form [name="{field}"]').fill(value)
        page.locator('#calendar-range-form [type="submit"]').click()
        page.locator('[data-calendar-mode="manual"]').click()
        page.locator("#calendar-open-ai").click()
        page.locator("#calendar-chat-model").click()
        page.locator('[data-model-id="wander-mock"]').click()
        expect(page.locator("#calendar-chat-model-label")).to_have_text("AI giả lập")
        draft_key = "nonla-wander-v2:" + page.url.split("#trip/")[1].split("?")[0]
        read_draft = "key => JSON.parse(localStorage.getItem(key)).draft"
        original_draft = page.evaluate(read_draft, draft_key)
        page.locator("#calendar-message").fill(PROMPT)
        page.locator("#calendar-message-form").evaluate("""form => form.addEventListener('submit', () => {
          window.baselineAgentStart = performance.now();
        }, { capture: true, once: true })""")
        page.locator('#calendar-message-form [type="submit"]').click()
        agent_ms = page.wait_for_function("""() => {
          const last = document.querySelector('#calendar-messages > li:last-child');
          const button = last?.querySelector('.calendar-agent-choice button:not(:disabled)');
          return window.baselineAgentStart && button?.checkVisibility()
            ? performance.now() - window.baselineAgentStart : null;
        }""").json_value()
        reply = page.locator("#calendar-messages > li").last
        expect(reply).to_contain_text("Đã chọn 0/3 địa điểm")
        expect(reply).to_contain_text("14:00")
        expect(reply.get_by_role("button", name="Chọn Cà phê Đinh")).to_be_enabled()
        assert page.evaluate(read_draft, draft_key) == original_draft
        assert counted["model_posts"] > 0, "Agent fell back without using the mock model"
        return {"list_ms": library["ms"], "list_rows": library["count"], "pins_ms": mapping["pinMs"],
                "tiles_ms": mapping["tilesMs"], "agent_ms": agent_ms, "tile_images": mapping["tileImages"],
                "tile_requests": counted["tile_requests"], "mock_posts": counted["model_posts"]}
    finally:
        context.close()


def main():
    arguments = argparse.ArgumentParser()
    arguments.add_argument("--runs", type=int, default=5)
    args = arguments.parse_args()
    if args.runs < 5:
        arguments.error("--runs must be at least 5")

    with tempfile.TemporaryDirectory(prefix="nonla-wander-26-") as folder:
        server = subprocess.Popen(
            ["node", "--input-type=module", "-e", START_SERVER, str(Path(folder) / "library.sqlite")],
            cwd=ROOT, stdout=subprocess.PIPE, text=True, env={k: v for k, v in os.environ.items() if k != "NODE_OPTIONS"},
        )
        try:
            port = int(server.stdout.readline())
            origin = f"http://127.0.0.1:{port}"
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                browser_version = browser.version
                warmup = measure(browser, origin)
                samples = [{"run": index + 1, **measure(browser, origin)} for index in range(args.runs)]
                browser.close()
            usage = json.loads(subprocess.check_output(
                ["node", "-e", "fetch(process.argv[1]).then(r => r.text()).then(console.log)", origin + "/api/wander-ai/usage"],
                cwd=ROOT, text=True,
            ))["usage"]
            assert sum(record["attempts"] for record in usage) == warmup["mock_posts"] + sum(
                sample["mock_posts"] for sample in samples
            )
            assert all(row["mode"] == "mock" and row["spent"] == row["reserved"] == row["unknown"] == 0 for row in usage)
        finally:
            server.terminate()
            server.communicate(timeout=10)

    print(json.dumps({
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "environment": {"os": platform.platform(), "browser": browser_version, "python": platform.python_version(),
                        "playwright": version("playwright"), "node": subprocess.check_output(["node","-v"], text=True).strip()},
        "config": {"viewport": [1440, 900], "reduced_motion": "reduce", "fresh_context_per_run": True,
                   "warmups": 1, "tile_stub_delay_ms": TILE_DELAY_MS, "agent_mode": "mock",
                   "trip": [TRIP_DATE, "08:00", "23:00"], "prompt": PROMPT},
        "samples": samples, "summary": {key: stats([sample[key] for sample in samples])
                                        for key in ("list_ms", "pins_ms", "tiles_ms", "agent_ms")},
        "ledger": usage,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
