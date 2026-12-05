let sound = false;

// Eight bars each, in MIDI note numbers. Melody rests are written as null.
const studyMusic = {
  beat: .44,
  chords: [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 62],
    [48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 59]],
  melody: [[72, null, 76, 74, 71, null, 67, null], [72, 71, 69, null, 64, null, 67, null],
    [69, null, 72, 74, 76, null, 72, null], [74, 72, 71, null, 69, null, 67, null],
    [72, null, 76, 79, 76, null, 74, null], [72, 71, 69, null, 72, null, 76, null],
    [77, null, 76, 72, 69, null, 67, null], [69, 71, 74, null, 71, null, 67, null]]
};
const birthdayMusic = {
  beat: .37,
  chords: [[53, 60, 64, 69], [55, 62, 67, 71], [52, 59, 64, 67], [57, 64, 67, 72],
    [53, 60, 65, 69], [55, 62, 67, 71], [48, 55, 60, 64], [48, 55, 59, 64]],
  melody: [[72, 76, 77, null, 76, 72, 69, null], [74, 76, 79, null, 76, 74, 71, null],
    [72, null, 71, 67, 71, 72, 76, null], [79, 76, 72, null, 69, 72, 76, null],
    [77, 79, 81, null, 79, 77, 76, null], [74, 76, 79, null, 81, 79, 74, null],
    [76, null, 72, 74, 76, 79, 84, null], [83, 79, 76, null, 74, 72, 71, null]]
};
let audio;
let audioBus;
let musicTimer;
let musicTick = 0;
let nextNoteAt = 0;

function playNote(note, when, length, level, type = 'triangle') {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
  envelope.gain.setValueAtTime(.0001, when);
  envelope.gain.exponentialRampToValueAtTime(level, when + .016);
  envelope.gain.exponentialRampToValueAtTime(.0001, when + length);
  oscillator.connect(envelope).connect(audioBus);
  oscillator.start(when);
  oscillator.stop(when + length);
}

function scheduleMusic() {
  if (tiktokTake || audio.state !== 'running') return;
  const song = missions[idx]?.room === 'party' ? birthdayMusic : studyMusic;
  if (nextNoteAt < audio.currentTime) nextNoteAt = audio.currentTime + .04;
  while (nextNoteAt < audio.currentTime + .18) {
    const bar = Math.floor(musicTick / 8) % song.chords.length;
    const eighth = musicTick % 8;
    const chord = song.chords[bar];
    const melody = song.melody[bar][eighth];
    if (eighth === 0 || eighth === 4) playNote(chord[0] - 12, nextNoteAt, song.beat * 1.7, .17, 'sine');
    if (eighth % 2 === 0) playNote(chord[eighth / 2], nextNoteAt, song.beat * 1.3, .11, 'sine');
    if (melody !== null) playNote(melody, nextNoteAt, song.beat * 1.2, .12);
    nextNoteAt += song.beat / 2;
    musicTick++;
  }
}

function stopSound() {
  clearInterval(musicTimer);
  if (audioBus) audioBus.gain.setTargetAtTime(0, audio.currentTime, .025);
}

async function applySoundPreference() {
  const button = $('sound');
  try {
    if (sound) {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        audioBus = audio.createGain();
        audioBus.gain.value = 0;
        audioBus.connect(audio.destination);
      }
      await audio.resume();
      if (!sound || !active) return;
      audioBus.gain.setTargetAtTime(.40, audio.currentTime, .045);
      clearInterval(musicTimer);
      musicTimer = setInterval(scheduleMusic, 65);
      scheduleMusic();
      playTikTokCue();
    } else stopSound();
  } catch {
    sound = false;
    stopSound();
  }
  button.textContent = sound ? 'Sound on' : 'Sound off';
  button.setAttribute('aria-pressed', sound);
}

function beep() {
  if (sound && audio?.state === 'running') playNote(76, audio.currentTime, .12, .025, 'sine');
}

const tiktokCues = [
  { chords: [48, 45, 41, 43], melody: [67, 72, 76, 74, 72, 69, 72, 76, 77, 76, 72, 69, 74, 71, 67, 72] },
  { chords: [50, 46, 53, 48], melody: [74, 69, 72, 69, 70, 74, 77, 74, 77, 81, 79, 77, 76, 79, 72, 76] }
];

function playTikTokCue() {
  if (!tiktokTake || tiktokTake.audioStarted || !sound || audio?.state !== 'running') return;
  tiktokTake.audioStarted = true;
  const cue = tiktokCues[tiktokTake.choice];
  const elapsed = (performance.now() - tiktokTake.started) / 1000;
  const beginning = audio.currentTime - elapsed;
  const beat = .30;
  for (const [index, note] of cue.melody.entries()) {
    const time = index * beat;
    if (time + .045 < elapsed) continue;
    const when = Math.max(audio.currentTime + .002, beginning + time);
    const length = index === cue.melody.length - 1 ? recordingDuration / 1000 - time : .25;
    playNote(note, when, length, .15, 'triangle');
    if (index % 2 === 0) playNote(cue.chords[Math.floor(index / 4)], when, .45, .14, 'sine');
  }
}
