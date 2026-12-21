"""Run with Python Playwright + Chromium. Uses local Tone.js, no external services."""
import shutil
import threading
import wave
from array import array
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FITS = """() => {
  const cards = Object.values(modules).map(m => m.el.getBoundingClientRect());
  const box = synthCanvas.getBoundingClientRect();
  return document.documentElement.scrollWidth <= innerWidth &&
    cards.every((a, i) => a.left >= box.left && a.top >= box.top &&
      a.right <= box.right && a.bottom <= box.bottom &&
      cards.slice(0, i).every(b => b.left >= a.right || b.right <= a.left ||
        b.top >= a.bottom || b.bottom <= a.top));
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, base, width):
    mobile = width <= 400
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(7000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('dialog', lambda dialog: dialog.accept())
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base)
               else route.fulfill(json=[]))
    act = page.tap if mobile else page.click
    page.goto(base + 'index.html')
    act('.orbit-links a[title=Synthesizer]')
    page.wait_for_url(base + 'synth.html')
    page.wait_for_function("() => document.querySelectorAll('.synth-module').length === 6")
    page.evaluate('document.fonts.ready')
    assert page.evaluate(FITS)
    assert page.inner_text('#routeSummary') == '6 modules · 5 cables'
    act('#startAudioBtn')
    page.select_option('#traceModule', label='Filter')
    assert page.locator('.patch-cable.trace').count() == 3
    assert page.locator('.synth-module.neighbor').count() == 3
    act('#routeLinks button[aria-label="To Envelope"]')
    assert page.evaluate('modules[traceModule.value].type') == 'envelope'
    page.select_option('#traceModule', label='Output')
    page.wait_for_function("""() => {
      const r = outputModule().el.getBoundingClientRect();
      return r.bottom <= pianoContainer.getBoundingClientRect().top && r.top >= pathBar.getBoundingClientRect().bottom;
    }""")

    # Hear a typed note through the live analyser. Verify Hold freezes the
    # pixels across note-off and switching modes works even during a hold.
    page.evaluate("window.scrollTo(0,0)")
    act('#modeWave')
    page.keyboard.down('z')
    page.wait_for_function("() => scopePeak.textContent.startsWith('Peak ')")
    act('#freezeScope')
    frozen = page.evaluate('scope.toDataURL()')
    page.keyboard.up('z')
    page.wait_for_timeout(180)
    assert page.evaluate('scope.toDataURL()') == frozen
    act('#modeFFT')
    assert page.evaluate('scope.toDataURL()') != frozen
    act('#freezeScope')
    page.wait_for_function("() => scopePeak.textContent === 'Play a key'")

    if mobile:
        act('#rackMenu')
        act('#kbToggleBtn')
        assert page.evaluate("pianoContainer.classList.contains('minimized')")
        act('#rackMenu')
        act('#kbToggleBtn')
        act('#touchPads .tp-pad')
    # The tools menu needs to sit above the sequencer on touch screens.
    def tool(selector):
        if not page.is_visible(selector):
            act('#rackMenu')
        act(selector)

    tool('#seqToggleBtn')
    assert page.get_attribute('#seqToggleBtn', 'aria-expanded') == 'true'
    tool('#seqToggleBtn')
    tool('#recordBtn')
    page.keyboard.down('c')
    page.wait_for_timeout(800)
    page.keyboard.up('c')
    with page.expect_download() as event:
        tool('#recordBtn')
    with wave.open(str(event.value.path())) as recording:
        assert recording.getnchannels() == 2 and recording.getsampwidth() == 2
        assert max(array('h', recording.readframes(recording.getnframes()))) > 100

    # Remove and repatch a cable using only keyboard controls.
    first = page.evaluate('cables[0].from.moduleId')
    target = page.evaluate('cables[0].to.moduleId')
    page.locator('path.patch-cable').first.press('Delete')
    assert page.evaluate('cables.length') == 4
    page.locator(f'#{first} .port.output').press('Enter')
    page.locator(f'#{target} .port.input').press('Enter')
    assert page.evaluate('cables.length') == 5

    act('#browsePresets')
    act('[data-cat="pads"]')
    act('#presetGrid .preset-card')
    page.wait_for_function('() => modCables.length > 0')
    assert page.evaluate(FITS)
    mod = page.evaluate('modCables[0].from')
    page.select_option('#traceModule', value=mod)
    assert page.locator('.mod-cable.trace').count() >= 1
    page.evaluate("setParam(outputModule().id, 'gain', 0.23)")
    saved = page.evaluate('serializePatch()')
    act('#openPatches')
    page.fill('#patchName', 'Midnight <echo>')
    act('#patchForm button')
    assert page.inner_text('#patchList span') == 'Midnight <echo>'
    page.reload()
    act('#openPatches')
    act('#patchList button')
    assert page.evaluate('serializePatch()') == saved
    assert page.inner_text('#presetNow') == 'Midnight <echo>'
    assert page.evaluate(FITS)

    # A link created on a wide screen must fit on a narrow one and vice versa.
    if mobile:
        act('#rackMenu')
    act('#sharePatchBtn')
    page.wait_for_function("() => location.hash.startsWith('#p=')")
    page.set_viewport_size(dict(width=1440 if mobile else 320, height=820))
    page.reload()
    assert page.inner_text('#presetNow') == 'Shared patch'
    assert page.evaluate(FITS)
    assert page.evaluate('serializePatch().x') == saved['x']
    assert page.evaluate('serializePatch().c') == saved['c']
    act('#modulePaletteBtn')
    act('[data-mp="pan"]')
    assert page.evaluate('Object.values(modules).some(m => m.type === "pan")')
    assert page.evaluate(FITS)
    act('#openPatches')
    act('#patchList .patch-delete')
    assert page.locator('#patchList button').count() == 0
    page.keyboard.press('Escape')
    if not mobile:
        act('#startAudioBtn')
        # Exercise the complete bank at the smaller size, including legacy presets.
        page.evaluate('async () => { const fits = ' + FITS + ';' + """
          for (const entry of PRESET_BANK) {
            await loadPreset(entry.id);
            if (!outputModule() || !cables.length || !validRack(serializePatch()) || !fits())
              throw Error('Invalid preset: ' + entry.id);
          }
        }""")
        print(f"Checked {page.evaluate('PRESET_BANK.length')} presets")
    page.evaluate('''() => {
      localStorage.setItem('mt:synth:patch:v1:Incomplete', JSON.stringify({v:1,m:[{t:'missing'}],c:[],x:[]}));
    }''')
    before = page.evaluate('serializePatch()')
    act('#openPatches')
    act('#patchList button')
    assert page.evaluate('serializePatch()') == before
    assert 'incomplete' in page.inner_text('#patchStatus')
    assert not errors, errors
    page.close()
    print(f'Passed at {width}px')


if __name__ == '__main__':
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (390, 1440):
            run(browser, f'http://127.0.0.1:{server.server_port}/', width)
        browser.close()
        server.shutdown()
