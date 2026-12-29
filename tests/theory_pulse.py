"""Browser tests using a local audio stream and simulated MIDI. No real devices or external requests."""
import shutil
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from theory_atlas import Handler, MONITOR
from ear_training import MIC

# Capture the actual metronome's scheduled times. A separate oscillator (MIC)
# sends attacks through the browser's real stream and AudioWorklet pipeline.
PROBE = """
window.starts = [];
const original = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function(at,...args) {
  if (at) {
    window.clock = this.context;
    starts.push({at,hz:this.frequency.value});
  }
  return original.call(this,at,...args);
};
window.controller = new EventTarget();
controller.state = 'connected';
window.accesses = 0;
navigator.requestMIDIAccess = async () => {
  accesses++;
  return {inputs:new Map([['keyboard',controller]])};
};
window.playMidi = velocity => {
  const e = new Event('midimessage');
  e.data = [144,60,velocity];
  controller.dispatchEvent(e);
};
window.scheduleHits = (method,spacing,count) => {
  const zero = starts[0].at + 4*spacing/1000;
  for(let i=0;i<count;i++) {
    const ms = 1000*(zero-clock.currentTime) + spacing*i;
    setTimeout(() => {
      if(method==='mic') {
        testMic.tone(293.66);
        setTimeout(() => testMic.tone(0),85);
      } else if(method==='midi') {
        playMidi(0);
        playMidi(95);
        playMidi(95);
      } else {
        pulsePad.dispatchEvent(new PointerEvent('pointerdown',{button:0}));
      }
    },ms);
  }
};
"""


def check(browser,base,width):
    page = browser.new_page(viewport=dict(width=width,height=844),has_touch=width<600,is_mobile=width<600)
    page.set_default_timeout(13500)
    errors,posts,external = [],[],[]
    page.on('pageerror',lambda error:errors.append(str(error)))

    def intercept(route):
        if route.request.method != 'GET':
            posts.append(route.request.url)
        if route.request.url.startswith(base):
            return route.continue_()
        external.append(route.request.url)
        return route.fulfill(json=[])

    page.route('**/*',intercept)
    page.add_init_script(MONITOR+PROBE)
    act = page.tap if width<600 else page.click
    read,wait,js = page.text_content,page.wait_for_function,page.evaluate
    select = page.select_option
    page.goto(base+'theory.html?practice=pulse&mode=void&pattern=2&bpm=180')
    page.evaluate(MIC)
    sent=len(posts)
    assert js('!starts.length && !testMic.streams.length && !accesses')
    assert read('#pulseName') == 'The Void'
    assert page.is_hidden('.practice-support')
    assert page.input_value('#pulseChoice') == '2'

    def fit():
        assert js('document.documentElement.scrollWidth') <= width
        assert js('practice.scrollWidth<=practice.clientWidth')

    def cycle(button='#pulseRun'):
        js('starts.length=0')
        act(button)
        wait('starts.length>0')
        assert read('#pulseRun') == '■ Stop'
        assert page.is_hidden('.practice-support')

    def mic_stopped():
        wait("testMic.streams.every(s => s.getAudioTracks()[0].readyState === 'ended')")

    fit()
    cycle()
    assert js("starts.filter(x=>x.hz>800).length") == 20
    js("scheduleHits('tap',60000/180,24)")
    wait("pulseStage.dataset.phase==='play' && peak()>.005")
    wait("pulseStage.dataset.phase==='silent'")
    page.wait_for_timeout(380)
    assert js('peak()') < .001
    assert page.is_hidden('#pulseGrid') and not page.locator('#pulseGrid .lit').count()
    wait("pulseStage.dataset.phase==='play' && peak()>.005")
    page.wait_for_selector('#pulseResults')
    assert 'missed' in read('#pulseStats')
    assert page.locator('#pulseChart .gap').count()==8
    assert page.locator('#pulseChart span').count()==24
    assert page.locator('#pulseChart .missing').count()<=2
    assert page.is_visible('.practice-support')
    assert page.get_attribute('.practice-support a','href')=='https://paypal.me/weknowdatruthh'
    assert page.is_hidden('footer .donate-link')
    assert not any('paypal' in u for u in external)
    fit()
    act('.practice-support button')
    assert page.is_hidden('.practice-support')
    act('[data-pulse=fracture]')
    select('#pulseSwing','67')
    fit()
    link = page.get_attribute('#studioLink','href')
    assert 'mode=fracture' in link and 'swing=67' in link
    act('[data-pulse=pendulum]')
    cycle()
    wait("pulseStage.dataset.phase==='play'")
    page.keyboard.press('Space')
    assert 'ms' in read('#pulseLive') or 'target' in read('#pulseLive')
    page.keyboard.press('Escape')
    assert page.is_disabled('#stop') and page.is_hidden('#pulseResults')
    act('[data-pulse=groove]')
    assert 'Am7' in read('#pulseLive') and 'D7' in read('#pulseLive')
    select('#pulseInput','listen')
    assert page.is_hidden('#pulseCalibrate')
    cycle()
    wait("pulseBar.textContent.includes('D7')")
    act('[data-room=mastery]')
    assert page.is_visible('#masteryTitle') and page.is_disabled('#stop')
    page.wait_for_timeout(260)
    assert js('peak()') < .001
    act('[data-room=pulse]')
    act('[data-pulse=pulse]')
    select('#pulseInput','midi')
    assert js('accesses')==0
    cycle()
    js("scheduleHits('midi',60000/180,16)")
    page.wait_for_selector('#pulseResults')
    assert page.locator('#pulseChart .missing').count()<=2
    assert js('accesses')==1 and '0 extra' in read('#pulseStats')
    assert page.is_hidden('.practice-support')
    if width==390:
        select('#pulseInput','mic')
        assert page.is_disabled('#pulseRun') and js('!testMic.streams.length')
        cycle('#pulseCalibrate')
        js("scheduleHits('mic',800,8)")
        wait("pulseRun.textContent!=='■ Stop'")
        mic_stopped()
        assert 'Offset set' in read('#pulseNotice'),read('#pulseNotice')
        assert page.is_enabled('#pulseRun')
        cycle()
        js("scheduleHits('mic',60000/180,16)")
        page.wait_for_selector('#pulseResults')
        mic_stopped()
        assert page.locator('#pulseChart .missing').count()<=2,read('#pulseStats')
        assert 'Offset' in read('#pulseStats')
        js('testMic.delay=true')
        act('#pulseRun')
        wait('!!testMic.allow')
        act('[data-view=scales]')
        js('testMic.allow()')
        mic_stopped()
        assert page.is_disabled('#stop')
    assert len(posts)==sent and not errors,errors
    page.goto(base+link)
    assert page.input_value('#pulseSwing')=='67' and page.input_value('#pulseInput')=='tap'
    assert not js('starts.length')
    page.close()
    print('Passed pulse chamber at',width,flush=True)


if __name__=='__main__':
    handler = partial(Handler,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for size in (390,1440,320):
            check(browser,f'http://127.0.0.1:{server.server_port}/',size)
        browser.close()
        server.shutdown()
