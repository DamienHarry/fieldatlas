"""Optional Playwright smoke test for the actual, self-contained HTML."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "https://fieldatlas.test/index.html"


def exercise(engine, name):
    errors = []
    html = (ROOT / "index.html").read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    browser = engine.launch(executable_path=os.getenv(name.upper() + "_PATH") or None)
    context = browser.new_context(locale="en-US", accept_downloads=True,
                                  viewport={"width": 1280, "height": 865})

    def fixture(route):
        if route.request.url.split("#", 1)[0] == URL:
            route.fulfill(body=html, content_type="text/html;charset=utf-8")
        else:
            errors.append(route.request.url[:80])
            route.abort()

    context.route("**/*", fixture)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.goto(URL + "#windows-zh")
    get = page.locator

    def download(selector):
        with page.expect_download() as event:
            get(selector).click()
        return event.value.path().read_text("utf-8")

    def file(name, text):
        return dict(name=name, mimeType="text/markdown",
                    buffer=text if isinstance(text, bytes) else text.encode("utf-8"))

    def view():
        payload = download("#w-json")
        assert "Pendulum" not in payload and "实验" not in payload and "PRIVATE" not in payload
        report = json.loads(payload)
        assert report["format"] == "fieldatlas-windows/1"
        return report

    def all_marked():
        for box in get("#r-steps input").all():
            box.check()

    expect(get("#r-summary")).to_contain_text("48")
    expect(get(".w-plan li")).to_have_count(4)
    get("#w-details summary").click()
    expect(get(".w-bound")).to_contain_text("12 分钟")
    first = view()
    assert first["pressure"]["kind"] == "crowded"
    assert first["total"] == 48 and first["fits"] and first["moved"] == 0
    get("#w-adjust").click()
    shifted = view()
    assert shifted["total"] == 38 and shifted["moved"] == 1
    assert shifted["adjusted"] == [13, 14, 16, 10]
    assert shifted["transfer"] == [{"from": 1, "to": 2, "minutes": 1}]
    get("#w-lock-2").click()
    assert view()["total"] == 48
    expect(get("#w-lock-2")).to_have_attribute("aria-pressed", "true")
    assert get("#w-lock-2").evaluate("e => getComputedStyle(e).transitionDuration") == "0s"
    get("#w-adjust").click()
    assert view()["moved"] == 6
    assert "已锁定" in download("#r-save")
    get("#w-lock-2").click()
    get("#w-move").fill("1")
    assert view() == shifted
    saved = download("#r-save")
    assert "简谐振动模型" in saved and "十个周期" not in saved
    get("#r-calendar summary").click()
    get("#r-roster").click()
    expect(get("#r-marked")).to_contain_text("勾选")
    all_marked()
    expect(get(".w-day")).to_have_count(4)
    get("#w-day-2").fill("2028-02-28")
    get("#w-day-3").fill("2028-03-02")
    get("#w-day-4").fill("2028-02-29")
    get("#r-roster").click()
    expect(get("#r-marked")).to_contain_text("日期")
    get("#r-steps input").nth(2).uncheck()
    expect(get("#w-day-3")).to_have_count(0)
    get("#r-date").fill("2028-02-27")
    roster = json.loads(download("#r-roster"))
    assert roster == {"format": "study-dates/1", "topics": [
        {"topic": "Step 01", "studied": "2028-02-27"},
        {"topic": "Step 02", "studied": "2028-02-28"},
        {"topic": "Step 04", "studied": "2028-02-29"}]}
    assert shifted == view()
    get("#r-lang").click()
    expect(get("#r-steps input:checked")).to_have_count(3)
    expect(get("#r-date-label")).to_contain_text("Shared date")
    assert "Oscillator model" in download("#r-save")
    assert roster == json.loads(download("#r-roster"))
    all_marked()
    expect(get("#w-day-3")).to_have_value("")
    get("#w-day-3").fill("2024-02-29")
    get("#r-roster").click()
    expect(get("#r-marked")).to_contain_text("358")
    get("#w-early").click()
    expect(get("#r-steps input:checked")).to_have_count(0)
    expect(get("#r-date")).to_have_value("")
    expect(get(".w-day")).to_have_count(0)
    expect(get("#w-by-0")).to_have_value("2")
    assert view()["total"] == 48
    get("#w-adjust").click()
    early = view()
    assert early["due"] == [[0, 2]] and early["moved"] == 6 and early["total"] == 38
    get("#w-by-1").select_option("4")
    assert get("#w-less").is_disabled()
    get("#w-more").click()
    assert get("#w-less").is_enabled()
    get("#w-less").click()
    assert get("#w-less").is_disabled()
    get("#r-use-1").select_option("known")
    assert get("#w-less").is_enabled()
    expect(get("#w-by-1")).to_have_count(0)
    assert view()["known"] == [1]
    get("#w-time-1").fill("1441")
    expect(get("#r-walk")).to_be_hidden()
    expect(get("#w-tools")).to_be_hidden()
    get("#w-time-1").fill("14")
    expect(get("#r-walk")).to_be_visible()
    get("#w-move").fill("-1")
    expect(get("#r-walk")).to_be_hidden()
    get("#r-reset").click()
    get("#r-budget").fill("40")
    fixed_cap = view()
    assert fixed_cap["total"] == 38 and fixed_cap["added"] == 1 and not fixed_cap["fits"]
    get("#w-switch").click()
    expect(get("#w-settings")).to_be_hidden()
    expect(get("#w-json")).to_be_hidden()
    expect(get("#r-summary")).to_contain_text("38")
    get("#r-budget").fill("100")
    get("#w-switch").click()
    expect(get("#r-budget")).to_have_value("40")
    get("#w-lock-4").click()
    assert get("#w-less").is_disabled()
    get("#w-lock-4").click()
    assert get("#w-less").is_enabled()
    get("#r-input summary").click()
    get("#r-files").set_input_files(file("PRIVATE.md", "# PRIVATE <svg>\n@minutes 29\nPRIVATE_BODY"))
    expect(get("#r-source")).to_have_value(
        '<!-- fieldatlas:file "PRIVATE.md" -->\n# PRIVATE <svg>\n@minutes 29\nPRIVATE_BODY')
    expect(get("#w-tools")).to_be_hidden()
    get("#r-apply").click()
    expect(get("#r-steps li")).to_have_count(1)
    expect(get("#r-steps svg")).to_have_count(0)
    assert view()["added"] == 4
    for i in range(1, 4):
        get("#w-lock-" + str(i)).click()
    expect(get("#w-tools")).to_be_hidden()
    expect(get("#r-summary")).to_contain_text("Unlock a window")
    get("#w-lock-2").click()
    assert view()["added"] == 4
    get("#w-lock-1").click()
    get("#w-lock-3").click()
    get("#w-adjust").click()
    assert view()["fits"]
    saved = download("#r-save")
    assert "PRIVATE" in saved and "PRIVATE_BODY" not in saved
    get("#r-input summary").click()
    get("#r-source").fill("# new\n@minutes bogus\n")
    expect(get("#r-walk")).to_be_hidden()
    get("#r-apply").click()
    expect(get("#w-tools")).to_be_hidden()
    expect(get("#r-walk")).to_be_hidden()

    page.set_viewport_size({"width": 360, "height": 800})
    for fragment, move, due in [("#early-zh", 0, [[0, 2]]), ("#minute", 1, []), ("#locked-zh", 1, [])]:
        page.goto(URL + fragment)
        page.reload()
        report = view()
        assert report["move"] == move and report["due"] == due
        assert report["locked"] == ([2] if fragment == "#locked-zh" else [])
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        get("#w-adjust").click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors[:3]
    browser.close()
    print(name, "passed · deadlines, transfers, invalid inputs, privacy, dates, edits and mobile")


with sync_playwright() as pw:
    for kind in sys.argv[1:] or [os.getenv("TEST_ENGINE", "chromium")]:
        exercise(getattr(pw, kind), kind)
