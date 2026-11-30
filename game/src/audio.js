// Synthesized sound: every effect is built from oscillators and filtered
// noise, so the game ships no audio files and loads nothing over the network.
// The context only starts on the first key press (browsers demand a gesture);
// until then every call is a silent no-op, which also keeps screenshots quiet.
export function createAudio() {
  let ctx = null;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const audio = ensure();
    if (audio === null) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  function noise(duration, volume, lowpass) {
    const audio = ensure();
    if (audio === null) return;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = audio.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }

  /** A music loop: a low bass line with a hat tick, one bar at a time. */
  const BASS_LINE = [55, 0, 55, 65.4, 55, 0, 49, 58.3];
  function playMusicStep() {
    const audio = ensure();
    if (audio === null) return;
    const note = BASS_LINE[musicStep % BASS_LINE.length];
    if (note > 0) tone(note, 0.22, 'triangle', 0.16);
    if (musicStep % 2 === 0) noise(0.03, 0.05, 6000);
    musicStep += 1;
  }

  return {
    /** Call on the first key press: wakes the context and starts the music. */
    unlock() {
      const audio = ensure();
      if (audio === null) return;
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      if (musicTimer === null) musicTimer = window.setInterval(playMusicStep, 240);
    },
    punch() {
      noise(0.09, 0.5, 900);
      tone(160, 0.1, 'sine', 0.5, 60);
    },
    heavy() {
      noise(0.16, 0.65, 700);
      tone(120, 0.18, 'sine', 0.6, 40);
    },
    block() {
      tone(1400, 0.06, 'square', 0.12, 900);
      noise(0.05, 0.2, 4000);
    },
    special() {
      tone(300, 0.3, 'sawtooth', 0.25, 900);
      noise(0.25, 0.25, 2500);
    },
    ko() {
      tone(400, 0.7, 'sawtooth', 0.35, 60);
      noise(0.5, 0.4, 500);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.3);
      tone(1320, 0.4, 'sine', 0.15);
    },
  };
}
