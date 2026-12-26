"""End-to-end checks for the Theory instrument. Run with Python Playwright and Chromium."""
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Tap the real Web Audio output, without replacing the synth or audio clock.
MONITOR = """
const connect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function(dest,...args) {
  if (dest === this.context.destination) {
    window.meter = this.context.createAnalyser();
    connect.call(this,window.meter);
  }
  return connect.call(this,dest,...args);
};
window.peak = () => {
  if (!window.meter) return 0;
  const data = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(data);
  return Math.max(...data);
};
"""


def check(browser, base, width):
    page = browser.new_page(viewport=dict(width=width, height=860), has_touch=width < 600)
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.fulfill(json=[]))
    page.add_init_script(MONITOR)
    act = page.tap if width < 600 else page.click
    select = page.select_option
    read = page.inner_text

    def tab(view):
        act(f'button[data-view="{view}"]')
        assert page.is_visible('#' + view)
        assert page.evaluate('document.documentElement.scrollWidth') <= width

    if width > 600:
        page.goto(base + 'index.html')
        act('a.explore-card[href="theory.html"]')
    else:
        page.goto(base + 'theory.html')
    page.wait_for_selector('#wheel button')
    assert page.locator('#wheel button').count() == 12
    assert page.locator('#theoryPiano button').count() == (13 if width < 600 else 25)
    act('#playScale')
    page.wait_for_function('peak() > 0.005')
    page.wait_for_selector('#scaleNotes .sounding')
    act('#stop')
    page.wait_for_timeout(200)
    assert page.evaluate('peak()') < 0.001
    assert not page.locator('.sounding').count()
    act('#wheel [data-pitch="2"]')
    page.wait_for_selector('#theoryPiano [data-pitch="2"].sounding')
    act('#theoryPiano [data-midi="64"]')
    page.wait_for_selector('#wheel [data-pitch="4"].sounding')
    page.keyboard.press('a')
    page.wait_for_selector('[data-midi="60"].sounding')
    select('#rootSelect', '2')
    select('#scaleSelect', 'Dorian')
    assert read('#scaleTitle') == 'D Dorian'
    assert 'B♭' in read('#lesson')
    act('#chooseGuitar')
    assert not page.is_visible('#wheel') and not page.is_visible('#theoryPiano')
    assert read('#scaleTitle') == 'D Dorian'
    assert page.input_value('#fretRange') == ('all' if width > 1160 else '0')
    assert page.evaluate('neckScroll.clientWidth >= neckScroll.scrollWidth')
    select('#fretRange', 'all')
    assert page.locator('#neckBoard .neck-col i').count() == 10
    assert page.locator('#neckBoard [data-fret="12"] i').count() == 2
    assert page.locator('#neckBoard .fret-number').count() == 23
    assert page.evaluate('document.documentElement.scrollWidth') <= width
    select('#rootSelect', '9')
    select('#scaleSelect', 'Pentatonic Minor')
    select('#fretRange', '4')
    act('#fretNext')
    assert page.input_value('#fretRange') == '5'
    assert page.evaluate('neckScroll.clientWidth >= neckScroll.scrollWidth')
    low_a = '#neckBoard [data-string="6"][data-fret="5"]'
    assert read(low_a) == 'A'
    assert not page.locator('#neckBoard [data-string="6"][data-fret="6"]').count()
    assert page.locator('#neckPath button').all_text_contents() == ['5','8','5','7','5','7']
    act(low_a)
    page.wait_for_function('peak() > 0.005')
    assert read('#fretReadout') == 'A · Low E · fret 5'
    act('#neckDegrees')
    assert read(low_a) == '1'
    page.focus(low_a)
    page.keyboard.press('ArrowRight')
    assert page.evaluate('document.activeElement.textContent') == '♭3'
    page.keyboard.press('ArrowUp')
    assert page.evaluate('document.activeElement.dataset.string') == '5'
    act('#playScale')
    page.wait_for_selector(low_a+'.current')
    assert page.is_visible('#neckPath button.current')
    page.wait_for_selector('#neckBoard [data-string="6"][data-fret="8"].current')
    assert read('#fretReadout') == 'C · Low E · fret 8'
    act('#playScale')
    assert page.is_disabled('#stop') and not page.locator('.current').count()
    act('#fretBack')
    assert page.input_value('#fretRange') == '4'
    tab('chords')
    assert page.is_visible('#theoryPiano') and not page.is_visible('#instrument')
    tab('scales')
    assert page.is_visible('#neckBoard')
    act('#choosePiano')
    assert page.is_visible('#theoryPiano') and page.is_visible('#wheel')
    select('#rootSelect', '2')
    select('#scaleSelect', 'Dorian')
    act('#compare')
    page.wait_for_function("document.getElementById('playing').textContent==='Minor'")
    page.wait_for_function("document.getElementById('playing').textContent==='Dorian'")
    act('#quiz')
    assert 'B in place of B♭' in read('#question')
    page.wait_for_function("document.getElementById('playing').textContent==='Phrase 1'")
    assert not page.locator('.sounding').count()
    act('#choiceA')
    assert 'matches' in read('#question')
    act('#repeat')
    assert page.is_enabled('#choiceB')
    act('#vamp')
    page.wait_for_selector('#line .current')
    assert page.locator('#line strong').all_text_contents() == ['Dm','G']
    assert 'raised sixth' in read('#vampHint')
    assert page.get_attribute('#loop','aria-pressed') == 'true'
    act('#playLine')
    act('#loop')
    tab('modes')
    assert page.locator('#modeList button').count() == 14
    act('#modeList div:nth-child(2) button:first-child')
    page.wait_for_function('peak() > 0.005')
    act('#modeList div:nth-child(2) button:last-child')
    assert read('#scaleTitle') == 'E Dorian'
    select('#rootSelect', '0')
    select('#scaleSelect', 'Major (Ionian)')
    tab('chords')
    act('#sevenths')
    act('#chordGrid button:nth-child(5)')
    assert read('#voicingName').startswith('G7')
    assert page.locator('#guitarDiagram svg').count() == 1
    select('#inversion', '1')
    assert read('#voicingName').startswith('G7/B')
    act('#playGuitar')
    page.wait_for_function('peak() > 0.005')
    tab('builder')
    act('#recipes button:text("Min7")')
    assert read('#chordBuilderName') == 'Cm7 · Minor 7'
    act('[data-semitone="10"]')
    assert read('#chordBuilderName') == 'Cm · Minor'
    act('#clearBuiltChord')
    assert 'Single Note' in read('#chordBuilderName')
    tab('progressions')
    line = page.locator('#line strong')
    assert line.all_text_contents() == ['Dm7','G7','Cmaj7']
    act('#triads')
    act('#chordGrid button:nth-child(6)')
    select('#rootSelect', '2')
    assert line.all_text_contents() == ['Em','A','D','Bm']
    act('#line > div:nth-child(2) button:last-child')
    assert line.all_text_contents() == ['Em','D','Bm']
    act('#undo')
    act('#clearLine')
    assert page.is_disabled('#playLine')
    act('#undo')
    select('#scaleSelect', 'Harmonic Minor')
    act('#sevenths')
    assert page.is_disabled('[data-target="harmony"]')
    select('#scaleSelect', 'Major (Ionian)')
    act('#triads')
    assert line.all_text_contents() == ['Em','A','D','Bm']
    select('#tempo', '120')
    act('#loop')
    act('#playLine')
    page.wait_for_selector('#line .current')
    page.wait_for_function('peak() > 0.005')
    page.wait_for_selector('#line > div:nth-child(2).current')
    page.keyboard.press('Escape')
    assert not page.locator('#line .current').count()
    act('[data-target="harmony"]')
    page.wait_for_selector('.hm-slot span')
    assert page.locator('.hm-slot span').all_text_contents() == ['Em','A','D','Bm']
    assert read('#hmTempo') == '120 BPM'
    page.go_back()
    page.wait_for_selector('#line strong')
    assert line.all_text_contents() == ['Em','A','D','Bm']
    assert page.input_value('#tempo') == '120'
    page.goto(base + 'theory.html?root=D&situation=two-notes')
    assert page.is_visible('#stuck')
    assert page.evaluate('document.documentElement.scrollWidth') <= width
    assert read('#stuckTitle') == 'D+A to C+G'
    assert page.locator('#moves article').count() == 7
    # A held bass is struck once and still lit when the chord above changes.
    # Two octaves show on wide screens, and lower notes fold into view.
    anchor = '#moves article:nth-child(2) button:last-child'
    act(anchor)
    page.wait_for_function('peak() > 0.005')
    assert read(anchor).startswith('■')
    page.wait_for_selector('#theoryPiano [data-pitch="0"].sounding')
    assert page.locator('#theoryPiano [data-pitch="2"].sounding').count()
    act(anchor)
    page.wait_for_timeout(200)
    assert page.evaluate('peak()') < 0.001
    assert read(anchor).startswith('▶') and not page.locator('.playing').count()
    # Starting one take ends the other, and Escape ends either.
    act('#moves article:nth-child(1) button:first-child')
    page.wait_for_selector('#moves article:nth-child(1) .playing')
    act('#moves article:nth-child(6) button:last-child')
    page.wait_for_selector('#moves article:nth-child(6) .playing')
    assert page.locator('.playing').count() == 1
    page.keyboard.press('Escape')
    assert not page.locator('.playing').count()
    act('[data-shape="fourths"]')
    assert read('#stuckTitle') == 'D+G to C+F'
    select('#rootSelect', '8')
    assert read('#stuckTitle') == 'G♯+C♯ to F♯+B'
    act('#stuckList button:nth-child(2)')
    assert page.locator('#moves article').count() == 4
    act('#stuckList button:nth-child(3)')
    assert 'bridge' in read('#stuckCaption')
    tab('scales')
    assert page.is_visible('#scalePicker')
    page.goto(base + 'theory.html?instrument=guitar&root=A&scale=Pentatonic%20Minor&fret=5')
    assert page.is_visible('#neckBoard') and read(low_a) == 'A'
    assert page.get_attribute('#chooseGuitar','aria-pressed') == 'true'
    assert page.input_value('#fretRange') == '5'
    assert 'fret=5' in page.get_attribute('#neckLink', 'href')
    if width > 1160:
        select('#practiceTempo', '160')
        act('#neckLoop')
        act('#playScale')
        # Sample on animation frames so a 375 ms note cannot fall between selector retries.
        for string, fret in [(4,7),(6,5),(6,8)]:
            page.wait_for_function("selector => !!document.querySelector(selector)",
                                   arg=f'#neckBoard [data-string="{string}"][data-fret="{fret}"].current')
        page.wait_for_function('peak() > 0.005')
        page.keyboard.press('Escape')
        assert page.is_disabled('#stop')
        tab('progressions')
        assert page.input_value('#tempo') == '90'
        assert page.get_attribute('#loop','aria-pressed') == 'false'
    page.goto(base + 'theory.html?root=Eb&scale=Natural%20Minor%20(Aeolian)')
    assert read('#scaleTitle') == 'E♭ Natural Minor'
    tab('progressions')
    act('[data-target="ear-training"]')
    act('#replayBtn')
    assert page.evaluate('[currentRootPc,currentAnswer.suffix]') == [5,'dim']
    assert not errors, errors
    page.close()
    print('Passed at', width, flush=True)


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (1440, 390, 320):
            check(browser, f'http://127.0.0.1:{server.server_port}/', width)
        browser.close()
        server.shutdown()
