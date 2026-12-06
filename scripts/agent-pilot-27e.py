"""Run the three 2.7e Agent cases in isolated Chrome contexts."""
import argparse
import json
import os
import sqlite3
import subprocess
import tempfile
from pathlib import Path
from time import perf_counter
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ITINERARY = "Xếp cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 15:30 → từ 19h ăn lẩu hoặc nướng, 200–300k/người"
CAFE_URL = "https://example.invalid/pilot-dinh-menu"
DINNER_URL = "https://example.invalid/pilot-lau"
CASES = ("mo-ho", "du-ba-muc", "chang-xa")
START_SERVER = """
import { createWanderServer } from './server.mjs';
import { seedPilotLibrary } from './scripts/agent-pilot-27e-server.mjs';
const path = process.argv[1];
seedPilotLibrary(path);
const server = createWanderServer({ testData: true, env: { NONLA_LIBRARY_DB: path, NONLA_LLM_MODE: 'mock' } });
server.listen(0, '127.0.0.1', () => console.log(server.address().port));
"""
SEED_TRIP = """async () => {
  const { createTripStore } = await import('/trips.js');
  const { wallMinute } = await import('/calendar.js');
  const store = createTripStore(localStorage);
  const { id } = store.create();
  const at = (time) => wallMinute('2026-12-18', time);
  store.setCalendarRange(id, at('08:00'), at('23:00'));
  store.setCalendarMode(id, 'manual');
  store.confirm(id);
  return id;
}"""


def open_trip(page, origin, trip_id=None):
    if not trip_id:
        page.goto(origin + "/#home")
        page.locator("#home-create-trip").wait_for()
        trip_id = page.evaluate(SEED_TRIP)
    page.goto(f"{origin}/#trip/{trip_id}")
    panel = page.locator("#calendar-ai")
    if not panel.is_visible():
        page.locator("#calendar-open-ai").click()
    expect(panel).to_be_visible()
    return trip_id


def last_reply(page):
    return page.locator("#calendar-messages > li.calendar-message-demo").last


def stored_trip(page, trip_id):
    return page.evaluate("id => JSON.parse(localStorage.getItem('nonla-wander-v2:' + id))", trip_id)


def checkpoint(page, trace, label):
    trip = stored_trip(page, trace["tripId"])
    first = trace["initial"]
    event_ids = [event.get("placeId") for event in trip["draft"]["calendar"]["events"]]
    trace["checkpoints"].append({"at": label, "draftUnchanged": trip["draft"] == first["draft"],
                                 "confirmedUnchanged": trip["confirmed"] == first["confirmed"], "placeIds": event_ids,
                                 "receipts": len(trip.get("agentReceipts", [])),
                                 "scheduleReason": (trip.get("conversation", {}).get("agent") or {}).get("scheduleReason")})


def turn(page, action, trace, label):
    before = page.locator("#calendar-messages > li.calendar-message-demo").count()
    start = perf_counter()
    action()
    expect(page.locator("#calendar-messages > li.calendar-message-demo")).to_have_count(before + 1, timeout=30_000)
    reply = last_reply(page)
    trace["turns"].append({"action": label, "ms": round((perf_counter() - start) * 1000),
                           "fallback": "Đang dùng luật cục bộ." in reply.inner_text()})
    checkpoint(page, trace, label)
    if "stop" in trace:
        raise RuntimeError(trace["stop"])
    return reply


def send(page, message, trace):
    def action():
        page.locator('#calendar-message-form [type="submit"]').click()
    page.locator("#calendar-message").fill(message)
    return turn(page, action, trace, "send")


def choose(page, button, trace):
    return turn(page, button.click, trace, "choose")


def itinerary_to_dinner(page, read, original, trace):
    first = send(page, ITINERARY, trace)
    expect(first.locator(f'.calendar-agent-choice a[href="{CAFE_URL}"]')).to_have_count(1)
    expect(first).to_contain_text("13 Đinh Tiên Hoàng")
    expect(first).to_contain_text("Khi chọn đủ, các lượt sẽ tự lưu vào nháp nếu lịch vẫn hợp lệ.")
    assert read()["draft"] == original["draft"]
    cafe = first.locator('[data-agent-name="Cà phê Đinh"]')
    second = choose(page, cafe, trace)
    expect(second).to_contain_text("1/3")
    assert read()["draft"] == original["draft"]
    dinner = choose(page, second.locator('[data-agent-name="Dạo quanh Hồ Gươm"]'), trace)
    expect(dinner).to_contain_text("2/3")
    assert read()["draft"] == original["draft"]
    return dinner


def verify_repairs(page, trip_id):
    return page.evaluate("""async (id) => {
      const trip = JSON.parse(localStorage.getItem('nonla-wander-v2:' + id));
      const {calendarCommand, calendarOf, calendarLegs, placeCategory, timeOf, wallMinute} = await import('/calendar.js');
      const {placeById} = await import('/data.js');
      const {picks, awaiting} = trip.conversation.agent;
      const calendar = calendarOf(trip.draft);
      const at = time => wallMinute('2026-12-18', time);
      const pickupPlace = { ...placeById['discovery-pilot-pickup'], duration: 5, cost: 0 };
      const catalog = { ...placeById, [pickupPlace.id]: pickupPlace };
      const visit = (placeId, start) => {
        const place = catalog[placeId];
        return { id: 'check-' + placeId, title: place.name, category: placeCategory(place), placeId,
          start, end: start + place.duration };
      };
      const pickup = { ...visit(pickupPlace.id, at('18:00')), fixed: true };
      const baseline = { ...calendar, events: [...calendar.events, ...picks.slice(0, 2).map(({id, start}) => visit(id, start)), pickup] };
      const tryDinner = (event) => calendarCommand(baseline, { type: 'create', event }, 300_000, catalog);
      return awaiting.options.map(option => {
        const dinner = visit(option.id, option.start);
        const [leg] = calendarLegs([pickup, dinner], placeById);
        const repaired = tryDinner(dinner);
        return { start: timeOf(dinner.start), gap: dinner.start - pickup.end, walk: leg?.minutes,
          originalWalkConflict: tryDinner(visit(option.id, at('19:00'))).issues?.some(({code}) => code === 'walk'),
          valid: Boolean(repaired.calendar && !repaired.issues.length) };
      });
    }""", trip_id)


def test_case(browser, origin, case, trace, provider="mock"):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    pending = {}

    def route_request(route):
        parsed = urlsplit(route.request.url)
        if f"{parsed.scheme}://{parsed.netloc}" != origin:
            return route.abort()
        if parsed.path == "/api/wander-ai/options" and route.request.method == "POST":
            if "stop" in trace:
                return route.abort()
            entry = {"agent": route.request.post_data_json["agent"]}
            trace["requests"].append(entry)
            pending[route.request] = (perf_counter(), entry)
        route.continue_()

    def record_response(response):
        request = pending.pop(response.request, None)
        if request is None:
            return
        start, entry = request
        entry.update(ms=round((perf_counter() - start) * 1000), status=response.status)
        if response.status != 200:
            trace["stop"] = f"Backend HTTP {response.status}"
        try:
            body = response.json()
            entry.update(code=body.get("code"), reason=body.get("reason"), usage=body.get("usage"),
                         optionIds=[option["ids"] for option in body.get("options", [])])
            if response.status != 200:
                trace["stop"] += f' ({body.get("code", "unknown")})'
        except Exception as error:
            trace["stop"] = f"Không đọc được kết quả HTTP pilot: {type(error).__name__}"

    def record_failure(request):
        state = pending.pop(request, None)
        if state:
            start, entry = state
            entry.update(ms=round((perf_counter() - start) * 1000), error=request.failure)
            trace["stop"] = f"Yêu cầu pilot thất bại: {request.failure}"

    context.route("**/*", route_request)
    context.on("response", record_response)
    context.on("requestfailed", record_failure)
    try:
        page = context.new_page()
        trip_id = open_trip(page, origin)
        read = lambda: stored_trip(page, trip_id)
        original = read()
        trace.update(tripId=trip_id, initial={"draft": original["draft"], "confirmed": original["confirmed"]})
        assert original["draft"]["calendar"]["events"] == [] and original["confirmed"] is not None
        page.locator("#calendar-chat-model").click()
        model_id, model_label = ("wander-mock", "AI giả lập") if provider == "mock" else ("wander-openai", "OpenAI")
        page.locator(f'[data-model-id="{model_id}"]').click()
        expect(page.locator("#calendar-chat-model-label")).to_have_text(model_label)
        if case == "mo-ho":
            question = send(page, "Xếp giúp mình một buổi đi chơi.", trace)
            expect(question).to_contain_text("vibe nào")
            request_id = read()["conversation"]["agent"]["requestId"]
            assert read()["draft"] == original["draft"]
            choose(page, question.get_by_role("button", name="Khác", exact=True), trace)
            expect(last_reply(page)).to_contain_text("mô tả trong ô chat")
            assert read()["draft"] == original["draft"]
            result = send(page, "yên tĩnh để đọc sách", trace)
            expect(result).to_contain_text("Cà phê Đinh")
            expect(result.locator(f'a[href="{CAFE_URL}"]')).to_have_count(1)
            assert read()["conversation"]["agent"]["requestId"] == request_id
            assert read()["draft"] == original["draft"]
        else:
            dinner = itinerary_to_dinner(page, read, original, trace)
            branch = dinner.locator(".calendar-agent-choice").filter(has_text="12 Hàng Bạc")
            expect(branch.locator(f'a[href="{DINNER_URL}"]')).to_have_count(1)
            expect(branch.locator('a[href^="#library/discovery-pilot-lau"]')).to_have_count(1)
            if case == "du-ba-muc":
                choose(page, branch.get_by_role("button", name="Chọn Bếp thử"), trace)
                saved = read()
                events = saved["draft"]["calendar"]["events"]
                assert [event["placeId"] for event in events] == [
                    "dinh-cafe", "ho-guom", "discovery-pilot-lau",
                ]
                schedule = page.evaluate("""async (events) => {
                  const {calendarCosts, timeOf} = await import('/calendar.js');
                  return {times: events.map(({start, end}) => [timeOf(start), timeOf(end)]), costs: calendarCosts(events)};
                }""", events)
                assert [start for start, _ in schedule["times"]] == ["14:00", "15:30", "19:00"]
                assert schedule["costs"] == {"total": 255000, "missingCostCount": 0}
                trace["savedSchedule"] = schedule
                print(f"Saved schedule: {json.dumps(schedule)}", flush=True)
                assert len(saved["agentReceipts"]) == 1
                page.reload()
                expect(last_reply(page).get_by_role("button", name="Hoàn tác", exact=True)).to_be_visible()
                checkpoint(page, trace, "Tải lại sau khi lưu")
                assert read()["draft"] == saved["draft"]
                assert read()["confirmed"] == original["confirmed"]
                last_reply(page).get_by_role("button", name="Hoàn tác", exact=True).click()
                page.wait_for_function(
                    "id => JSON.parse(localStorage.getItem('nonla-wander-v2:' + id)).draft.calendar.events.length === 0",
                    arg=trip_id,
                )
                page.reload()
                checkpoint(page, trace, "Tải lại sau Hoàn tác")
                assert read()["draft"] == original["draft"]
            else:
                picks = read()["conversation"]["agent"]["picks"][:2]
                question = send(page, "18h tôi phải qua đón bạn, giữ bữa tối 19h", trace)
                expect(question).to_contain_text("đón bạn ở đâu lúc 18:00")
                assert read()["draft"] == original["draft"]
                assert read()["conversation"]["agent"]["picks"][:2] == picks
                repaired = send(page, "Điểm Đón Xa", trace)
                expect(repaired).to_contain_text("Chưa kịp bữa tối lúc 19:00")
                expect(repaired).to_contain_text("Giữ mốc đón bạn 18:00")
                assert read()["conversation"]["agent"]["picks"][:2] == picks
                assert trace["checkpoints"][-1]["scheduleReason"] == "schedule-walk"
                options = verify_repairs(page, trip_id)
                assert options and all(option["valid"] and option["originalWalkConflict"] and
                    option["gap"] >= option["walk"] for option in options), options
                for option in options:
                    expect(repaired).to_contain_text(option["start"])
                assert read()["draft"] == original["draft"]
                assert not read().get("agentReceipts")
                trace["repairs"] = options
                print(f"Walking repairs: {json.dumps(options)}", flush=True)
        assert read()["confirmed"] == original["confirmed"]
        assert trace["requests"], "Agent did not use the model backend"
        assert all(request.get("status") == 200 for request in trace["requests"])
        assert all(point["confirmedUnchanged"] for point in trace["checkpoints"])
        print(f'PASS {case}: {len(trace["requests"])} model HTTP requests', flush=True)
        return len(trace["requests"])
    finally:
        context.close()


def get_json(origin, route):
    with urlopen(origin + route, timeout=5) as response:
        return json.load(response)


def ledger_rows(path):
    connection = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
    try:
        opened_path = connection.execute("PRAGMA database_list").fetchone()[2]
        if Path(opened_path).resolve() != path:
            raise RuntimeError("SQLite mở sai tệp sổ pilot")
        connection.row_factory = sqlite3.Row
        return [dict(row) for row in connection.execute(
            "SELECT id, mode, state, amount, input, cached, output FROM wander_ai_attempts ORDER BY id"
        )]
    finally:
        connection.close()


def run_cases(origin, provider, report, report_path=None, ledger=None, cases=CASES):
    with sync_playwright() as playwright:
        browser_env = {key: value for key, value in os.environ.items() if key != "OPENAI_API_KEY"}
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), env=browser_env)
        print(f"Chrome {browser.version}", flush=True)
        count = 0
        for index, case in enumerate(cases):
            trace = {"case": case, "turns": [], "checkpoints": [], "requests": []}
            report["cases"].append(trace)
            before = len(ledger_rows(ledger)) if ledger else 0
            start = perf_counter()
            try:
                count += test_case(browser, origin, case, trace, provider)
                trace["result"] = "passed"
            except Exception as error:
                trace.update(result="failed", error=trace.get("stop", type(error).__name__))
                raise RuntimeError(f"{case}: {trace['error']}") from None
            finally:
                trace["ms"] = round((perf_counter() - start) * 1000)
                trace.pop("initial", None)
                report["remainingCases"] = cases[index + 1:]
                if ledger:
                    trace["ledger"] = ledger_rows(ledger)[before:]
                if report_path:
                    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        browser.close()
    return count


def resume_rows(folder, ledger):
    old = json.loads((folder / "report.json").read_text(encoding="utf-8"))
    cases = old.get("cases", [])
    if (old.get("preflight", {}).get("ledgerPath") != str(ledger)
            or [(case["case"], case["result"]) for case in cases] != [("mo-ho", "passed"), ("du-ba-muc", "failed")]
            or old.get("remainingCases") != ["chang-xa"]):
        raise RuntimeError("Báo cáo không khớp phiên pilot đã dừng ở ca 2")
    rows = [row for case in cases for row in case["ledger"]]
    if len(rows) != 4 or any(row["mode"] != "openai" or row["state"] == "reserved" for row in rows):
        raise RuntimeError("Đợt tiếp tục cần sổ có đúng bốn lượt trước và không còn khoản đang giữ")
    if not ledger.is_file() or ledger_rows(ledger) != rows:
        raise RuntimeError("Nội dung sổ hiện tại khác báo cáo pilot trước")
    return rows


def run_guarded(mode, resume_dir=None):
    resuming = resume_dir is not None
    folder = resume_dir.resolve(strict=True) if resuming else Path(tempfile.mkdtemp(prefix=f"nonla-agent-27e-{mode}-")).resolve()
    expected_ledger = folder / "pilot-ai.sqlite"
    report_path = folder / ("resume-report.json" if resuming else "report.json")
    if report_path.exists():
        raise RuntimeError(f"Đã có bằng chứng cho lượt này tại {report_path}")
    previous = resume_rows(folder, expected_ledger) if resuming else []
    cases = CASES[1:] if resuming else CASES
    live = mode == "live"
    command = ["node"]
    if live:
        command.append("--env-file-if-exists=.env.local")
    command += ["scripts/agent-pilot-27e-server.mjs", "--directory", str(folder)]
    if live:
        command.append("--live")
    print(f"Evidence: {folder}", flush=True)
    with (folder / ("resume-server.log" if resuming else "server.log")).open("w", encoding="utf-8") as log:
        server = subprocess.Popen(command, cwd=ROOT, stdout=subprocess.PIPE, stderr=log, text=True)
        try:
            startup = server.stdout.readline()
            if not startup:
                raise RuntimeError(f"Máy chủ pilot chưa sẵn sàng. Xem {folder / 'server.log'}")
            config = json.loads(startup)
            origin = config["origin"]
            ledger = Path(config["ledgerPath"]).resolve()
            status = get_json(origin, "/api/wander-ai/status")
            usage = get_json(origin, "/api/wander-ai/usage")
            if config["provider"] != ("openai" if live else "fixture") or status != {"mode": "openai"}:
                raise RuntimeError("Máy chủ chưa dùng đúng provider pilot")
            if usage.get("limit") != 3_640_000 or usage.get("maxAttempts") != 12 or config["maxCallCost"] != 606_075:
                raise RuntimeError("Chưa xác nhận được hai giới hạn và mức giữ chỗ của pilot")
            if ledger != expected_ledger or ledger_rows(ledger) != previous:
                raise RuntimeError("Sổ pilot không trỏ đúng tệp hoặc khác số liệu ban đầu")
            rows = usage["usage"]
            used = sum(row["attempts"] for row in rows)
            charged = sum(row["spent"] + row["reserved"] + row["unknown"] for row in rows)
            if used != len(previous) or charged != sum(row["amount"] for row in previous):
                raise RuntimeError("Số liệu máy chủ không khớp SQLite")
            report = {"preflight": {**config, "ledgerPath": str(ledger), **usage, "remainingAttempts": 12 - used},
                      "cases": [], "remainingCases": cases}
            with report_path.open("x", encoding="utf-8") as file:
                json.dump(report, file, indent=2)
            print("Preflight OK " + json.dumps(report["preflight"]), flush=True)
            run_cases(origin, "openai", report, report_path, ledger, cases)
        finally:
            if server.poll() is None:
                server.terminate()
            server.communicate(timeout=10)


def run_mock():
    with tempfile.TemporaryDirectory(prefix="nonla-pilot-27e-") as folder:
        server = subprocess.Popen(
            ["node", "--input-type=module", "-e", START_SERVER, str(Path(folder) / "library.sqlite")],
            cwd=ROOT, stdout=subprocess.PIPE, text=True,
        )
        try:
            origin = "http://127.0.0.1:" + str(int(server.stdout.readline()))
            count = run_cases(origin, "mock", {"cases": []})
            rows = get_json(origin, "/api/wander-ai/usage")["usage"]
            assert sum(row["attempts"] for row in rows) == count
            assert all(row["mode"] == "mock" and row["spent"] == row["reserved"] == row["unknown"] == 0 for row in rows)
            print(f"SQLite mock ledger: {count} attempts, 0 USD")
        finally:
            server.terminate()
            server.communicate(timeout=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true")
    mode.add_argument("--fixture", action="store_true")
    mode.add_argument("--resume", type=Path)
    args = parser.parse_args()
    if args.resume:
        run_guarded("live", args.resume)
    elif args.live or args.fixture:
        run_guarded("live" if args.live else "fixture")
    else:
        run_mock()
