"""Run with python check_site.py [URL] after installing Playwright and Edge."""
import csv
import statistics
import sys
from collections import Counter

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://ngdvan.github.io/helicopter3D/"


def check(browser, mobile):
    page = browser.new_page(viewport={"width": 390 if mobile else 1366, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    assert page.goto(URL).ok
    page.wait_for_selector("canvas")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#help")
    page.click("#close")
    for button in ["plus", "minus", "home", "reset"]:
        page.click("#" + button)
    page.select_option("#size", "2" if mobile else "8")
    for key in ["height", "paper", "wing", "clips"]:
        page.locator("#" + key).press("Home" if mobile else "End")
    page.click("#batch" if mobile else "#drop")
    page.wait_for_selector('#status:text("Landed")')
    n = 3 if mobile else 1
    assert page.inner_text("#count") == str(n)
    page.click("text=Analysis")
    page.click("#plan")
    assert page.locator("#effects tr").count() == 3
    page.click("text=Experiment")
    with page.expect_download() as dl:
        page.click("#csv")
    with dl.value.path().open() as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == n + 15
    expected = Counter({("2","3"):3, ("2","5"):3, ("8","3"):3, ("8","5"):3, ("4","4"):3})
    assert Counter((r["width_in"], r["wing_eighths"]) for r in rows[n:]) == expected
    for r in rows:
        assert (r["height_m"], r["paper_gsm"], r["clips"]) == (
            ("1", "60", "0") if mobile else ("6", "140", "3"))
        assert 0 < float(r["time_s"]) < 30
    page.click("text=Analysis")
    center = [float(r["time_s"]) for r in rows if r["width_in"] == "4"]
    assert f"Center mean {statistics.mean(center):.3f}" in page.inner_text("#effects")
    page.click("text=Notebook")
    page.fill("#note0", "My prediction 123")
    with page.expect_download() as notes:
        page.click("#save")
    assert "My prediction 123" in notes.value.path().read_text(encoding="utf8")
    page.reload()
    assert page.inner_text("#count") == str(n + 15)
    page.on("dialog", lambda dialog: dialog.accept())
    page.click("#clear")
    assert page.inner_text("#count") == "0"
    page.click("text=Notebook")
    assert page.input_value("#note0") == "My prediction 123"
    assert not errors, errors
    page.close()
    print("Passed", "mobile" if mobile else "desktop", URL)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
        for mobile in [False, True]:
            check(browser, mobile)
        browser.close()

