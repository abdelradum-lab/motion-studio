window.MS = window.MS || {};

MS.audio = (() => {
  let ctx = null;
  let buffer = null;
  let source = null;
  let gainNode = null;
  let analyser = null;
  let mediaDest = null;
  let freqData = null;

  let fileName = '';
  let fileSize = 0;
  let volume = 0.9;
  let muted = false;
  let isPlaying = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('المتصفح لا يدعم معالجة الصوت (Web Audio API).');
      }
      ctx = new AudioCtx();
      gainNode = ctx.createGain();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      mediaDest = ctx.createMediaStreamDestination();

      gainNode.gain.value = muted ? 0 : volume;
      gainNode.connect(analyser);
      analyser.connect(ctx.destination);
      gainNode.connect(mediaDest);
    }
    return ctx;
  }

  async function resume() {
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore autoplay rejection until next user gesture
      }
    }
  }

  async function loadFile(file) {
    const audioCtx = ensureContext();
    await resume();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    stop();
    buffer = decoded;
    fileName = file.name || 'ملف صوتي';
    fileSize = file.size || 0;
    return {
      name: fileName,
      size: fileSize,
      duration: decoded.duration
    };
  }

  function clear() {
    stop();
    buffer = null;
    fileName = '';
    fileSize = 0;
  }

  function start(offsetSeconds = 0, durationLimit = null, forExport = false) {
    stop();
    if (!buffer) return;
    const audioCtx = ensureContext();
    resume();

    const safeOffset = Math.max(0, Math.min(offsetSeconds, Math.max(0, buffer.duration - 0.05)));
    if (offsetSeconds >= buffer.duration) return;

    source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(gainNode);

    const remaining = buffer.duration - safeOffset;
    const playLen = durationLimit != null ? Math.min(remaining, Math.max(0.05, durationLimit)) : remaining;

    const now = audioCtx.currentTime;
    const targetGain = (!forExport && muted) ? 0 : volume;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(targetGain, now);

    // Subtle fade-out over the last 0.45s when exporting
    if (forExport && playLen > 0.8) {
      gainNode.gain.setValueAtTime(targetGain, now + playLen - 0.45);
      gainNode.gain.linearRampToValueAtTime(0.001, now + playLen);
    }

    source.onended = () => {
      isPlaying = false;
    };
    source.start(now, safeOffset, playLen);
    isPlaying = true;
  }

  function stop() {
    if (source) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
      source = null;
    }
    isPlaying = false;
  }

  function setVolume(v) {
    volume = MS.utils.clamp(Number(v), 0, 1);
    if (gainNode && ctx) {
      gainNode.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (gainNode && ctx) {
      gainNode.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
    }
  }

  function getLevel() {
    if (!analyser || !freqData || !isPlaying) return 0;
    analyser.getByteFrequencyData(freqData);
    let sum = 0;
    const bins = Math.min(20, freqData.length);
    for (let i = 0; i < bins; i++) sum += freqData[i];
    return sum / (bins * 255);
  }

  function getSpectrum(count = 16) {
    const out = new Array(count).fill(0);
    if (!analyser || !freqData || !isPlaying) return out;
    analyser.getByteFrequencyData(freqData);
    const step = Math.max(1, Math.floor(freqData.length / count));
    for (let i = 0; i < count; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) {
        sum += freqData[i * step + j] || 0;
      }
      out[i] = sum / (step * 255);
    }
    return out;
  }

  function getMediaStreamTracks() {
    if (!buffer) return [];
    ensureContext();
    return mediaDest ? mediaDest.stream.getAudioTracks() : [];
  }

  function hasAudio() {
    return Boolean(buffer);
  }

  function getMeta() {
    return {
      loaded: Boolean(buffer),
      name: fileName,
      size: fileSize,
      duration: buffer ? buffer.duration : 0,
      volume,
      muted
    };
  }

  return {
    ensureContext,
    resume,
    loadFile,
    clear,
    start,
    stop,
    setVolume,
    setMuted,
    getLevel,
    getSpectrum,
    getMediaStreamTracks,
    hasAudio,
    getMeta
  };
})();
