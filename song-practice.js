// Consume a single tab-local handoff. Never include the audio or title.
function takeSongPractice() {
  if (location.hash !== '#practice') return null;
  try {
    const data = JSON.parse(sessionStorage.getItem('mt-practice'));
    sessionStorage.removeItem('mt-practice');
    const validPc = pc => Number.isInteger(pc) && pc >= 0 && pc < 12;
    if (!Array.isArray(data?.chords) || !data.chords.length || data.chords.length > 16 ||
        !data.chords.every(c => validPc(c.pc) &&
          ['maj','min','dim','aug','maj7','min7','dom7','m7b5'].includes(c.q))) return null;
    if (!validPc(data.key?.pc)) data.key = null;
    return data;
  } catch (_) { return null; }
}
