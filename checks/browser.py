"""Optional Playwright smoke test for the actual, self-contained HTML."""
import json
import os
import re
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "https://fieldatlas.test/index.html"


def exercise(engine, name):
    errors = []
    html = (ROOT / "index.html").read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    browser = engine.launch(executable_path=os.getenv(name.upper() + "_PATH") or None)
    context = browser.new_context(locale="zh-CN", accept_downloads=True)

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
    page.goto(URL + "#route-zh")
    get = page.locator

    def download(selector):
        with page.expect_download() as event:
            get(selector).click()
        return event.value.path().read_text("utf-8")

    def file(name, text):
        return dict(name=name, mimeType="text/markdown",
                    buffer=text if isinstance(text, bytes) else text.encode("utf-8"))

    expect(get("#r-summary")).to_contain_text("38")
    expect(get("#r-why")).to_contain_text("简谐振动模型")
    expect(get("#r-steps li")).to_have_count(4)
    get("#r-steps .r-small").nth(1).click()
    expect(get(".r-impact").nth(1)).to_contain_text("48")
    assert "十个周期" not in download("#r-save")
    get("#r-calendar summary").click()
    get("#r-roster").click()
    expect(get("#r-marked")).to_contain_text("勾选")
    for box in get("#r-steps input").all():
        box.check()
    get("#r-roster").click()
    expect(get("#r-marked")).to_contain_text("日期")
    get("#r-date").fill("2028-02-27")
    roster = json.loads(download("#r-roster"))
    assert roster == {"format": "study-dates/1", "topics": [
        {"topic": f"Step {i:02}", "studied": "2028-02-27"} for i in range(1, 5)]}
    get("#r-lang").click()
    expect(get("#r-title")).to_contain_text("Two labs")
    expect(get("#r-steps input:checked")).to_have_count(4)
    expect(get("#r-why")).to_contain_text("Oscillator model")
    assert "Pendulum lab" in download("#r-save")
    get("#r-use-4").select_option("avoid")
    expect(get("#r-summary")).to_contain_text("Over by 8 min")
    expect(get("#r-steps input:checked")).to_have_count(0)
    expect(get("#r-date")).to_have_value("")
    get("#r-use-2").select_option("avoid")
    expect(get("#r-summary")).to_contain_text("No study order")
    expect(get("#r-walk")).to_be_hidden()
    get("#r-reset").click()
    get("#r-cost-5").fill("16")
    expect(get("#r-variant option")).to_have_count(2)
    choices = [download("#r-save")]
    get("#r-variant").select_option("1")
    choices.append(download("#r-save"))
    assert sum("Oscillator model" in text for text in choices) == 1
    get("#r-input summary").click()
    get("#r-source").fill("# Lab\n@oneof [[A]]")
    expect(get("#r-walk")).to_be_hidden()
    get("#r-apply").click()
    expect(get("#r-bars")).to_contain_text("line 2")
    with page.expect_file_chooser():
        get('label[for="r-files"]').click()
    get("#r-files").set_input_files([
        file("Workshop.md", "# Bench\n@oneof [[A]] [[B]]\n@needs Prep"),
        file("A.md", "---\nblock: hidden\n---\n# A tool\n@minutes 5"),
        file("B.md", "# B\n@needs Bench"), file("Prep.md", "Ready")])
    expect(get("#r-source")).to_have_value(re.compile(".*Ready", re.S))
    get("#r-apply").click()
    expect(get("#r-summary")).to_contain_text("25")
    expect(get("#r-steps li")).to_have_count(3)
    get("#r-input summary").click()
    previous = get("#r-source").input_value()
    get("#r-files").set_input_files(file("Broken.md", b"\xff\xff"))
    expect(get("#r-file-msg")).to_contain_text("UTF-8")
    assert get("#r-source").input_value() == previous
    get("#r-source").fill("# Check\n@needs <img src=x>\n# <img src=x>\nOnly prose")
    get("#r-apply").click()
    expect(get("#r-steps li")).to_have_count(2)
    expect(get("#r-steps img")).to_have_count(0)
    export = download("#r-save")
    assert "Only prose" not in export and "<img" not in export.replace(r"\<", "") and r"\<img" in export
    get("#r-map").click()
    with page.expect_file_chooser():
        get('label[for="files"]').click()
    get("#source").fill("# Study\n@needs Prior\n@minutes 2\n# Prior\n@minutes 10")
    get("#build").click()
    get("#source").fill("# Later\n@minutes 1")
    get("#plan-map").click()
    expect(get("#r-summary")).to_contain_text("12")
    expect(get("#r-steps")).to_contain_text("Prior")
    get("#r-map").click()
    expect(get("#source")).to_have_value("# Later\n@minutes 1")
    get(".planner-zh").click()
    expect(get("#r-steps")).to_contain_text("Prior")
    get("#r-demo").click()
    expect(get("#r-summary")).to_contain_text("38")
    get("#r-input summary").click()
    chain = "\n".join(f"# Unit {i}"+(f"\n@needs Unit {i+1}" if i<154 else "") for i in range(155))
    get("#r-source").fill(chain)
    get("#r-apply").click()
    expect(get("#r-steps li")).to_have_count(48)
    expect(get("#r-steps li").first).to_contain_text("Unit 154")
    get("#r-steps input").first.check()
    get("#r-later").click()
    get("#r-steps input").nth(1).check()
    expect(get("#r-current")).to_have_text("2 / 4")
    get("#r-calendar summary").click()
    get("#r-date").fill("2028-02-27")
    assert [t["topic"] for t in json.loads(download("#r-roster"))["topics"]] == ["Step 01", "Step 50"]
    assert download("#r-save").count("- [ ]") == 155
    get("#r-earlier").click()
    expect(get("#r-steps input:checked")).to_have_count(1)
    assert not errors, errors[:3]
    browser.close()
    print(name, "passed · map draft, ties, imports, blocked states, calendar, checklist and language")


with sync_playwright() as pw:
    for kind in sys.argv[1:] or ["chromium"]:
        exercise(getattr(pw, kind), kind)
