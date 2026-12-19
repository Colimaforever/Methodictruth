"""Run with Python Playwright and Chromium installed. All external calls are mocked."""
import io
import shutil
import threading
import wave
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RESULT = dict(success=True, private=True, bpm=123, bpm_precise=123.4, tempo_refined=True,
              key='A Minor', duration=2, description='Test', measures=[],
              chords=[dict(chord='Am', timestamp=0), dict(chord='F', timestamp=1)])


def run(browser, base, width):
    errors, uploads = [], []
    page = browser.new_page(viewport=dict(width=width, height=820))
    page.set_default_timeout(5000)
    page.on('pageerror', lambda error: errors.append(str(error)))

    def intercept(route):
        request = route.request
        if request.url.startswith(base):
            return route.continue_()
        if '/health' in request.url:
            return route.fulfill(json={'private_uploads': len(uploads) < 3})
        if '/upload' in request.url:
            uploads.append(request)
            return route.fulfill(json=RESULT)
        return route.fulfill(json=[] if '/library' in request.url else {})

    page.route('**/*', intercept)
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as output:
        output.setparams((1, 2, 22050, 0, 'NONE', 'NONE'))
        output.writeframes(bytes(88200))
    file = dict(name='session.wav', mimeType='audio/wav', buffer=audio.getvalue())

    for tool in ['harmony', 'ear-training', 'drum-theory']:
        page.goto(base + 'song-analyzer.html')
        page.set_input_files('#fileInput', file)
        page.wait_for_selector('#results.visible')
        assert uploads[-1].url.endswith('/upload-private')
        assert b'session.wav' not in uploads[-1].post_data_buffer
        assert page.is_hidden('#shareBtn') and '?' not in page.url
        assert page.inner_text('#bpmValue') == '123.4'
        page.evaluate("""async () => {
            const player = document.querySelector('audio');
            if (!player.src.startsWith('blob:')) throw Error('Expected local playback');
            await player.play();
            player.pause();
        }""")
        page.click('summary:has-text("Practice this song")')
        page.fill('#practiceChords', 'Am F C G7')
        assert page.evaluate('document.documentElement.scrollWidth') <= width
        page.click(f'[data-practice="{tool}"]')
        page.wait_for_url(base + tool + '.html*')
        if tool == 'harmony':
            assert page.locator('.hm-slot span').all_text_contents() == ['Am', 'F', 'C', 'G7']
        elif tool == 'ear-training':
            page.click('#replayBtn')
            assert page.evaluate('[currentRootPc,currentAnswer.suffix]') == [9, 'min']
        else:
            assert page.input_value('#dtBpm') == '123.4'
        assert page.evaluate('document.documentElement.scrollWidth') <= width

    page.goto(base + 'song-analyzer.html')
    page.wait_for_selector('text=Private analysis unavailable')
    page.set_input_files('#fileInput', file)
    assert len(uploads) == 3
    page.check('#publishAudio')
    page.once('dialog', lambda dialog: dialog.dismiss())
    page.set_input_files('#fileInput', file)
    assert not page.is_checked('#publishAudio') and len(uploads) == 3
    for tool in ['index', 'privacy', 'synth']:
        page.goto(base + tool + '.html')
        assert page.evaluate('document.documentElement.scrollWidth') <= width
    assert page.evaluate("""() => {
        const first = () => document.querySelector('.synth-slider');
        const initial = first().value;
        saveAB.click();
        first().value = first().max;
        first().dispatchEvent(new Event('input'));
        const edited = first().value;
        swapAB.click();
        const a = first().value;
        swapAB.click();
        return initial !== edited && a === initial && first().value === edited;
    }""")
    assert not errors, errors
    page.close()
    print(f'Passed at {width}px')


if __name__ == '__main__':
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (360, 1280):
            run(browser, f'http://127.0.0.1:{server.server_port}/', width)
        browser.close()
        server.shutdown()
