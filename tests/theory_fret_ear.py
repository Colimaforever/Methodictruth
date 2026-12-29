"""Run with python tests/theory_fret_ear.py. No external requests or real mic."""
import shutil
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from ear_training import Handler, MIC


# Check the pitches scheduled by Theory, independent of its answer state.
PROBE = """
window.pitches = [];
const start = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function (...args) {
  window.pitches.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)));
  return start.apply(this, args);
};
"""


def check(browser, base, width):
    touch = width < 600
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=touch, is_mobile=touch)
    page.set_default_timeout(7000)
    errors, posts = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def intercept(route):
        if route.request.method != 'GET':
            posts.append(route.request.url)
        if route.request.url.startswith(base):
            return route.continue_()
        return route.fulfill(json=[])

    page.route('**/*', intercept)
    page.add_init_script(PROBE)
    act = page.tap if touch else page.click
    get = page.inner_text
    evaluate = page.evaluate
    wait = page.wait_for_function
    page.goto(base+'theory.html?instrument=guitar&root=A&scale=Pentatonic%20Minor&fret=5&practice=ear')
    assert page.is_visible('#earReplay') and not page.is_visible('#neckPath')
    assert not evaluate('pitches.length')
    evaluate(MIC)
    sent = len(posts)

    def listen(button):
        act(button)
        wait("pitches.length >= 2 && fretReadout.textContent === 'Second note'")
        assert not page.locator('.current,.sounding,.ear-answer').count()
        assert page.is_disabled('#earMic')
        page.wait_for_selector('#earMic:enabled')
        assert evaluate('pitches.at(-2)') == 45
        return evaluate('pitches.at(-1)')

    def positions(midi):
        return evaluate("""midi => [...neckBoard.querySelectorAll('button')].filter(b =>
          [0,64,59,55,50,45,40][b.dataset.string]+Number(b.dataset.fret) === midi)
          .map(b => '#neckBoard button[data-string="'+b.dataset.string+'"][data-fret="'+b.dataset.fret+'"]')""", midi)

    def microphone():
        act('#earMic')
        wait("earMicInfo.textContent.includes('Listening')")

    def stopped():
        wait("testMic.streams.every(s => s.getAudioTracks()[0].readyState === 'ended')")
        assert page.get_attribute('#earMic','aria-pressed') == 'false'

    first = listen('#earReplay')
    assert not evaluate('testMic.streams.length')
    assert first == listen('#earReplay')
    # Correct name in another octave is a helpful miss, not a match.
    act(positions(first+12)[0])
    assert 'octave' in get('#earHint') and 'too high' in get('#earPrompt')
    act(positions(first)[-1])
    assert 'Saved for review' in get('#earHint')
    seen = [first]
    for i in range(1,5):
        goal = listen('#earNext')
        seen.append(goal)
        if i == 1:
            act('#earShow')
            assert 'Answer' in get('#earPrompt')
        elif i == 2:
            microphone()
            evaluate('(m) => testMic.tone(AudioCore.freqFromMidi(m))',goal)
            page.wait_for_selector('#earNext')
            stopped()
            evaluate('testMic.tone(0)')
        else:
            act(positions(goal)[-1])
        interval = {48:'minor third', 50:'perfect fourth', 52:'perfect fifth', 55:'minor seventh', 57:'octave'}
        assert interval[goal] in get('#earHint')
        assert page.locator('.ear-answer').count() == len(positions(goal))
        assert all(page.locator(pos+'.ear-answer').count() for pos in positions(goal))
        assert evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert sorted(seen) == [48,50,52,55,57]
    act('#earNext')
    assert '3 of 5' in get('#earPrompt')
    assert page.is_visible('.practice-support')
    review = []
    for i in range(2):
        goal = listen('#earNext')
        review.append(goal)
        act(positions(goal)[0])
    assert set(review) == set(seen[:2])
    act('#earNext')
    assert '2 of 2' in get('#earPrompt') and not page.is_visible('#earNext')
    act('#earExit')
    assert page.is_visible('#neckPath') and not page.locator('.ear-answer').count()
    assert page.is_hidden('.practice-support')
    listen('#findByEar')
    microphone()
    evaluate('testMic.tone(AudioCore.freqFromMidi(40))')
    wait("earPrompt.textContent.includes('too low')")
    evaluate('testMic.tone(0)')
    page.wait_for_timeout(350)
    evaluate('testMic.tone(AudioCore.freqFromMidi(86))')
    wait("earPrompt.textContent.includes('too high')")
    evaluate('testMic.tone(0)')
    page.keyboard.press('Escape')
    stopped()
    microphone()
    act('#earReplay')
    stopped()
    page.wait_for_selector('#earMic:enabled')
    # A delayed grant must never survive changing the visible frets.
    evaluate('testMic.delay = true')
    act('#earMic')
    wait('!!testMic.allow')
    act('#fretNext')
    evaluate('testMic.allow()')
    stopped()
    assert page.is_visible('#earReplay') and 'Start' in get('#earReplay')
    page.select_option('#rootSelect','2')
    assert 'Hear D first' in get('#earHint')
    act('#earReplay')
    page.wait_for_selector('#earMic:enabled')
    evaluate("() => { navigator.mediaDevices.getUserMedia = async () => { throw Error('denied') }; }")
    act('#earMic')
    wait("earMicInfo.textContent.includes('unavailable')")
    act('#earShow')
    assert page.is_visible('#earNext')
    act('#choosePiano')
    assert page.is_visible('#theoryPiano') and not page.is_visible('#earDrill')
    assert len(posts) == sent, posts
    assert not errors, errors
    page.close()
    print('Passed fretboard ear drill at', width, flush=True)


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (390,1440):
            check(browser, f'http://127.0.0.1:{server.server_port}/',width)
        browser.close()
        server.shutdown()
