window.MS = window.MS || {};

MS.exporter = (() => {
  const CANDIDATES = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4' },
    { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4', label: 'MP4' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' }
  ];

  let activeRecorder = null;
  let cancelFlag = false;

  function isSupported() {
    return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }

  function detectFormat() {
    if (!isSupported()) {
      return { supported: false, mime: '', ext: '', label: 'غير مدعوم' };
    }
    for (const c of CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(c.mime)) {
          return { supported: true, ...c };
        }
      } catch {}
    }
    return { supported: true, mime: '', ext: 'webm', label: 'WebM' };
  }

  async function exportVideo({ canvas, state, fps = 30, onProgress = () => {} }) {
    if (!isSupported()) {
      throw new Error('المتصفح لا يدعم تسجيل الفيديو مباشرة. جرّب Chrome أو Safari حديث على الموبايل.');
    }

    const totalDuration = Math.max(1, MS.scenes.getTotalDuration(state.scenes));
    const format = detectFormat();
    const ctx = canvas.getContext('2d');
    const hasAudio = MS.audio.hasAudio();

    if (hasAudio) {
      MS.audio.ensureContext();
      await MS.audio.resume();
    }

    // Build combined Canvas + Web Audio stream
    const videoStream = canvas.captureStream(fps);
    const combinedTracks = [...videoStream.getVideoTracks()];
    if (hasAudio) {
      const audioTracks = MS.audio.getMediaStreamTracks();
      audioTracks.forEach((track) => combinedTracks.push(track));
    }
    const stream = new MediaStream(combinedTracks);

    const options = {
      videoBitsPerSecond: 4_500_000,
      audioBitsPerSecond: 128_000
    };
    if (format.mime) {
      options.mimeType = format.mime;
    }

    let recorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      recorder = format.mime
        ? new MediaRecorder(stream, { mimeType: format.mime })
        : new MediaRecorder(stream);
    }

    activeRecorder = recorder;
    cancelFlag = false;
    const chunks = [];

    return new Promise((resolve, reject) => {
      let rafId = 0;
      let stopped = false;

      const cleanup = () => {
        if (rafId) cancelAnimationFrame(rafId);
        MS.audio.stop();
        videoStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        activeRecorder = null;
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onerror = (ev) => {
        if (stopped) return;
        stopped = true;
        cleanup();
        reject(new Error(ev?.error?.message || 'حدث خطأ أثناء تسجيل الفيديو.'));
      };

      recorder.onstop = () => {
        if (stopped) return;
        stopped = true;
        cleanup();

        if (cancelFlag) {
          reject(new Error('CANCELLED'));
          return;
        }

        const finalMime = recorder.mimeType || format.mime || (format.ext === 'mp4' ? 'video/mp4' : 'video/webm');
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 1024) {
          reject(new Error('لم يتم التقاط بيانات فيديو كافية. حاول مرة أخرى مع إبقاء الصفحة مفتوحة.'));
          return;
        }

        const fileName = `motion-studio-${Date.now().toString().slice(-6)}.${ext}`;
        resolve({
          blob,
          url: URL.createObjectURL(blob),
          mime: finalMime,
          ext,
          label: ext.toUpperCase(),
          size: blob.size,
          duration: totalDuration,
          fileName
        });
      };

      // Render exact frame 0 before starting recorder
      MS.engine.renderFrame(ctx, state, 0, 0, null);
      recorder.start(250);

      if (hasAudio) {
        MS.audio.start(0, totalDuration, true);
      }

      const startMs = performance.now();

      const tick = (nowMs) => {
        if (stopped) return;
        if (cancelFlag) {
          try { recorder.stop(); } catch {}
          return;
        }

        const elapsed = (nowMs - startMs) / 1000;
        const clamped = Math.min(elapsed, totalDuration);
        const level = hasAudio ? MS.audio.getLevel() : 0;
        const spectrum = hasAudio ? MS.audio.getSpectrum(18) : null;

        MS.engine.renderFrame(ctx, state, clamped, level, spectrum);

        const active = MS.scenes.getSceneAtTime(state.scenes, clamped);
        onProgress({
          elapsed: clamped,
          total: totalDuration,
          percent: MS.utils.clamp((clamped / totalDuration) * 100, 0, 100),
          sceneIndex: active.index + 1,
          sceneCount: state.scenes.length
        });

        if (elapsed >= totalDuration + 0.08) {
          try { recorder.stop(); } catch {}
          return;
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    });
  }

  function cancel() {
    cancelFlag = true;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      try { activeRecorder.stop(); } catch {}
    }
  }

  return {
    isSupported,
    detectFormat,
    exportVideo,
    cancel
  };
})();
