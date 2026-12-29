"""Listening chamber tests using Chromium and an oscillator as a local mic."""
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# This sends real Web Audio through the pitch detector. No physical microphone
# or external site is touched. Explicitly test the cancel-during-permission race.
MIC = """() => {
  const ctx = new AudioContext();
  const output = ctx.createMediaStreamDestination();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  osc.connect(gain).connect(output);
  osc.start();
  window.testMic = { streams: [], tone: hz => { osc.frequency.value = hz; gain.gain.value = hz ? .15 : 0; } };
  navigator.mediaDevices.getUserMedia = async () => {
    await ctx.resume();
    const stream = output.stream.clone();
    testMic.streams.push(stream);
    if (testMic.delay) await new Promise(resolve => { testMic.allow = resolve; });
    return stream;
  };
}"""


def test(browser, base, touch):
    width = 390 if touch else 1440
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=touch, is_mobile=touch)
    page.set_default_timeout(7500)
    errors, posts = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def intercept(route):
        if route.request.method != 'GET':
            posts.append(route.request.url)
        if route.request.url.startswith(base):
            return route.continue_()
        return route.fulfill(json=[])

    page.route('**/*', intercept)
    act = page.tap if touch else page.click
    page.goto(base + 'ear-training.html')
    page.evaluate('document.fonts.ready')
    assert page.locator('#answerGrid button:enabled').count() == 0
    assert page.locator('#slots span').count() == 3
    assert page.evaluate('isAudioToolPage')
    act('#replayBtn')
    page.wait_for_selector('#replayBtn.sounding')
    page.wait_for_selector('#answerGrid button:enabled')
    page.evaluate(MIC)
    sent = len(posts)
    act('#micBtn')
    page.wait_for_function('() => feedback.textContent.includes("Listening")')
    for i, semitones in enumerate(page.evaluate('currentAnswer.steps')):
        # Accept the same phrase sung one octave below the example.
        page.evaluate('(step) => testMic.tone(AudioCore.freqFromMidi(48+step))', semitones)
        page.wait_for_function(f'() => slots.children[{i}].textContent.length > 0')
        page.wait_for_timeout(260)
        assert page.locator('#slots span:not(.empty)').count() == i + 1
        page.evaluate('testMic.tone(0)')
        page.wait_for_timeout(320)
    assert page.evaluate("testMic.streams[0].getTracks()[0].readyState === 'ended'")
    assert len(posts) == sent
    act('#checkBtn')
    assert page.inner_text('#accuracy') == '100%'
    assert page.inner_text('#streak') == '1'
    act('#breakBtn')
    page.wait_for_selector('#answerGrid .played')
    assert page.inner_text('#playText').startswith('C')
    act('#nextBtn')
    page.wait_for_selector('#micBtn:enabled')
    page.evaluate('testMic.delay = true')
    act('#micBtn')
    page.wait_for_function('() => !!testMic.allow')
    act('[data-mode=interval]')
    page.evaluate('testMic.allow()')
    page.wait_for_function("() => testMic.streams[1].getTracks()[0].readyState === 'ended'")
    act('#replayBtn')
    page.select_option('#intervalDifficulty', 'thirds')
    assert page.locator('#answerGrid button:enabled').count() == 0
    assert page.locator('#answerGrid button').count() == 2
    page.select_option('#playbackStyle', 'down')
    act('#replayBtn')
    page.wait_for_selector('#answerGrid button:enabled')
    answer = page.evaluate('currentAnswer.value')
    act(f'.answer-btn:not([data-value="{answer}"])')
    assert page.locator('.answer-btn.wrong').count() == 1
    assert page.locator('.answer-btn.right').count() == 1
    assert 'semitone' in page.inner_text('#feedback')
    act('#compareBtn')
    page.wait_for_function('() => playText.textContent === "Target"')
    assert page.inner_text('#correctCount') == '0 / 1'
    act('[data-mode=melody]')
    assert page.inner_text('#correctCount') == '1 / 1'
    for key in '123':
        page.keyboard.press(key)
    assert page.is_enabled('#checkBtn')
    act('#undoBtn')
    assert page.is_disabled('#checkBtn')
    act('#answerGrid button:nth-child(4)')
    act('#checkBtn')
    page.select_option('#lengthSelect', '5')
    page.select_option('#scaleSelect', 'minor')
    assert page.locator('#slots span').count() == 5
    assert page.locator('#answerGrid button').count() == 7
    for w in (320, 390, 741, 820, 1280, width):
        page.set_viewport_size(dict(width=w, height=820))
        assert page.evaluate('document.documentElement.scrollWidth') <= w
        assert page.evaluate('answerGrid.scrollWidth <= answerGrid.clientWidth')
    act('[data-mode=chord]')
    page.select_option('#chordDifficulty', 'all')
    assert page.locator('.answer-btn').count() == 9
    act('#replayBtn')
    page.wait_for_selector('#answerGrid button:enabled')
    # Deliberately miss exactly one. The review set must contain that item.
    saved = page.evaluate('[currentRootPc,currentAnswer.value]')
    for i in range(8):
        page.wait_for_selector('#answerGrid button:enabled')
        value = page.evaluate('currentAnswer.value')
        act(f'.answer-btn[data-value="{value}"]' if i else f'.answer-btn:not([data-value="{value}"])')
        act('#nextBtn')
    assert page.inner_text('#result') == '7 of 8 correct'
    assert page.is_visible('.practice-support')
    act('#reviewBtn')
    assert page.is_hidden('.practice-support')
    assert page.evaluate('[currentRootPc,currentAnswer.value]') == saved
    assert page.text_content('#round') == 'Review 1 of 1'
    act('#replayBtn')
    page.wait_for_selector('#answerGrid button:enabled')
    act(f'.answer-btn[data-value="{saved[1]}"]')
    act('#nextBtn')
    assert page.is_hidden('#reviewBtn')
    act('#againBtn')
    assert page.text_content('#round') == 'Round 1 of 8'
    page.reload()
    act('[data-mode=chord]')
    assert page.inner_text('#bestStreak') == '7'
    if not touch:
        act('[data-mode=melody]')
        act('#replayBtn')
        for _ in range(8):
            page.wait_for_selector('#answerGrid button:enabled')
            for note in page.evaluate('currentAnswer.line'):
                page.keyboard.press(str(int(note['value']) + 1))
            act('#checkBtn')
            act('#nextBtn')
        assert page.inner_text('#result') == '8 of 8 correct'
        act('#challengeBtn')
        assert page.input_value('#lengthSelect') == '4'
        assert page.locator('#slots span').count() == 4
        assert page.is_disabled('#micBtn')
    assert not errors, errors
    print('Passed', width)
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    handler = partial(Handler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for touch in (True, False):
            test(browser, f'http://127.0.0.1:{server.server_port}/', touch)
        browser.close()
        server.shutdown()
