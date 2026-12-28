"""Exercise the actual Web Audio output and fretboard with Python Playwright."""
import shutil
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from theory_atlas import Handler, MONITOR


def check(browser, base, width):
    page = browser.new_page(viewport=dict(width=width,height=844),has_touch=width < 600)
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) else r.fulfill(json=[]))
    page.add_init_script(MONITOR)
    act = page.tap if width < 600 else page.click
    wait = page.wait_for_function
    read = page.inner_text
    select = page.select_option
    neck = '#neckBoard button'
    f = neck+'[data-string="2"][data-fret="6"]'
    e = neck+'[data-string="2"][data-fret="5"]'
    page.goto(base+'theory.html?practice=improvise&root=A&scale=Natural%20Minor%20(Aeolian)&fret=5')
    assert page.is_visible('#chamber')
    assert not page.is_visible('#wheel') and not page.is_visible('#neckPath')
    assert page.evaluate('peak()') == 0
    assert page.locator('#jamLine strong').all_text_contents() == ['Am7','Fmaj7','Cmaj7','G7']
    assert page.get_attribute(f,'data-role') == 'tension'
    assert page.get_attribute(e,'data-role') == 'tone'
    assert page.locator(neck+'[data-role="root"]').all_text_contents() == ['A']*4
    assert read('#jamMove').startswith('F · fret 6')
    assert 'Hold E into Fmaj7' in read('#jamNote')
    assert page.evaluate('document.documentElement.scrollWidth') <= width
    assert page.evaluate('jamLine.scrollWidth <= jamLine.clientWidth')
    act('#jamPlay')
    wait('peak() > .015')
    wait("document.querySelector('#jamMeter .on')")
    assert page.is_enabled('#stop')
    act('#jamPulse')
    assert page.get_attribute('#jamPulse','aria-pressed') == 'false'
    select('#jamTempo','150')
    select('#jamBeats','2')
    wait("jamLive.textContent.includes('Fmaj7')")
    assert page.get_attribute(f,'data-role') == 'root'
    assert page.get_attribute('#jamLine button:nth-child(2)','aria-pressed') == 'true'
    wait("jamLive.textContent.startsWith('Cmaj7')")
    wait("jamLive.textContent.startsWith('G7')")
    wait("jamLive.textContent.startsWith('Am7')")
    assert page.evaluate('peak()') > .003
    page.locator('#jamVolume').fill('0')
    page.wait_for_timeout(380)
    assert page.evaluate('peak()') < .001
    page.locator('#jamVolume').fill('80')
    wait('peak() > .015')
    # Monitor the accompaniment separately when a tap opens the existing keys bus.
    page.evaluate('window.backing = meter')
    act(e)
    wait('peak() > .01 && meter !== backing')
    assert 'Stop loop' in read('#jamPlay')
    act('#neckDegrees')
    assert read(f) == '♭6'
    act('#fretNext')
    assert page.input_value('#fretRange') == '6'
    assert page.locator(neck+'[data-role="root"]').count() > 0
    assert page.is_enabled('#stop')
    act('#jamLine button:nth-child(3)')
    assert read('#jamLive').startswith('Cmaj7')
    select('#jamPattern','one')
    assert page.locator('#jamLine button').count() == 1
    wait('peak() > .01')
    page.keyboard.press('Escape')
    page.wait_for_timeout(200)
    assert page.evaluate('peak()') < .001
    assert page.is_disabled('#stop') and not page.locator('#jamMeter .on').count()
    select('#jamPattern','two')
    act('#jamEdit')
    assert page.locator('#line strong').all_text_contents() == ['Am7','Fmaj7']
    act('#chordGrid button:nth-child(4)')
    act('#jamFromLine')
    assert page.locator('#jamLine strong').all_text_contents() == ['Am7','Fmaj7','Dm7']
    assert page.input_value('#jamTempo') == '150' and page.input_value('#jamBeats') == '2'
    href = page.get_attribute('#jamLink','href')
    page.goto(base+href)
    assert page.locator('#jamLine strong').all_text_contents() == ['Am7','Fmaj7','Dm7']
    assert page.input_value('#fretRange') == '6'
    assert page.get_attribute('#jamPulse','aria-pressed') == 'false'
    act('#jamPlay')
    wait('peak() > .015')
    act('#chooseGuitar')
    page.wait_for_timeout(180)
    assert page.is_visible('#neckPath') and not page.is_visible('#chamber')
    assert page.evaluate('peak()') < .001
    assert not page.locator(neck+'[data-role]').count()
    act('#choosePiano')
    assert page.is_visible('#wheel')
    # The scale is too small to supply a full four-chord palette.
    page.goto(base+'theory.html?practice=improvise&scale=Pentatonic%20Minor&pattern=four')
    assert page.input_value('#jamPattern') == 'two'
    act('#jamPlay')
    wait('peak() > .015')
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    page.wait_for_timeout(180)
    assert page.evaluate('peak()') < .001 and page.is_disabled('#stop')
    act('[data-view=progressions]')
    act('#clearLine')
    assert page.is_disabled('#jamFromLine')
    act('[data-view=scales]')
    assert page.is_disabled('#jamPattern option[value=draft]')
    assert not errors,errors
    page.close()
    print('Passed Improvisation Chamber at',width,flush=True)


if __name__ == '__main__':
    handler = partial(Handler,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for size in (1440,390,320):
            check(browser,f'http://127.0.0.1:{server.server_port}/',size)
        browser.close()
        server.shutdown()
