"""End-to-end checks for the pentatonic explorer. Run with Python Playwright and Chromium."""
import shutil
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from theory_atlas import Handler, MONITOR


def check(browser, base, width):
    page = browser.new_page(viewport=dict(width=width,height=844),has_touch=width < 600)
    page.set_default_timeout(8500)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) else r.fulfill(json=[]))
    page.add_init_script(MONITOR)
    act = page.tap if width < 600 else page.click
    wait = page.wait_for_function
    read = page.text_content
    select = page.select_option
    board = '#neckBoard button'
    tonic = board+'[data-string="1"][data-fret="5"]'
    second = board+'[data-string="1"][data-fret="7"]'
    sixth = board+'[data-string="2"][data-fret="7"]'
    fifth = board+'[data-string="2"][data-fret="5"]'
    lowered = board+'[data-string="3"][data-fret="8"]'

    def shape():
        return read('#pentNotes').replace(' ','').split('·')

    def fits():
        assert page.evaluate('document.documentElement.scrollWidth') <= width
        assert page.evaluate('pentModes.scrollWidth <= pentModes.clientWidth')
        assert page.locator(board+'[tabindex="0"]:visible').count() == 1

    url = base+'theory.html?practice=pentatonic&root=A&scale=Dorian&fret=5'
    page.goto(url)
    fits()
    assert read('#pentTitle') == 'A Dorian'
    assert 'Am7 changes to D7' in read('#pentLesson')
    assert page.evaluate('peak()') == 0
    assert shape() == ['A','B','C','D','E','F♯','G']
    assert page.locator('#pentModes strong').all_text_contents() == ['Aeolian','Dorian','Phrygian','Locrian']
    assert read(sixth) == 'F♯'
    act('#pentReset')
    assert shape() == ['A','C','D','E','G']
    assert not page.is_visible(sixth)
    page.focus(tonic)
    page.keyboard.press('ArrowRight')
    assert page.evaluate('document.activeElement.dataset.fret') == '8'
    act('#pentEdits button:first-child')
    assert page.is_visible(second) and not page.is_visible(sixth)
    assert shape() == ['A','B','C','D','E','G']
    href = page.get_attribute('#pentLink','href')
    assert 'notes=10' in href
    page.goto(base+href)
    assert page.input_value('#fretRange') == '5' and read('#pentTitle') == 'A Dorian'
    assert page.is_visible(second) and not page.is_visible(sixth)
    act('#neckDegrees')
    assert read(second) == '2'
    act('#neckNotes')
    act('#pentCompare')
    wait("pentReadout.textContent.startsWith('Pentatonic') && peak() > .01")
    assert read('#pentCompare') == '■ Stop' and len(shape()) == 5
    wait("pentReadout.textContent.startsWith('Dorian')")
    assert len(shape()) == 7 and page.is_visible(sixth)
    page.keyboard.press('Escape')
    assert len(shape()) == 6 and not page.is_visible(sixth)
    assert page.is_disabled('#stop')
    act('#pentMoves button:nth-child(2)')
    wait("pentReadout.textContent.includes('F♯') && peak() > .01")
    assert not page.is_visible(second) and page.is_visible(sixth)
    wait('document.querySelector("#stop").disabled')
    assert page.is_visible(second) and not page.is_visible(sixth)
    act('#pentPlay')
    wait('peak() > .01')
    assert read('#pentPlay') == '■ Stop'
    act('#pentPlay')
    assert page.is_disabled('#stop') and 'Play 6' in read('#pentPlay')

    act('#pentModes button:last-child')
    fits()
    assert read('#pentTitle') == 'A Locrian'
    assert page.is_visible(lowered) and not page.is_visible(fifth)
    act('#pentEdits button:nth-child(2)')
    assert not page.is_visible(lowered) and page.is_visible(fifth)
    assert shape() == ['A','B♭','C','D','E','F','G']
    act('#pentCompare')
    act('#pentModes button:nth-child(2)')
    assert page.is_disabled('#stop') and read('#pentTitle') == 'A Dorian'
    act('#pentJam')
    assert page.locator('#jamLine strong').all_text_contents() == ['Am7','D7']
    assert page.input_value('#fretRange') == '5'
    act('.jam-links .open-pent')
    assert read('#pentTitle') == 'A Dorian'
    act('#pentEar')
    assert page.is_visible('#earReplay') and page.input_value('#fretRange') == '5'
    act('[data-view=modes]')
    act('#relativeModes')
    assert page.is_visible('#keybed') and page.locator('#modeList button').count() == 14
    act('[data-view=scales]')
    act('.scale-links .open-pent')
    select('#pentFamily','Major')
    select('#rootSelect','0')
    act('#pentModes button:nth-child(2)')
    assert read('#pentTitle') == 'C Lydian'
    assert shape() == ['C','D','E','F♯','G','A','B']
    act('#fretNext')
    assert page.input_value('#fretRange') == '6'
    select('#fretRange','all')
    fits()
    assert page.is_visible(board+'[data-fret="22"]')
    assert not errors,errors
    page.close()
    print('Passed pentatonic explorer at',width,flush=True)


if __name__ == '__main__':
    handler = partial(Handler,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for size in (1440,390,320):
            check(browser,f'http://127.0.0.1:{server.server_port}/',size)
        browser.close()
        server.shutdown()
