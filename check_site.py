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
    assert page.locator("html").get_attribute("lang") == "vi"
    assert "10,16 × 20,32 cm" in page.inner_text("#size")
    page.click("#help")
    page.click("#close")
    for button in ["plus", "minus", "home", "reset"]:
        page.click("#" + button)
    page.select_option("#size", "2" if mobile else "8")
    for key in ["height", "paper", "wing", "clips"]:
        page.locator("#" + key).press("Home" if mobile else "End")
    page.click("#batch" if mobile else "#drop")
    page.wait_for_selector('#status:text("Đã chạm đất")')
    path = page.locator("#trail").get_attribute("points").split()
    assert len(path) > 2 and path[0] == "50,20" and path[-1].endswith(",83")
    assert page.locator("tbody tr").count() > 1
    n = 3 if mobile else 1
    assert page.inner_text("#count") == str(n)
    page.click("nav >> text=Phân tích")
    page.click("#plan")
    assert page.locator("#effects tr").count() == 3
    page.click("nav >> text=Thí nghiệm")
    with page.expect_download() as dl:
        page.click("#csv")
    with dl.value.path().open(encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == n + 15
    expected = Counter({("5.08","3"):3, ("5.08","5"):3, ("20.32","3"):3, ("20.32","5"):3, ("10.16","4"):3})
    assert Counter((r["Rộng (cm)"], r["Tỉ lệ cánh (phần tám)"]) for r in rows[n:]) == expected
    for r in rows:
        assert (r["Độ cao (m)"], r["Định lượng (g/m²)"], r["Số kẹp"]) == (
            ("1", "60", "0") if mobile else ("6", "140", "3"))
        assert 0 < float(r["Thời gian (s)"]) < 30
    page.click("nav >> text=Phân tích")
    center = [float(r["Thời gian (s)"]) for r in rows if r["Rộng (cm)"] == "10.16"]
    assert f"Trung bình tại tâm {statistics.mean(center):.3f}".replace(".", ",") in page.inner_text("#effects")
    page.click("nav >> text=Sổ tay")
    page.fill("#note0", "Dự đoán độ rơi ễ ự")
    with page.expect_download() as notes:
        page.click("#save")
    assert "Dự đoán độ rơi ễ ự" in notes.value.path().read_text(encoding="utf8")
    page.reload()
    assert page.inner_text("#count") == str(n + 15)
    page.on("dialog", lambda dialog: dialog.accept())
    page.click("#clear")
    assert page.inner_text("#count") == "0"
    page.click("nav >> text=Sổ tay")
    assert page.input_value("#note0") == "Dự đoán độ rơi ễ ự"
    assert not errors, errors
    page.close()
    print("Passed", "mobile" if mobile else "desktop", URL)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
        for mobile in [False, True]:
            check(browser, mobile)
        browser.close()

