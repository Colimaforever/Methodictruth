# Studio setup, workflow and conventions

Reference for anyone (human or agent) working on studio-related pages of this
site. The public-facing version is `studio.html`; the Portastudio guide is
`portastudio.html`.

**Source of truth: the owner's *Studio Reference & Patch Bay Map* doc,
rev 20, 2026-10-11.** The routing below was rebuilt from it and supersedes the
2026-09-27 version recorded from an earlier description. Where this file and
that doc disagree, the doc wins — it is the one being edited at the rack.

## Goal

Hybrid hardware + computer studio for **dark, atmospheric electronic music with
an 80s / post-punk / goth character** — Clan of Xymox as a stated reference
point, around 107 BPM.

Governing philosophy:

> **Digital precision → hardware character → cassette → digital mix**

Logic is not being replaced. The Portastudio is a *tape-processing stage inside*
a hybrid workflow, not an alternative to the DAW.

## Describing it in one line

For when someone asks. Pick the length that fits.

**One line**
> Hybrid studio: Logic writes it, an SSL SiX is the analog hub, a cassette
> 4-track prints the character, and it all comes back into Logic to mix.

**One line, with the sound**
> A hybrid hardware studio for dark, atmospheric 80s/post-punk music — Logic
> sequences, an SSL SiX and a Tascam 424 cassette deck give it character, and
> everything returns to Logic as fresh tracks.

**A paragraph**
> Two centres. Logic Pro on a Mac mini is where it gets written and mixed; an SSL
> SiX is where the analog side converges and where I listen from. A Clarett 8Pre
> joins them. Hanging off that are the colour boxes — a Space Echo, a spring
> reverb, an 80s digital reverb, and a Tascam 424 cassette 4-track — each one a
> detour out of the interface and back in. The 424 is the unusual part: it isn't
> the recorder, it's a saturation stage. Stems get printed to tape and pulled back
> in as new tracks, so every part can exist in both digital and tape form and the
> mix picks. Aimed at dark, atmospheric 80s/post-punk, around 107 BPM.

**Out loud, casually**
> I write in Logic, run the parts out through analog gear and a cassette 4-track
> to rough them up, then bring them back in to mix. Tape does something to a
> sound I can't get any other way.

**The gear, in one breath**
> Mac mini and Logic · Clarett 8Pre · SSL SiX · Tascam 424 mkIII · RE-202,
> Fostex 3180 spring, Yamaha R-1000 · Korg MS-2000B, Minilogue, MS-20 Mini ·
> Roland Juno DS, JV-1010 · Behringer VC-340 and RD-8 · Roland R-8 · Les Paul
> and a Jazz Bass.

## Core rig

| Role | Gear |
| --- | --- |
| Computer / DAW | Mac mini · Logic Pro — arrangement, MIDI, editing, final mix, export |
| Interface | Focusrite Clarett 8Pre — inputs 1–2 on the **front**, 3–8 on the back; line outs 1–10 |
| Analog mixer | SSL SiX — 2 mono channel strips, 2 stereo channels, 2 stereo EXT inputs, Bus B record send, channel + mix-bus inserts, bus compressor. **No direct outs per channel** |
| Patchbay | 2× Neutrik NYS-SPP-L1 — 24 columns each (48 total), 2-row, half-normalled (Bay A, Bay B) |
| MIDI | MOTU MIDI Express 128 (replaced a failed Sonos MT70) |
| Synths | Korg MS-2000B · Korg Minilogue · Korg MS-20 Mini · Roland Juno DS · Roland JV-1010 · Behringer VC-340 |
| Drums | Behringer RD-8 · Alesis SR-16 into the **Alesis 12R submixer** (RD-8 via individual outs, SR-16 stereo out on 12R line 7/8, ¼"); 12R MAIN → `B1`/`B2` → SSL CH1/CH2. Roland R-8 sits on the far table — own spare bay points, manually patched to SSL |
| Guitar / bass | Gibson Les Paul · 2007 MIM Fender Jazz Bass |
| Outboard FX | Roland RE-202 (run mono) · Fostex 3180 (mono in/out) · Yamaha R-1000 |
| Pedals | Way Huge Green Rhino · Ibanez FL-9 · Boss Dimension C Waza |
| Tape | Tascam Portastudio 424 mkIII · Maxell XL-II (Type II, C-60) · **HIGH speed, dbx on** |
| Monitoring | Beyerdynamic DT 770 PRO 80Ω — **no speakers** |

**In the patch bay:** Juno DS, VC-340, JV-1010 and the RD-8 (via the 12R). The
MS-2000B, Minilogue, MS-20 Mini, R-8, guitar and bass sit too far away and cable
in directly — see *Instruments not wired in* below.

Guitar chain: `Les Paul → Green Rhino → FL-9 → Dimension C → RE-202`

VC-340 is used around **500–800 Hz** for spectral balance in arrangements.

R-8 MIDI config: **MIDI clock only**, pattern-quantised clock start based on
pattern length, **MTC/MMC off**.

## MIDI routing — the MOTU MIDI Express 128 map

8 ports, each a full IN + OUT pair. The nearby five live on ports 1–5; the
far-stand gear is reserved for 6–8. **Wiring is always OUT→IN:** MOTU port OUT →
device MIDI IN (Logic plays it), device MIDI OUT → MOTU port IN (you record it).
Wire in→in or out→out and you get **silence, no error**.

| Port | Device | Status |
| --- | --- | --- |
| **1** | **JV-1010** | ✅ confirmed — external MIDI triggers it, heard on SSL EXT 2 |
| **2** | **Behringer RD-8** | ✅ confirmed — MIDI clock sync from Logic works |
| 3 | Juno DS | assigned |
| 4 | Alesis SR-16 | assigned — *one earlier note said port 6; verify when wired* |
| 5 | VC-340 | assigned — its MIDI IN may be limited |
| 6 | reserved — MS-2000B | far stand |
| 7 | reserved — Minilogue | far stand |
| 8 | reserved — Akai Timbre Wolf | far stand |

**Not on the MOTU (USB MIDI straight to the Mac):** MS-20 Mini (no DIN jacks),
Nektar Impact LX25 controller.

The **RD-8** syncs to Logic's MIDI clock — set RD-8 Clock = MIDI (DIN) and tick
Transmit MIDI Clock to Port 2 in Logic; set RD-8 Clock = Internal when you'd
rather record its pattern into Logic.

## The 424 mkIII — facts that matter

**Two different output sets. Do not conflate them.**

- **LINE OUTPUT L/R** — the mixer's stereo master. Faders, pan, EQ and returns
  applied. This is a mix, not tracks.
- **TAPE OUTPUTS 1–4** — four RCA jacks fed *directly from tape tracks 1–4*,
  bypassing the mixer. Nominally **−10 dBV**. These are what make multitrack
  transfer back into Logic possible.

Transfer cabling: **4 × RCA male → 1/4" TS male**, TAPE OUT 1–4 into Clarett
inputs 1–4.

**Tape stock: Type II high bias.** The machine's record electronics are
internally adjusted for it; the manual names TDK SA and Maxell XL-II. C-90 or
shorter, never C-120. Stick to one brand — bias is a calibration.

**Format:** true 4-track across the full tape width, *not* stereo A/B sides.
Tracks 3 and 4 occupy what a normal stereo deck uses for the reverse side, which
is why a standard cassette player cannot play a 424 tape properly.

**Speeds:** HIGH 9.5 cm/s (3¾ ips) · NORMAL 4.8 cm/s (1⅞ ips).

## Workflows

**A — Cassette as a processing stage (primary)**

```
Logic → Clarett outs → 424 inputs → record to cassette
cassette → 424 TAPE OUT 1–4 → Clarett 1–4 → Logic (4 fresh tracks)
```

Example stem assignment: drums→T1, bass→T2, synth→T3, guitar/VC-340→T4.

**B — Live tracking to tape**

```
instrument → 424 → cassette → TAPE OUT → Clarett → Logic
```

**C — Sampling an existing cassette**

```
prerecorded tape → 424 playback → output → Clarett → Logic
```

No need to dub onto a fresh multitrack tape first; do that only if a second tape
generation is wanted deliberately.

### Established principle

**The tape does not care whether the source was a live performance or a DAW
playback.** Same signal at the same level into the record input is processed the
same way. Everything that differs (feel, timing, gain staging, which effects are
committed) happens *before* the record head. Printing finished Logic material to
cassette is a fully legitimate way to get real tape colour.

The payoff is per-part choice: every stem can exist in both digital and tape
form, and the mix decides which — or blends them.

## Signal routing

### The shape of it

Three zones, each with a different cost of changing your mind. The patch bay is
the switchboard between them.

| Zone | What it does | Cost of changing your mind |
| --- | --- | --- |
| **Logic** | MIDI, editing, arrangement, final mix | Free, any time |
| **SSL** | Live shaping — EQ, compression, glue | Free while you listen; fixed once recorded |
| **Tape** | Saturation, softening, character | Committed; re-print to change it |

Logic is the notebook, the SSL is your hands, the tape is the ink. Stay raw and
editable as long as possible; commit only when you know what the song needs.

### Bus B is the record send — not the main out

This is the piece that makes the whole thing work, and it is not obvious.

**On the SiX, a channel's Mute button does not kill it — it sends that channel
to Bus B instead of the main mix.** So Mute is a per-channel record send:
processed through that channel's EQ and dynamics, on its own, without the rest
of the console coming with it. Bus B lands on `A9`/`A10` → Clarett IN 7–8.

That is why the main out is *not* the return path. It carries everything live on
the console, so recording from it would print your monitoring into the take. The
main out sits on `A23`/`A24` with an open bottom, for the one job it is right
for: printing a finished mix.

### The feedback guard

**EXT 1 carries Logic, and EXT 1 stays off the mix bus.** That single setting is
what stops Logic reaching the console's main mix or Bus B while you record from
them — otherwise Logic records itself.

The one exception is printing a finished mix: EXT 1 goes on the mix bus, and you
record with input monitoring **off**.

The two EXT inputs are set differently on purpose:

- **EXT 1 (Logic)** → monitors only. Never the mix bus, except when printing.
- **EXT 2 (JV-1010)** → on the mix bus. Gives the JV level only, no EQ or
  dynamics, which suits a MIDI-driven module.

### With nothing plugged in

The studio is already ready to write. Every bay instrument plays through the
SSL, Logic is in your headphones, a Logic print lands on the 424, and tape
playback lands back in Logic. **Most sessions need no patch cables at all.**

### Why tape capture uses Clarett IN 3–6

Inputs **1–2 are on the front panel** and stay free for guitar and bass DI.
Tape outs 1–4 therefore land on 3–6, and Bus B takes 7–8.

### 424 record routing — DIRECT, not BUSS, for stems

The 424 is a mixer, not a 1:1 input→track recorder. Each track's **RECORD
FUNCTION** switch (TRK 1–4) sets where that track records from:

- **DIRECT** — the track records straight from its own channel: channel 1 →
  track 1, 2 → 2, 3 → 3, 4 → 4. The 1:1 mapping stem printing needs.
- **BUSS (L / R)** — the track records off the stereo buss. L feeds the odd
  tracks (1, 3), R the even (2, 4). A centred channel hits both sides, so it
  lands on every buss-assigned track at once.
- **SAFE** — track protected, won't record.

**Set all four to DIRECT when printing stems.** Then Clarett OUT 3–6 → 424
inputs 1–4 record to tape tracks 1–4, one each. In BUSS mode a centred stem
smears across tracks — the symptom is "sent OUT 3, tracks 1 and 4 lit" (buss L
→ track 1, buss R → track 4), which looks like a patchbay fault but is only the
record-function switches. Confirmed on the MkIII: all four on DIRECT gives a
clean 1:1 print.

### Levels

Clarett outputs run at **+4 dBu**; the 424 expects **−10 dBV**. Start the 424's
TRIM low when printing and bring it up. Coming back, tape outs arrive at −10 dBV,
so expect to add gain on Clarett IN 3–6 — that is operating level, not a fault.

Print in song-length chunks. Tape speed drift accumulates over long passes.

Where a level reads: watch it wherever the signal goes *in*. Logic playback to
EXT 1 (A1/A2) reads on Logic's output meter and is confirmed by ear — EXT 1 is
off the mix bus, so it never reaches the SSL's main meter. Into the 424: the
424's own meters. Back into the Clarett (A9–A14): Logic's input meters. Sources
into the SSL (Bay B): the SSL.

### Focusrite Control

Every output carries its matching Logic playback channel and nothing else:

| Clarett output | Set to |
| --- | --- |
| Monitor / Line 1–2 | Playback 1–2 |
| Line 3–4 | Playback 3–4 |
| Line 5–6 | Playback 5–6 |
| Line 7–8 | Playback 7–8 |

**Never route an Analogue input to a line output.** That is what caused the June
feedback loop, when the SSL master came back out of outputs 5–6.

### SSL SiX — two modes

| Setting | Tracking (default) | Mix print |
| --- | --- | --- |
| EXT 1 (Logic) to mix bus | Off | On |
| EXT 1 in monitor matrix | On | Off — you hear it in the mix |
| EXT 2 (JV-1010) to mix bus | On | On, or off if the JV isn't in the song |
| Bus B in monitor matrix | On when tracking through the SSL | Off |
| Main mix in monitor matrix | On | On |

### SSL inputs — ST, EXT, and the mono channels

Three different things, easy to confuse:

- **CH1 / CH2** — the two mono channel strips (SSL's SuperAnalogue mic/line
  pres, full EQ and dynamics). "SuperAnalogue" is the circuit, not a routing
  label: you don't patch to "SuperAnalogue," you patch to CH1/CH2.
- **ST1 / ST2** — the two stereo line channels (ST = stereo). Normal channels
  in the mix; a stereo synth (Juno on ST1, VC-340 on ST2) plays through the
  console live.
- **EXT1 / EXT2** — the two external stereo returns, for monitoring. EXT1
  carries Logic and is held *off* the mix bus (the feedback guard); EXT2 (the
  JV-1010) does reach the mix.

That is why a hardware instrument is audible the instant you play it: it sits
on a normal channel (ST or a mono CH) that is in the mix, straight to your
monitoring. Logic is the exception — it comes in on EXT1, off the mix bus, fed
to you through the monitor matrix instead.

### Patchbay — two Neutrik NYS-SPP-L1, 48 columns

Map: `studio-patchbay.csv`.

**Naming when talking patches:** the owner reads the labels on the hardware, so
the **letter is the row** (A = upper jack, B = lower jack) and **top / bottom is
which bay** (top bay = interface, SSL, tape; bottom bay = instruments). This file
and the CSV use the letter for the bay instead. To translate: CSV `A8` bottom
jack = "B8 top bay" (Fostex in), CSV `B7` top jack = "A7 bottom bay" (JV-1010 L
out). Use the owner's names in instructions.

**Bay A is the spine:** Logic (Clarett) ⇄ SSL ⇄ 424 ⇄ effect sends, plus the SSL
channel and mix-bus inserts.
**Bay B is the sources:** the four bay instruments, the guitar chain, and the
effect returns.

**Top row = outputs. Bottom row = inputs.** Every column pairs a source with the
destination it should feed by default.

- **Half-normalled:** with nothing plugged in, top feeds bottom.
- **Plug into a top jack to take a copy** — the default keeps working.
- **Plug into a bottom jack to override** — your cable replaces the default.
- A column marked `(open)` has nothing on its bottom jack: its source goes
  somewhere only when you patch it.
- `B15`–`B24` are spare.

**Leave both bays at factory settings.** The NYS-SPP-L1 ships half-normalled with
the grey jack on the bottom row, which is what this layout wants everywhere.
Because they were bought used, check before racking: grey on the bottom is
correct; grey on top means a previous owner changed it — two screws, slide the
card out, flip it, reinsert, on the bench rather than with cable dressed in.

**A device is not "on" a row.** Its outputs are on top, its inputs on the bottom,
so most gear appears in both.

**Known dead point — `B3` (Juno L → SSL ST1 L).** Its top jack will not pass
signal. Confirmed it is the jack, not a cable or the gear: Juno L and R, SSL
CH1, and every cable all test good — only the path through B3 fails, and
cleaning the contacts did not revive it. Fix options: reflow its solder joint,
relocate the Juno pair to a spare point (`B15`/`B16`), or run the Juno **mono**
off its L/MONO out through a good point and skip B3 entirely.

The bays are balanced TRS; the 424's RCA→TS cables are unbalanced. That is fine —
a TS plug in a TRS jack shorts ring to sleeve, which is correct for an
unbalanced signal. Wire the 424's RCA tape outs with RCA→¼" TS, and the SSL's
XLR main outs with XLR→TRS.

### Common patches

| Task | Patch cables | How it works |
| --- | --- | --- |
| Write and jam | **None** | Hardware plays through the SSL; Logic is in your headphones via EXT 1 |
| Track a part raw | Instrument top (`B1`–`B8`) → Clarett IN bottom (`A11`–`A14`) | A copy, so you still hear it on the SSL. Dry and unprocessed |
| Track a part through the SSL | **None** | Press that channel's Mute. It leaves the main mix for Bus B → Clarett IN 7–8. Select Bus B in the monitor matrix to keep hearing it |
| Both versions of one take | Instrument top → `A11`/`A12` bottom, **plus** Mute | Raw and processed recorded at once; choose later |
| Guitar through the chain | `B10` top → `A13` bottom | RE-202 out (mono) into Clarett IN 5. Or skip the bay and use front inputs 1–2 |
| Print stems to tape | **None** | Send stems to Clarett outs 3–6; they land on 424 inputs 1–4 |
| Shape on the SSL before tape | `A3` top → `B1` bottom, then `A9` top → `A3` bottom | Stem 1 goes into SSL CH1 instead of the drums; mute CH1 and Bus B feeds 424 IN 1 |
| Hear the 424 on the SSL | `A15`/`A16` top → `B7`/`B8` bottom | 424 LINE OUT replaces the JV-1010 on EXT 2 |
| Capture tape | **None** | Pull any tracking cables from `A11`–`A14`. Tape outs land on Clarett IN 3–6 |
| Logic send to the Space Echo | `A7` top → `B9` bottom | Clarett OUT 7 still feeds the R-1000 too, but its return goes nowhere — harmless |
| Wet return back into Logic | `B10`–`B14` top → `A11`–`A14` bottom | Record the effect return on its own track |
| Outboard on a channel insert | `A19` top → effect in, effect out → `A19` bottom | Same with `A20` for CH2 |
| Effect or tape across the mix | `A21`/`A22` top → device in, device out → `A21`/`A22` bottom | Uses the SSL mix bus insert |
| Print the final mix | `A23`/`A24` top → `A11`/`A12` bottom | Switch EXT 1 to the mix bus first, record with input monitoring **off** |

### Two habits worth keeping

**Do not compress everything on the way in.** Two channel strips and one bus
compressor is the scarcest resource in the rack. Print clean, then insert the SSL
on the two or three parts that need it.

**Do not print everything to tape.** Running the whole arrangement through the
424 flattens the record. Pick the elements where the saturation is the point.

### Still to confirm

To verify before wiring:

- **SSL headphones** — do they follow the monitor matrix? The whole EXT 1 plan
  assumes yes.
- **SSL Bus B** — stereo out, and does a muted channel keep its EQ, dynamics and
  fader on the way there?
- **SSL inserts** — separate send and return jacks on CH1, CH2 and the mix bus?
  If not, drop `A19`–`A22`.
- **VC-340** — true stereo out, or one output? If mono, `B6` frees up and ST2
  pans centre.
  **Dec 2026:** the owner says the stereo pair isn't working. Run it **mono** from
  the left output. Not yet known whether the fault is ST2, a cable or the synth.
- **Yamaha R-1000** — mono or stereo input?
- **Alesis 12R** — spare channels confirmed: line 7/8 is free. The **SR-16** lives
  there with the RD-8; the synths and the R-8 go to the bay instead (too far for
  the 12R).
- **Patch bays** — grey normalling jacks on the bottom row. If they're on top,
  flip the card.

### Build order

Test after each step, with something playing the whole time.

1. Photograph every rear panel and the current patching
2. Power everything down; put all audio gear on one power strip
3. Wire the spine — `A1`/`A2` (Logic → SSL EXT 1) and `A9`/`A10` (Bus B →
   Clarett IN 7–8). Test for signal and hum
4. Wire Bay B instruments, `B1`–`B8`, and test each on the SSL
5. Wire the 424 — `A3`–`A6` and `A11`–`A14` — then run an eight-bar print and
   capture test
6. Wire effects and inserts — `A7`/`A8`, `A19`–`A24`, `B9`–`B14` — one at a time
7. Set Focusrite Control as in the table above
8. Label both ends of every cable and both bay strips, then photograph the
   finished state

## Instruments not wired in

In the bay: **Juno DS, VC-340, JV-1010** and the **RD-8** via the 12R. Everything
below sits too far away, and is patched in on demand — a long cable into a
**front bottom jack**, costing zero patchbay points. `B15`–`B24` are spare if any
of them move closer.

- **MS-20 Mini · MS-2000B · Minilogue · Akai Timbre Wolf** — shared stand across
  the room. **All run mono, one cable each, on the TOP row** (`B15`/`B16`/`B17`/`B18`): the
  MS-2000B is a synth printed mono (add width in the mix); the Minilogue, MS-20
  Mini and Timbre Wolf only have mono outs anyway. The MS-20's out is **3.5mm**,
  so it needs a 1/8"→1/4" cable
- **Roland R-8** — stored under the bed; **to deploy** on the far table with the
  synth stand. It's too far from the 12R to patch in there, so it takes its own
  **spare bay points** (`B21`/`B22`) on a long run like the far-stand synths and
  gets **manually patched to a free SSL input** when used — no normalled channel,
  so it's a per-session patch, not automatic the way the 12R drums are.
- **Nektar Impact LX25** (MIDI controller) — USB MIDI to the Mac, so **no
  patchbay point needed**; it just needs a physical home. Plan: an under-desk
  slide-out tray so it deploys for note entry and transport, then tucks away
- **Guitar and bass** — straight into the Clarett's **front** inputs 1–2, which
  are deliberately kept free for exactly this
- **Multi-FX pedalboard** — a floor unit, so it belongs on the floor. Patch it
  in when wanted; it has not earned a permanent point. Brand unresolved:
  `studio.html` records a **BOSS** multi-FX pedalboard, the owner recalls a
  **Korg**. Possibly two units, possibly one misremembered.

Leave two or three long cables permanently run from the stand to near the bay,
coiled with free ends, rather than dragging one across the floor each session.
The **12R has a spare channel pair** (line 7/8 confirmed free): the **SR-16** is
**installed and tested** there in **stereo** ✅ (drum machine → stereo, same as the
R-8), running **long cables to reach the 12R** → line 7/8 (¼"), with the **RD-8**
on individual outs.
The 12R sums the drums and sends one stereo pair to the SSL (`B1`/`B2` → CH1/CH2),
so the SR-16 spends **zero** patchbay points. The **R-8** sits too far from the
12R, so it goes to the bay with the synths instead of the submixer.

> **Status — fully deployed and tested (Dec 2026).** Every instrument is patched,
> the drums sum through the 12R, the far stand is on Bay B, the RE-202 external
> loop and MIDI clocking are confirmed. The room is a finished, playable instrument.

The **far-stand gear** needs long cables to the bay. **Rule: synths go mono, drum
machines go stereo** — a synth's stereo is just an onboard effect you can
re-create (better) in the mix, but a drum machine's L/R is the real panned kit.
So the runs are: **MS-2000B** (mono, `B15`), **Minilogue** (mono, `B16`),
**MS-20 Mini** (mono, `B17`), **Akai Timbre Wolf** (mono, `B18`), and the **R-8**
(stereo, `B21`/`B22`) — **six ¼" TRS runs** (23–25 ft proved generous; 15–20 ft is
plenty for the remaining ones). **Every output goes on the TOP row (A = source);
the bottom row (B) is the SSL-input row** — so a far synth's output lands on the
top jack of its column. `B19`/`B20` stay free. None are normalled to an SSL
channel, so each is **manually patched
to a free SSL/Clarett input** when wanted. Keep them tight along the baseboard and
clear of power; a DI box fixes any hum on an unbalanced run.

**Exception — the MS-20 Mini's output is 3.5mm (1/8") mono**, so it needs a
**1/8" TS → 1/4" TS** cable, not a standard ¼" one.

**Cable ordered:** 8× **Cable Matters Premium Braided Balanced ¼" TRS, 25 ft**
(gold-plated, OFC), ~$24/ea, Amazon-fulfilled. Test each one on arrival —
plug-wiggle under a seated connector, not just a continuity beep — so any dud
goes back inside the return window instead of surfacing mid-session. These cover
everything with ¼" outs — MS-2000B, Minilogue, Timbre Wolf, R-8 (×2) and the
SR-16→12R pair (×2) = **7 used, 1 spare**. The **MS-20 Mini is the exception** (3.5mm
out → separate 1/8"→1/4" cable).

### Using the RE-202 as an external effect from Logic

The RE-202's input (`B9`) is **normalled to the guitar chain**, so by default it
only echoes the guitar. To drive it from Logic you **patch a Clarett output into
`B9` bottom** — that breaks the guitar normal and feeds the Space Echo from the
DAW instead. Any output works; the point is you *have* to patch it, because
nothing is normalled from Logic to the RE-202.

**Which output:**
- **Dedicated (the plan): Clarett OUT 9.** Only OUT 1–8 are on the bay
  (`A1`–`A8`) — **OUT 9/10 are not wired to the bay at all**; they're spare
  outputs on the back of the Clarett (on the 8Pre, line outs 3–10 ride a DB25
  breakout, so OUT 9 is likely a free tail already hanging off that snake). Bay A
  is full, so run **OUT 9 to the rear-top of a spare Bay B point (`B23`/`B24`)**
  once; it then appears at that point's front-top jack and you patch it → `B9`
  bottom. One-time job, then it's a standing RE-202 send that never steals another
  effect's output.
- **Quick, today: Clarett OUT 7** (`A7` top → `B9` bottom). Works immediately —
  OUT 7 is already on the bay — but OUT 7 is the R-1000 reverb send, so while
  patched it feeds the RE-202 instead. Fine when the R-1000 is idle.

**In Logic — treat it like any send effect:**
1. Make an Aux/bus and insert the **I/O plugin** (Audio FX → Utility → I/O).
2. Set the plugin's **Output = the Clarett output** you patched (9, or 7 for now)
   and its **Input = the Clarett inputs where the wet returns** (below). Hit
   **Ping** so Logic latency-compensates the round trip.
3. Send tracks to that Aux like a reverb. **Both the send and the return are
   mono** — one jack each (`B9` in, `B10` out); the RE-202 is run mono here.

**The wet return:** the RE-202 is run **mono**, so its OUT is on `B10` only.
Patch **`B10` top → `A13` bottom** (Clarett IN 5) so the echo comes back into
Logic and the I/O plugin, where you record or print it. (`B11` is unused.)

Full loop: **Logic bus → Clarett OUT 9 → bay → `B9` (RE-202 in) → RE-202 →
`B10` → Clarett IN 5 → Logic.**

✅ **Confirmed working** via the quick OUT 7 method (`A7`→`B9` send, `B10`→`A13`
return, Logic Input 5). Verified with the I/O plugin's Ping and by ear. Still
worth wiring OUT 9 permanently so it stops borrowing the R-1000's send.

## Open discrepancies with `studio.html`

Flagged rather than silently reconciled — the site page and the owner's core-rig
list disagree, and both may be right (the list is "core", not exhaustive):

- ~~MS-20 Mini vs MS-2000B~~ — **resolved: both are owned.** They share a stand
  with the Minilogue: MS-20 Mini on top, MS-2000B in the middle, Minilogue below.
  The core list was a subset, not a correction.
- `studio.html` lists **Fostex 3510**; the core list says **Fostex 3180**.
  Unresolved.
- Present on `studio.html`, absent from the core list: Roland Juno DS, Akai
  Timbre Wolf, Alesis SR-16, Jolana Tornado, Denon Prime GO+, 2× Boss DD-7, Boss
  multi-FX board, KVLT Drums, Melodyne.
- Present in the core list, historically absent from `studio.html`: Mac mini,
  Fender Jazz Bass, DT 770 PRO, patchbay size, cassette stock.
