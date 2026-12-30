"""Browser test with the two Open-Meteo calls mocked. Run: python tests/browser_test.py

Name some checks to run only those, for example: python tests/browser_test.py touch narrow
"""
import calendar
import datetime as dt
import functools
import http.server
import json
import sys
import threading
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright

DOCS = Path(__file__).resolve().parent.parent / 'docs'
ZONE = ZoneInfo('America/Chicago')
NOW = dt.datetime(2026, 12, 22, 10, 15, tzinfo=ZONE)


def forecast():
    start = dt.datetime(2026, 12, 22, 0, tzinfo=ZONE)
    times = [calendar.timegm(start.utctimetuple()) + 3600 * i for i in range(192)]
    # Coldest at night. 2 PM on Dec 30 is outside the days shown; 1 PM on Dec 23 is the mildest shown.
    feels = []
    for i in range(192):
        day, hour = divmod(i, 24)
        value = -10 + (6 if 10 <= hour <= 16 else 0)
        if day == 1 and hour == 13:
            value = 4
        feels.append(value)
    return {'timezone': 'America/Chicago',
            'hourly': {'time': times, 'apparent_temperature': feels, 'temperature_2m': [v + 3 for v in feels]}}


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *args):
        pass


def launch(p):
    try:
        return p.chromium.launch()
    except Exception:
        return p.chromium.launch(channel='chrome')  # use installed Chrome if no bundled browser


def open_page(browser, url, *, online=True, width=1280, height=900, touch=False):
    context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch,
                                  timezone_id='America/Chicago', locale='en-US')
    page = context.new_page()
    page.clock.set_fixed_time(NOW)
    page.requests, page.errors = [], []
    page.on('pageerror', lambda e: page.errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and online and page.errors.append(m.text))

    def route(route_):
        request = route_.request.url
        if request.startswith(url):
            return route_.continue_()
        page.requests.append(request)
        if not online:
            return route_.abort()
        headers = {'Access-Control-Allow-Origin': '*'}
        if request.startswith('https://api.open-meteo.com/'):
            return route_.fulfill(json=forecast(), headers=headers)
        if request.startswith('https://geocoding-api.open-meteo.com/'):
            return route_.fulfill(json={'results': [{'name': 'Duluth', 'admin1': 'Minnesota', 'country': 'United States',
                                                    'latitude': 46.7833, 'longitude': -92.1066,
                                                    'timezone': 'America/Chicago'}]}, headers=headers)
        page.errors.append(f'unexpected request {request}')
        return route_.abort()

    page.route('**/*', route)
    page.goto(url)
    page.wait_for_selector('.status a, .status.sample')
    return page


def cell(page, date, hour):
    return page.locator(f'td[data-date="{date}"][data-hour="{hour}"]')


def click(locator):
    locator.scroll_into_view_if_needed()
    locator.click()


def centre(locator):
    box = locator.bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def main_path(browser, url):
    page = open_page(browser, url)
    expect(page.locator('.who')).to_contain_text('a made-up person')
    expect(page.locator('.errand')).to_have_count(5)

    # Keyboard: move the dog walk one hour earlier, then one day later.
    dog = page.get_by_role('button', name='Walk the dog, Tuesday')
    dog.scroll_into_view_if_needed()
    dog.focus()
    page.keyboard.press('ArrowUp')
    expect(cell(page, '2026-12-22', 17).locator('.errand')).to_contain_text('Dog walk')
    page.keyboard.press('ArrowRight')
    expect(cell(page, '2026-12-23', 17).locator('.errand', has_text='Dog walk')).to_be_focused()
    expect(page.locator('#live')).to_contain_text('moved to Wed 5 PM')

    # Cold day advice, then the helper.
    expect(page.locator('#panel .coldbox')).to_contain_text('Can it wait')
    click(page.get_by_role('button', name='Same day'))
    expect(page.locator('#panel .result')).to_contain_text('Wed, 1 PM')
    click(page.get_by_role('button', name='Move it there'))
    expect(cell(page, '2026-12-23', 13).locator('.errand')).to_contain_text('Dog walk')

    # "Any of 7 days" offers a day outside the cold days first.
    click(page.get_by_role('button', name='Any of 7 days'))
    expect(page.locator('#panel .result').first).to_contain_text('outside your cold days')

    # Mouse drag.
    click(page.get_by_role('button', name='All errands'))
    tag = cell(page, '2026-12-23', 13).locator('.errand')
    tag.scroll_into_view_if_needed()
    target = cell(page, '2026-12-24', 12)
    page.mouse.move(*centre(tag))
    page.mouse.down()
    page.mouse.move(*centre(target), steps=12)
    page.mouse.up()
    expect(target.locator('.errand')).to_contain_text('Dog walk')

    # Own dates and another city.
    click(page.get_by_role('button', name='Use my own dates'))
    page.get_by_label('Date of your most recent infusion').fill('2026-12-22')
    page.get_by_role('spinbutton', name='Cold days after each infusion').fill('3')
    page.get_by_label('Search for your city').fill('Duluth')
    click(page.get_by_role('button', name='Show my chart'))
    expect(page.locator('.setup .error')).to_contain_text('Search for your city')
    click(page.get_by_role('button', name='Search', exact=True))
    click(page.get_by_role('button', name='Duluth, Minnesota'))
    click(page.get_by_role('button', name='Show my chart'))
    expect(page.locator('.who')).to_contain_text('Duluth')
    expect(page.locator('thead th.cold')).to_have_count(4)
    click(page.get_by_role('button', name='Add to chart'))
    expect(page.locator('.errand')).to_have_count(1)
    page.reload()
    expect(page.locator('.errand')).to_have_count(1)

    # Looking at the example again does not cost the saved plan.
    click(page.get_by_role('button', name='See the example again'))
    expect(page.locator('.errand')).to_have_count(5)
    click(page.get_by_role('button', name='Back to my plan'))
    expect(page.locator('.errand')).to_have_count(1)
    expect(page.locator('.who')).to_contain_text('Duluth')

    # Only coordinates and the typed city leave the browser.
    forecasts = [r for r in page.requests if '/v1/forecast' in r]
    assert 'latitude=46.78&longitude=-92.11' in forecasts[-1], forecasts[-1]
    assert not any('2026-12' in r for r in page.requests), 'treatment dates were sent'

    # Diary: an emergency sign shows help at once, and the summary holds the entry.
    page.goto(url + '#diary')
    page.get_by_label('Trouble swallowing').check()
    expect(page.locator('.alert.call')).to_contain_text('care team right away')
    page.get_by_label('Trouble breathing').check()
    expect(page.locator('.alert.emergency')).to_contain_text('Call 911')
    click(page.get_by_role('button', name='Save to diary'))
    expect(page.locator('.entries li')).to_have_count(1)
    page.evaluate('window.print = () => {}')
    click(page.get_by_role('button', name='Print summary for care team'))
    page.emulate_media(media='print')
    expect(page.locator('#print-area')).to_be_visible()
    expect(page.locator('#print-area')).to_contain_text('Trouble swallowing, Trouble breathing')
    expect(page.locator('.top')).to_be_hidden()
    page.emulate_media(media='screen')

    assert not page.errors, page.errors
    page.context.close()


def touch(browser, url):
    page = open_page(browser, url, width=390, height=844, touch=True)
    tag = page.locator('.errand', has_text='Bins')
    tag.scroll_into_view_if_needed()
    tag.tap()
    expect(page.locator('.dock')).to_contain_text('Bins')
    cell(page, '2026-12-24', 11).tap()
    expect(cell(page, '2026-12-24', 11).locator('.errand')).to_contain_text('Bins')

    # A real finger drag, sent as touch events.
    tag = cell(page, '2026-12-24', 11).locator('.errand')
    tag.evaluate("e => e.scrollIntoView({block: 'center'})")
    (x0, y0), (x1, y1) = centre(tag), centre(cell(page, '2026-12-23', 10))
    cdp = page.context.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for i in range(1, 11):
        point = {'x': x0 + (x1 - x0) * i / 10, 'y': y0 + (y1 - y0) * i / 10}
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [point]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    expect(page.locator('#live')).to_contain_text('moved to Wed')
    assert not page.errors, page.errors
    page.context.close()


def offline(browser, url):
    page = open_page(browser, url, online=False)
    expect(page.locator('.status.sample')).to_contain_text('Sample forecast, not real weather')
    expect(page.locator('.errand')).to_have_count(5)
    page.goto(url + '#print')
    page.evaluate('window.print = () => {}')
    click(page.get_by_role('button', name='Print 7-day plan'))
    expect(page.locator('#print-area')).to_contain_text('Sample forecast, not real weather')
    assert not page.errors, page.errors
    page.context.close()


def narrow(browser, url):
    page = open_page(browser, url, width=320, height=640, touch=True)
    for view in ('plan', 'house', 'diary', 'print'):
        page.goto(f'{url}#{view}')
        expect(page.locator(f'#view-{view}')).to_be_visible()
        over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
        assert over <= 0, f'{view} overflows by {over}px at 320'
        small = page.evaluate("""() => [...document.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]), summary, nav a, label.check')]
            .filter(e => e.offsetParent && e.getBoundingClientRect().height < 47.5).map(e => e.outerHTML.slice(0, 80))""")
        assert not small, f'{view} has targets under 48px: {small}'
    assert not page.errors, page.errors
    page.context.close()


def print_sheet(page, button):
    page.evaluate('window.print = () => {}')
    click(page.get_by_role('button', name=button))


def pages_in_pdf(page):
    return page.pdf(prefer_css_page_size=True).count(b'/Type /Page\n')


def assert_one_answer_per_sign(page, scope):
    """Read the text as shown: no sign may be listed twice, in one group or across both."""
    lists = [page.locator(f'{scope} .signgroup.{g} .signs li').all_text_contents() for g in ('emergency', 'call')]
    assert lists[0] and lists[1], f'{scope}: a group is missing'
    every = [t.strip().lower() for t in lists[0] + lists[1]]
    assert len(every) == len(set(every)), f'{scope}: repeated sign in {every}'
    for word in ('breathing', 'swallowing', 'swelling'):
        assert sum(word in t for t in every) == 1, f'{scope}: "{word}" has more than one answer'


def first_screen(browser, url):
    page = open_page(browser, url, width=1440, height=900)
    expect(page.locator('.for')).to_contain_text('oxaliplatin')
    bottom = page.locator('tbody tr').last.bounding_box()
    assert bottom['y'] + bottom['height'] <= 900, f'9 PM ends at {bottom["y"] + bottom["height"]}px'
    for chip in page.locator('.errand').all():
        box = chip.bounding_box()
        assert box['height'] >= 47.5 and box['width'] >= 47.5 and box['y'] + box['height'] <= 900, box
    assert page.locator('canvas.field').bounding_box()['width'] > 600

    # The number of cold days is changed on the plan screen, next to the note about its source.
    expect(page.locator('.window')).to_contain_text('2010')
    expect(page.locator('thead th.cold')).to_have_count(5)
    click(page.get_by_role('button', name='One cold day fewer'))
    expect(page.locator('thead th.cold')).to_have_count(4)

    # Picking an errand rings the mildest hours in the chart; the best ring avoids cold days.
    click(page.locator('.errand', has_text='Bins'))
    expect(page.locator('td.mildest')).to_have_count(1)
    assert page.locator('td.mildest').get_attribute('data-date') >= '2026-12-26'
    assert page.locator('td.mild').count() >= 4

    # The helper's answer is on screen: redrawing must not send the side panel back to the top.
    click(page.get_by_role('button', name='Any of 7 days'))
    expect(page.locator('#panel .result').first).to_be_in_viewport(ratio=1)

    page.locator('.gethelp summary').click()
    assert_one_answer_per_sign(page, '.gethelp')
    assert not page.errors, page.errors
    page.context.close()


def week(browser, url):
    page = open_page(browser, url)
    before = page.locator('.errands .row').all_text_contents()
    click(page.get_by_role('button', name='Find milder hours for all'))
    expect(page.locator('.week .shifts li').first).to_contain_text('moves to')
    assert page.locator('.errands .row').all_text_contents() == before, 'errands moved before they were accepted'
    click(page.get_by_role('button', name='If I can move only one'))
    expect(page.locator('.week .shifts li')).to_have_count(1)
    expect(page.locator('.week')).to_contain_text('All other times stay fixed')
    assert page.locator('.errands .row').all_text_contents() == before
    click(page.get_by_role('button', name='Compare all changes'))
    assert page.locator('.week .shifts li').count() >= 3
    click(page.get_by_role('button', name='If I can move only one'))
    click(page.get_by_role('button', name='Move it', exact=True))
    after_one = page.locator('.errands .row').all_text_contents()
    assert len(set(before) - set(after_one)) == 1, (before, after_one)
    click(page.get_by_role('button', name='Undo'))
    assert page.locator('.errands .row').all_text_contents() == before
    click(page.get_by_role('button', name='Find milder hours for all'))
    click(page.get_by_role('button', name='Keep my times'))
    expect(page.get_by_role('button', name='Find milder hours for all')).to_be_focused()

    click(page.get_by_role('button', name='Find milder hours for all'))
    expect(page.locator('.week')).to_contain_text('still on a cold day')
    moved = page.locator('.week .shifts li').count()
    assert moved >= 3, moved
    click(page.get_by_role('button', name=f'Move all {moved}'))
    expect(page.locator('#live')).to_contain_text(f'{moved} errands moved')
    after = page.locator('.errands .row').all_text_contents()
    assert after != before
    click(page.get_by_role('button', name='Undo'))
    assert page.locator('.errands .row').all_text_contents() == before, 'undo did not restore the week'

    # Editing an errand ends the undo, so it can never overwrite newer changes.
    click(page.get_by_role('button', name='Find milder hours for all'))
    click(page.get_by_role('button', name=f'Move all {moved}'))
    click(page.locator('.errands .row').first)
    click(page.get_by_role('button', name='Remove this errand'))
    expect(page.get_by_role('button', name='Undo')).to_have_count(0)
    expect(page.get_by_role('button', name='Find milder hours for all')).to_be_visible()
    assert not page.errors, page.errors
    page.context.close()


def printing(browser, url):
    page = open_page(browser, url)
    page.goto(url + '#diary')
    expect(page.locator('.entries li')).to_have_count(4)
    expect(page.locator('.madeup')).to_have_count(4)
    assert page.evaluate("localStorage.getItem('colddays.diary')") is None, 'example entries were stored'
    print_sheet(page, 'Print the example summary')
    expect(page.locator('#print-area')).to_contain_text('Example only')
    assert_one_answer_per_sign(page, '#print-area')
    assert pages_in_pdf(page) == 1

    # A real entry while the example plan is showing must not borrow Rosa's dates.
    page.get_by_label('Numbness').check()
    click(page.get_by_role('button', name='Save to diary'))
    expect(page.locator('.entries li')).to_have_count(1)
    print_sheet(page, 'Print summary for care team')
    text = page.locator('#print-area').text_content()
    assert 'Numbness' in text and 'Made' not in text and 'made-up' not in text
    assert 'infusion entered' not in text and 'Day 1' not in text, text

    page.evaluate("""() => localStorage.setItem('colddays.diary', JSON.stringify(Array.from({length: 10}, (_, i) => ({
        id: 'x' + i, when: `2026-12-${10 + i}T08:30`, symptoms: ['tingleHands', 'tingleMouth', 'coldPain'],
        strength: 'Medium', duration: 'A few minutes', trigger: 'Metal (car, keys, handle)',
        note: 'A long note that goes on about the fridge and the car door. '.repeat(2).slice(0, 120)}))))""")
    page.reload()
    expect(page.locator('.entries li')).to_have_count(10)
    print_sheet(page, 'Print summary for care team')
    expect(page.locator('#print-area .questions div')).to_have_count(3)
    assert pages_in_pdf(page) == 1, 'summary spills onto a second page'

    for button, view in (('Print fridge card', 'print'), ('Print 7-day plan', 'print')):
        page.goto(f'{url}#{view}')
        print_sheet(page, button)
        assert_one_answer_per_sign(page, '#print-area')
        assert pages_in_pdf(page) == 1, button
        page.evaluate("document.querySelector('#print-area').replaceChildren()")
    assert not page.errors, page.errors
    page.context.close()


CHECKS = (first_screen, main_path, week, touch, printing, offline, narrow)


def run(names):
    known = [check.__name__ for check in CHECKS]
    assert set(names) <= set(known), f'choose from {known}'
    handler = functools.partial(Quiet, directory=str(DOCS))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_address[1]}/'
    try:
        with sync_playwright() as p:
            browser = launch(p)
            try:
                for check in [c for c in CHECKS if not names or c.__name__ in names]:
                    check(browser, url)
                    print('ok', check.__name__, flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    run(sys.argv[1:])
