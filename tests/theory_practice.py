"""Run with Python Playwright and Chromium. No network or real mic required."""
import shutil
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from theory_atlas import Handler, MONITOR
from theory_fret_ear import PROBE
from ear_training import MIC


def check(browser,base,width):
    touch = width < 600
    page = browser.new_page(viewport=dict(width=width,height=844),has_touch=touch,is_mobile=touch)
    page.set_default_timeout(8000)
    errors,posts = [],[]
    page.on('pageerror',lambda error:errors.append(str(error)))

    def intercept(route):
        if route.request.method != 'GET':
            posts.append(route.request.url)
        if route.request.url.startswith(base):
            return route.continue_()
        return route.fulfill(json=[])

    page.route('**/*',intercept)
    page.add_init_script(MONITOR+PROBE)
    act = page.tap if touch else page.click
    get = page.text_content
    evaluate = page.evaluate
    wait = page.wait_for_function
    select = page.select_option
    neck = '#neckBoard button'
    page.goto(base+'theory.html?practice=echo&scale=Dorian&root=A&fret=5&speed=.42')
    assert get('#echoTitle') == 'Echo four notes'
    assert evaluate('!pitches.length && peak() === 0')
    evaluate(MIC)
    sent = len(posts)

    def fits():
        assert evaluate('document.documentElement.scrollWidth') <= width
        assert evaluate('practice.scrollWidth <= practice.clientWidth')
        assert page.locator(neck+'[tabindex="0"]:visible').count() == 1

    def place(midi):
        return evaluate("""m => {
          const c = [...neckBoard.querySelectorAll('button')].find(b =>
            [0,64,59,55,50,45,40][b.dataset.string]+Number(b.dataset.fret)===m);
          return '#neckBoard button[data-string="'+c.dataset.string+'"][data-fret="'+c.dataset.fret+'"]';
        }""",midi)

    def call(el='#echoPlay'):
        evaluate('pitches.length=0')
        act(el)
        wait("echoStage.dataset.phase === 'listening' && peak()>.01")
        assert not page.locator('#neckBoard .current,.sounding,.ear-answer').count()
        assert not page.is_visible('#echoMic')
        wait("echoStage.dataset.phase === 'answer'")
        return evaluate('pitches.slice()')

    def listen():
        act('#echoMic')
        wait("echoPrivacy.textContent.includes('Listening')")

    def closed():
        wait("testMic.streams.every(s => s.getAudioTracks()[0].readyState === 'ended')")
        assert page.get_attribute('#echoMic','aria-pressed') == 'false'

    def mic_note(midi):
        evaluate('(m) => testMic.tone(AudioCore.freqFromMidi(m))',midi)

    fits()
    # Compare against the actual oscillator pitches. Test replay, correction
    # of a wrong octave, Undo and the path from a retry to free response.
    act('#echoRoot')
    wait("peak()>.01")
    assert evaluate("pitches.at(-1)") == 57
    target = call()
    assert len(target)==4
    assert evaluate('!testMic.streams.length')
    act(place(target[0]-12))
    act('#echoUndo')
    assert page.is_disabled('#echoUndo')
    for m in [target[0]-12]+target[1:]:
        act(place(m))
    assert get('#echoTitle') == '3 of 4 matched' and 'Go higher' in get('#echoHint')
    assert page.locator('#echoSlots .miss').count() == 1
    act('#echoReview')
    wait("studioReadout.textContent.startsWith('Reply')")
    page.keyboard.press('Escape')
    assert page.is_disabled('#stop')
    assert target == call('#echoRetry')
    for m in target:
        act(place(m))
    assert get('#echoTitle') == '4 of 4 matched'
    act('#echoAdvance')
    assert page.input_value('#echoLevel') == '4'
    call()
    for m in [45,48,50,52]:
        act(place(m))
    assert 'ends on E' in get('#echoTitle')
    act('#echoAdvance')
    call()
    assert 'Am7' in get('#echoTitle')
    for m in [45,48]:
        act(place(m))
    assert 'D7' in get('#echoTitle')
    for m in [50,54]:
        act(place(m))
    assert 'chord tone of D7' in get('#echoHint')

    if width == 390:
        select('#echoLevel','2')
        goal = call()
        listen()
        mic_note(goal[0])
        wait("echoHint.textContent.startsWith('2 of 2')")
        page.wait_for_timeout(300)
        assert get('#echoHint').startswith('2 of 2')
        evaluate('testMic.tone(0)')
        page.wait_for_timeout(320)
        mic_note(goal[1])
        wait("echoTitle.textContent.includes('2 of 2 matched')")
        closed()
        evaluate('testMic.tone(0)')
        select('#echoLevel','1')
        assert len(call()) == 1
        listen()
        page.keyboard.press('Escape')
        closed()
        evaluate('testMic.delay=true')
        act('#echoMic')
        wait('!!testMic.allow')
        act('[data-room=mastery]')
        evaluate('testMic.allow()')
        closed()
        assert len(posts) == sent

    act('[data-room=mastery]')
    fits()
    select('#masteryString','2')
    select('#masteryPool','scale')
    assert page.locator(neck+'[data-mark=row]').count() == 6
    assert not any(page.locator(neck).all_text_contents())
    assert get('#masteryCount').endswith('1 / 4')
    # String 2 at frets 5–10 has E, F sharp, G and A in A Dorian.
    diagram = {'E':5,'F♯':7,'G':8,'A':10}
    for i in range(4):
        fret = diagram[get('#masteryTitle').split()[1]]
        if i == 0:
            act(neck+'[data-string="1"][data-fret="5"]')
            assert 'Try string 2' in get('#masteryHint')
        act(neck+f'[data-string="2"][data-fret="{fret}"]')
        assert get('#masteryTitle').startswith('Correct')
        act('#masteryNext')
    assert get('#masteryTitle') == '3 of 4 first try'
    assert page.is_visible('.practice-support')
    act('#masteryNext')
    assert get('#masteryCount').startswith('Review')
    assert page.is_hidden('.practice-support')
    act('#masteryReveal')
    act('#masteryNext')
    act('#masteryRestart')
    select('#masteryMode','name')
    fits()
    fret = int(page.get_attribute(neck+'[data-mark=target]','data-fret'))
    act(neck+'[data-mark=target]')
    wait("studioReadout.textContent.startsWith('B · fret ')")
    assert get('#studioReadout') == 'B · fret '+str(fret)
    note = next(n for n,f in diagram.items() if f==fret)
    page.get_by_role('button',name=note,exact=True).click()
    assert get('#masteryTitle') == 'Correct · '+note
    assert page.input_value('#fretRange') == '5'

    act('[data-room=leading]')
    assert 'Am → D' in get('#leadMessage')
    assert page.locator('#neckBoard .fret-slide').count() == 2
    select('#leadSize','4')
    assert 'Am7 → D7' in get('#leadMessage') and '3 frets' in get('#leadMessage')
    assert page.locator(neck+'[data-voice=hold]').count() == 2
    fits()
    act('#leadHear')
    wait("studioReadout.textContent==='Am7' && peak()>.01")
    assert page.locator('.voice-live').count() == 4
    wait("studioReadout.textContent==='D7'")
    act('#leadHear')
    assert page.is_disabled('#stop') and not page.locator('.voice-live').count()
    act('#leadVoices button:nth-child(2)')
    wait("studioReadout.textContent.includes('F♯')")
    act('#leadEdit')
    assert page.locator('#line strong').all_text_contents()==['Am7','D7']
    act('#chordGrid button:nth-child(2)')
    act('#lineToLab')
    assert page.input_value('#leadSource') == 'draft'
    assert page.locator('#leadLine button').count() == 2
    act('#leadAll')
    wait("studioReadout.textContent==='Bm7'")
    assert page.get_attribute('#leadLine button:nth-child(2)','aria-pressed')=='true'
    href = page.get_attribute('#studioLink','href')
    page.goto(base+href)
    assert 'D7 → Bm7' in get('#leadMessage')
    select('#leadStrings','3')
    select('#fretRange','17')
    fits()
    act('[data-view=scales]')
    act('#chooseGuitar')
    assert page.is_visible('#guitarScale #neckBoard')
    assert page.locator(neck+':visible').count() > 10
    act('.scale-links .open-pent')
    act('#pentEcho')
    assert get('#echoTitle') == 'Echo four notes'
    assert page.input_value('#fretRange') == '17'
    assert page.input_value('#scaleSelect') == 'Dorian'
    assert not errors,errors
    page.close()
    print('Passed Practice at',width,flush=True)


if __name__ == '__main__':
    handler = partial(Handler,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for size in (390,1440,320):
            check(browser,f'http://127.0.0.1:{server.server_port}/',size)
        browser.close()
        server.shutdown()
