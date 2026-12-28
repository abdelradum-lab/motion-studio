(() => {
  const DRAFT_KEY = 'ms_draft_v1';

  const SAMPLE_SCRIPTS = {
    ai: [
      'كيف يغيّر الذكاء الاصطناعي طريقة عملنا؟\nأدوات ذكية تنجز ساعات من العمل في دقائق.',
      'صناعة المحتوى أصبحت أسرع\nاكتب الفكرة ودع التقنية تساعدك في الترتيب والإخراج.',
      'وفر وقتك للقرارات المهمة\nالأتمتة الذكية تحررك من المهام المتكررة اليومية.',
      'ابدأ اليوم بخطوة بسيطة\nتعلّم أداة واحدة يوميًا واصنع فرقًا حقيقيًا في مشروعك.'
    ].join('\n\n'),
    marketing: [
      'أول 3 ثوانٍ تحسم كل شيء\nابدأ بسؤال قوي أو حقيقة غير متوقعة لجذب المشاهد.',
      'اعرض الحل لا المميزات فقط\nالعميل يريد معرفة كيف ستحسّن حياته أو عمله.',
      'الكابشن الواضح يضاعف المشاهدة\nمعظم الناس يشاهدون الفيديوهات القصيرة بدون صوت.',
      'اختم بدعوة واضحة للفعل\nاطلب المتابعة أو تجربة المنتج بخطوة واحدة مباشرة.'
    ].join('\n\n'),
    productivity: [
      'كيف تنجز ضعف المهام بدون إرهاق؟\nالسر في التركيز الذكي وليس عدد ساعات العمل.',
      'قاعدة الأولويات الثلاث\nاختر 3 مهام حاسمة فقط في بداية كل يوم.',
      'قسّم وقتك لفترات قصيرة\n25 دقيقة تركيز عميق تليها 5 دقائق راحة.',
      'راجع تقدمك قبل نهاية اليوم\nكل خطوة صغيرة منتظمة تصنع نجاحًا كبيرًا.'
    ].join('\n\n')
  };

  // State
  const state = {
    scenes: [],
    selectedIndex: 0,
    theme: 'cyan',
    brandTag: '',
    currentTime: 0,
    isPlaying: false,
    isExporting: false,
    activeEditorTab: 'script',
    activeMobView: 'preview',
    lastExport: null,
    deferredInstallPrompt: null
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  let canvas, ctx;
  let rafId = 0;
  let lastFrameMs = 0;
  let toastTimer = null;

  function showToast(msg, isError = false, duration = 3200) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('error', isError);
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, duration);
  }

  function saveDraft() {
    MS.utils.safeSetStorage(DRAFT_KEY, {
      theme: state.theme,
      brandTag: state.brandTag,
      scenes: MS.scenes.serializeForStorage(state.scenes)
    });
  }

  function loadDraft() {
    const saved = MS.utils.safeGetStorage(DRAFT_KEY, null);
    if (saved && Array.isArray(saved.scenes) && saved.scenes.length) {
      state.theme = MS.engine.THEMES[saved.theme] ? saved.theme : 'cyan';
      state.brandTag = String(saved.brandTag || '');
      state.scenes = saved.scenes.map((s) => MS.scenes.createScene(s));
    } else {
      state.scenes = MS.scenes.getDefaultScenes();
      state.theme = 'cyan';
      state.brandTag = '';
    }
    state.selectedIndex = 0;
  }

  function getTotalDuration() {
    return Math.max(0.5, MS.scenes.getTotalDuration(state.scenes));
  }

  function getSceneStartTime(index) {
    let t = 0;
    for (let i = 0; i < index && i < state.scenes.length; i++) {
      t += Math.max(1, Number(state.scenes[i].duration) || 4);
    }
    return t;
  }

  function renderCurrentFrame() {
    if (!ctx) return;
    const level = state.isPlaying ? MS.audio.getLevel() : 0;
    const spectrum = state.isPlaying ? MS.audio.getSpectrum(18) : null;
    MS.engine.renderFrame(ctx, state, state.currentTime, level, spectrum);
    updatePlayerReadout();
  }

  function updatePlayerReadout() {
    const total = getTotalDuration();
    const clamped = MS.utils.clamp(state.currentTime, 0, total);
    const slider = $('timeline-slider');
    if (slider) {
      slider.max = total.toFixed(2);
      if (document.activeElement !== slider) {
        slider.value = clamped.toFixed(2);
      }
    }
    const curEl = $('time-current');
    const totEl = $('time-total');
    if (curEl) curEl.textContent = MS.utils.formatTime(clamped);
    if (totEl) totEl.textContent = MS.utils.formatTime(total);

    const active = MS.scenes.getSceneAtTime(state.scenes, clamped);
    const chip = $('active-scene-chip');
    if (chip) chip.textContent = `مشهد ${active.index + 1} / ${state.scenes.length}`;

    // Highlight active strip segment
    const segs = document.querySelectorAll('.strip-seg');
    segs.forEach((seg, idx) => {
      seg.classList.toggle('active', idx === active.index);
    });
  }

  function setPlaying(shouldPlay) {
    if (state.isExporting) return;
    if (!state.scenes.length) return;

    if (shouldPlay) {
      const total = getTotalDuration();
      if (state.currentTime >= total - 0.05) {
        state.currentTime = 0;
      }
      state.isPlaying = true;
      lastFrameMs = performance.now();
      if (MS.audio.hasAudio()) {
        MS.audio.start(state.currentTime, total - state.currentTime, false);
      }
      $('play-icon').classList.add('hidden');
      $('pause-icon').classList.remove('hidden');
      $('btn-play').setAttribute('aria-label', 'إيقاف مؤقت');
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    } else {
      state.isPlaying = false;
      cancelAnimationFrame(rafId);
      MS.audio.stop();
      $('play-icon').classList.remove('hidden');
      $('pause-icon').classList.add('hidden');
      $('btn-play').setAttribute('aria-label', 'تشغيل');
      renderCurrentFrame();
    }
  }

  function loop(nowMs) {
    if (!state.isPlaying || state.isExporting) return;
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const total = getTotalDuration();
    state.currentTime += dt;

    if (state.currentTime >= total) {
      state.currentTime = 0;
      setPlaying(false);
      // Keep final frame visible? Reset cleanly to 0 for crisp thumbnail!
      renderCurrentFrame();
      return;
    }

    renderCurrentFrame();
    rafId = requestAnimationFrame(loop);
  }

  function seekTo(timeSec) {
    const total = getTotalDuration();
    state.currentTime = MS.utils.clamp(Number(timeSec) || 0, 0, total);
    if (state.isPlaying && MS.audio.hasAudio()) {
      MS.audio.start(state.currentTime, total - state.currentTime, false);
    }
    renderCurrentFrame();
  }

  // Tabs & Navigation
  function switchEditorTab(tab) {
    state.activeEditorTab = tab;
    document.querySelectorAll('.desk-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.panel !== tab);
    });
    if (tab === 'export') updateExportSummary();
  }

  function switchMobileView(view) {
    state.activeMobView = view;
    document.body.dataset.mobView = view;
    document.querySelectorAll('.mob-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mobTab === view);
    });
    if (view !== 'preview') {
      switchEditorTab(view);
    } else {
      renderCurrentFrame();
    }
  }

  // Populate static selects & pickers
  function initPickers() {
    const camSel = $('ed-camera');
    camSel.innerHTML = MS.scenes.CAMERA_PRESETS
      .map((c) => `<option value="${c.id}">${c.label}</option>`)
      .join('');

    const iconPicker = $('icon-picker');
    iconPicker.innerHTML = MS.icons.CATALOG
      .map((i) => `<button type="button" class="icon-option" data-icon="${i.id}">${i.label}</button>`)
      .join('');
    iconPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.icon-option');
      if (!btn) return;
      const scene = state.scenes[state.selectedIndex];
      if (!scene) return;
      scene.icon = btn.dataset.icon;
      syncIconPickerUI(scene.icon);
      saveDraft();
      renderCurrentFrame();
    });
  }

  function syncIconPickerUI(activeIcon) {
    document.querySelectorAll('.icon-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.icon === activeIcon);
    });
  }

  function renderSceneStrip() {
    const strip = $('scene-strip');
    if (!strip) return;
    const total = getTotalDuration();
    strip.innerHTML = '';
    state.scenes.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'strip-seg';
      btn.style.flexGrow = String(Math.max(1, Number(sc.duration) || 4));
      btn.title = `المشهد ${idx + 1}: ${sc.title}`;
      btn.setAttribute('aria-label', `الانتقال إلى المشهد ${idx + 1}`);
      btn.addEventListener('click', () => {
        state.selectedIndex = idx;
        renderSceneList();
        populateSceneEditor();
        // Jump slightly into the scene (0.6s) so entrance animation is already crisp on pause
        const jump = getSceneStartTime(idx) + (state.isPlaying ? 0 : Math.min(0.65, sc.duration * 0.35));
        seekTo(jump);
      });
      strip.appendChild(btn);
    });
    updatePlayerReadout();
    updateExportSummary();
  }

  function renderSceneList() {
    const list = $('scene-list');
    if (!list) return;
    const total = getTotalDuration();
    $('scenes-count-badge').textContent = String(state.scenes.length);
    $('total-duration-label').textContent = `${total.toFixed(1)} ثانية`;

    list.innerHTML = '';
    state.scenes.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `scene-item${idx === state.selectedIndex ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="scene-num">${idx + 1}</span>
        <span class="scene-item-body">
          <span class="scene-item-title">${MS.utils.escapeHtml(sc.title || 'بدون عنوان')}</span>
          <span class="scene-item-meta">${Number(sc.duration).toFixed(1)} ثانية${sc.imageEl ? ' · صورة' : ''}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        state.selectedIndex = idx;
        renderSceneList();
        populateSceneEditor();
        const jump = getSceneStartTime(idx) + Math.min(0.65, sc.duration * 0.35);
        seekTo(jump);
      });
      list.appendChild(btn);
    });
    renderSceneStrip();
  }

  function populateSceneEditor() {
    const sc = state.scenes[state.selectedIndex];
    const editor = $('scene-editor');
    if (!sc) {
      editor.classList.add('hidden');
      return;
    }
    editor.classList.remove('hidden');
    $('editor-scene-title').textContent = `تعديل المشهد ${state.selectedIndex + 1}`;
    $('ed-badge').value = sc.badge || '';
    $('ed-camera').value = sc.camera || 'dolly';
    $('ed-title').value = sc.title || '';
    $('ed-subtitle').value = sc.subtitle || '';
    $('ed-caption').value = sc.caption || '';
    $('ed-duration').value = String(sc.duration || 4);
    $('ed-duration-val').textContent = Number(sc.duration || 4).toFixed(1);
    $('ed-image-mode').value = sc.imageMode || 'card';
    syncIconPickerUI(sc.icon || 'sparkles');

    const imgPreview = $('ed-image-preview');
    const clearBtn = $('btn-clear-image');
    if (sc.imageDataUrl) {
      imgPreview.innerHTML = `<img src="${sc.imageDataUrl}" alt="معاينة صورة المشهد">`;
      imgPreview.classList.remove('hidden');
      clearBtn.classList.remove('hidden');
    } else {
      imgPreview.innerHTML = '';
      imgPreview.classList.add('hidden');
      clearBtn.classList.add('hidden');
    }

    $('btn-scene-up').disabled = state.selectedIndex === 0;
    $('btn-scene-down').disabled = state.selectedIndex >= state.scenes.length - 1;
    $('btn-scene-del').disabled = state.scenes.length <= 1;
  }

  function updateSelectedSceneField(key, value, previewJump = false) {
    const sc = state.scenes[state.selectedIndex];
    if (!sc) return;
    sc[key] = value;
    saveDraft();
    renderSceneList();
    if (previewJump && !state.isPlaying) {
      state.currentTime = getSceneStartTime(state.selectedIndex) + Math.min(0.65, sc.duration * 0.35);
    }
    renderCurrentFrame();
  }

  // Gemini UI state
  function syncGeminiUI() {
    const key = MS.gemini.getSavedKey();
    const remembered = MS.gemini.isRemembered();
    const chip = $('btn-gemini-modal');
    const chipLabel = $('gemini-chip-label');
    const inlineStatus = $('gemini-inline-status');
    const openKeyBtn = $('btn-open-key-inline');

    if (key) {
      chip.classList.add('connected');
      chipLabel.textContent = 'Gemini متصل';
      inlineStatus.textContent = remembered
        ? 'مفتاح Gemini محفوظ محليًا على جهازك فقط.'
        : 'مفتاح Gemini جاهز للجلسة الحالية فقط.';
      openKeyBtn.textContent = 'إدارة المفتاح';
    } else {
      chip.classList.remove('connected');
      chipLabel.textContent = 'مفتاح Gemini';
      inlineStatus.textContent = 'لا يوجد مفتاح محفوظ حاليًا — لا يتم وضع أي مفتاح في الكود.';
      openKeyBtn.textContent = 'إدخال المفتاح';
    }
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    if (id === 'gemini-modal') {
      $('gemini-key-input').value = MS.gemini.getSavedKey();
      $('gemini-model-input').value = MS.gemini.getModel();
      $('gemini-remember').checked = MS.gemini.isRemembered();
    }
    el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  // Audio UI sync
  function syncAudioUI() {
    const meta = MS.audio.getMeta();
    const badge = $('audio-status-badge');
    const metaBox = $('audio-meta-box');
    const controls = $('audio-controls');
    const btnText = $('audio-btn-text');

    if (meta.loaded) {
      badge.textContent = 'مضاف';
      badge.classList.add('ok');
      metaBox.classList.remove('hidden');
      controls.classList.remove('hidden');
      btnText.textContent = 'تغيير ملف الصوت';
      $('audio-file-name').textContent = meta.name;
      $('audio-file-details').textContent = `${MS.utils.formatClock(meta.duration)} · ${MS.utils.formatBytes(meta.size)}`;
    } else {
      badge.textContent = 'بدون صوت';
      badge.classList.remove('ok');
      metaBox.classList.add('hidden');
      controls.classList.add('hidden');
      btnText.textContent = 'رفع ملف صوت (MP3 / WAV / M4A)';
    }

    $('vol-on-icon').classList.toggle('hidden', meta.muted);
    $('vol-off-icon').classList.toggle('hidden', !meta.muted);
    updateExportSummary();
  }

  // Theme UI
  function syncThemeUI() {
    document.querySelectorAll('.theme-swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === state.theme);
    });
    $('brand-tag-input').value = state.brandTag;
  }

  // Export summary
  function updateExportSummary() {
    const fmt = MS.exporter.detectFormat();
    const total = getTotalDuration();
    $('export-format-label').textContent = fmt.supported ? fmt.label : 'غير مدعوم';
    $('export-duration-label').textContent = `${total.toFixed(1)} ثانية`;
    $('export-audio-label').textContent = MS.audio.hasAudio() ? 'مرفق بالصوت' : 'بدون صوت';

    const note = $('export-compat-note');
    if (!fmt.supported) {
      note.textContent = 'المتصفح الحالي لا يدعم التصدير المباشر. افتح التطبيق في Chrome أو Safari حديث.';
      $('btn-export-start').disabled = true;
    } else if (fmt.ext === 'mp4') {
      note.textContent = 'ممتاز! متصفحك يدعم التصدير بصيغة MP4 مباشرة مع الصوت لتشغيلها على أي موبايل.';
      $('btn-export-start').disabled = false;
    } else {
      note.textContent = 'متصفحك لا يدعم تسجيل MP4 مباشرة، لذلك سيتم التصدير بصيغة WebM عالية الجودة (مدعومة على أندرويد ومعظم التطبيقات). اترك الصفحة مفتوحة أثناء التسجيل.';
      $('btn-export-start').disabled = false;
    }
  }

  async function handleExportStart() {
    if (state.isExporting) return;
    if (!state.scenes.length) {
      showToast('أضف مشهدًا واحدًا على الأقل قبل التصدير.', true);
      return;
    }

    setPlaying(false);
    state.isExporting = true;
    $('export-overlay').classList.remove('hidden');
    $('export-progress-bar').style.width = '0%';
    $('export-progress-pct').textContent = '0%';

    try {
      const result = await MS.exporter.exportVideo({
        canvas,
        state,
        fps: 30,
        onProgress: ({ elapsed, total, percent, sceneIndex, sceneCount }) => {
          $('export-progress-bar').style.width = `${percent.toFixed(1)}%`;
          $('export-progress-pct').textContent = `${Math.round(percent)}%`;
          $('export-progress-scene').textContent = `المشهد ${sceneIndex} من ${sceneCount}`;
          $('export-progress-time').textContent = `${MS.utils.formatClock(elapsed)} / ${MS.utils.formatClock(total)}`;
        }
      });

      // Clean up old object URL
      if (state.lastExport?.url) {
        try { URL.revokeObjectURL(state.lastExport.url); } catch {}
      }
      state.lastExport = result;

      $('result-video').src = result.url;
      $('result-details').textContent = `${result.label} · ${MS.utils.formatBytes(result.size)}`;
      const dlBtn = $('btn-download-video');
      dlBtn.href = result.url;
      dlBtn.download = result.fileName;
      dlBtn.textContent = `تحميل الفيديو (${result.label})`;

      // Enable Web Share API button if browser supports sharing files
      const shareBtn = $('btn-share-video');
      let canShareFile = false;
      try {
        const testFile = new File([result.blob], result.fileName, { type: result.mime });
        canShareFile = Boolean(navigator.canShare && navigator.canShare({ files: [testFile] }));
      } catch {}
      shareBtn.classList.toggle('hidden', !canShareFile);

      $('export-result-card').classList.remove('hidden');
      showToast(`تم تجهيز الفيديو بصيغة ${result.label}!`);
    } catch (err) {
      if (err?.message === 'CANCELLED') {
        showToast('تم إلغاء التصدير.');
      } else {
        showToast(err?.message || 'حدث خطأ أثناء تصدير الفيديو.', true, 4500);
      }
    } finally {
      state.isExporting = false;
      $('export-overlay').classList.add('hidden');
      state.currentTime = 0;
      renderCurrentFrame();
    }
  }

  function bindEvents() {
    // Desktop tabs
    document.querySelectorAll('.desk-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchEditorTab(btn.dataset.tab));
    });

    // Mobile bottom nav
    document.querySelectorAll('.mob-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchMobileView(btn.dataset.mobTab));
    });

    // Play / Pause / Restart / Mute / Timeline
    const togglePlay = () => setPlaying(!state.isPlaying);
    $('btn-play').addEventListener('click', togglePlay);
    $('canvas-tap-toggle').addEventListener('click', togglePlay);
    $('btn-restart').addEventListener('click', () => {
      seekTo(0);
      setPlaying(true);
    });
    $('btn-mute').addEventListener('click', () => {
      const next = !MS.audio.getMeta().muted;
      MS.audio.setMuted(next);
      syncAudioUI();
    });
    $('timeline-slider').addEventListener('input', (e) => {
      seekTo(e.target.value);
    });

    // Sample script chips
    document.querySelectorAll('.sample-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const text = SAMPLE_SCRIPTS[chip.dataset.sample] || '';
        $('script-input').value = text;
        showToast('تم إدراج نموذج سكريبت — اضغط تقسيم تلقائي أو Gemini.');
      });
    });

    // Local split (no API key needed)
    $('btn-split-local').addEventListener('click', () => {
      const raw = $('script-input').value.trim();
      if (!raw) {
        showToast('اكتب موضوعًا أو سكريبت أولًا.', true);
        $('script-input').focus();
        return;
      }
      const nextScenes = MS.scenes.splitScriptLocally(raw, 4.0);
      if (!nextScenes.length) {
        showToast('تعذر استخراج مشاهد من النص. حاول كتابة جمل أو فقرات أوضح.', true);
        return;
      }
      setPlaying(false);
      state.scenes = nextScenes;
      state.selectedIndex = 0;
      state.currentTime = Math.min(0.65, nextScenes[0].duration * 0.35);
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      renderCurrentFrame();
      switchEditorTab('scenes');
      if (window.innerWidth <= 900) switchMobileView('scenes');
      showToast(`تم تقسيم السكريبت إلى ${nextScenes.length} مشاهد!`);
    });

    // Optional Gemini generation
    $('btn-generate-gemini').addEventListener('click', async () => {
      const raw = $('script-input').value.trim();
      if (!raw) {
        showToast('اكتب موضوع الفيديو أو السكريبت أولًا.', true);
        $('script-input').focus();
        return;
      }
      if (!MS.gemini.getSavedKey()) {
        openModal('gemini-modal');
        showToast('أدخل مفتاح Gemini الخاص بك أو استخدم التقسيم التلقائي بدون مفتاح.');
        return;
      }

      const btn = $('btn-generate-gemini');
      const prevHtml = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'جاري الكتابة والتقسيم بـ Gemini...';

      try {
        const scenes = await MS.gemini.generateScenes(raw, {
          sceneCount: Number($('ai-scene-count').value) || 4,
          tone: $('ai-tone').value
        });
        setPlaying(false);
        state.scenes = scenes;
        state.selectedIndex = 0;
        state.currentTime = Math.min(0.65, scenes[0].duration * 0.35);
        saveDraft();
        renderSceneList();
        populateSceneEditor();
        renderCurrentFrame();
        switchEditorTab('scenes');
        if (window.innerWidth <= 900) switchMobileView('scenes');
        showToast(`تم إنشاء ${scenes.length} مشاهد عبر Gemini!`);
      } catch (err) {
        showToast(err?.message || 'حدث خطأ أثناء الاتصال بـ Gemini.', true, 4800);
      } finally {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    });

    // Scene CRUD
    $('btn-add-scene').addEventListener('click', () => {
      const idx = state.scenes.length + 1;
      const newScene = MS.scenes.createScene({
        badge: `مشهد ${idx}`,
        title: 'فكرة جديدة تستحق المشاهدة',
        subtitle: 'اضغط هنا لتعديل العنوان والسطر الفرعي',
        caption: 'اكتب الكابشن المناسب لهذا المشهد ليظهر أسفل الفيديو',
        icon: MS.icons.CATALOG[idx % MS.icons.CATALOG.length].id,
        camera: MS.scenes.CAMERA_PRESETS[idx % MS.scenes.CAMERA_PRESETS.length].id,
        duration: 4.0
      });
      state.scenes.push(newScene);
      state.selectedIndex = state.scenes.length - 1;
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      seekTo(getSceneStartTime(state.selectedIndex) + 0.65);
      showToast('تمت إضافة مشهد جديد.');
    });

    $('btn-scene-up').addEventListener('click', () => {
      const i = state.selectedIndex;
      if (i <= 0) return;
      [state.scenes[i - 1], state.scenes[i]] = [state.scenes[i], state.scenes[i - 1]];
      state.selectedIndex = i - 1;
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      seekTo(getSceneStartTime(state.selectedIndex) + 0.65);
    });

    $('btn-scene-down').addEventListener('click', () => {
      const i = state.selectedIndex;
      if (i >= state.scenes.length - 1) return;
      [state.scenes[i + 1], state.scenes[i]] = [state.scenes[i], state.scenes[i + 1]];
      state.selectedIndex = i + 1;
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      seekTo(getSceneStartTime(state.selectedIndex) + 0.65);
    });

    $('btn-scene-dup').addEventListener('click', () => {
      const sc = state.scenes[state.selectedIndex];
      if (!sc) return;
      const copy = MS.scenes.createScene({
        ...sc,
        title: `${sc.title} (نسخة)`,
        imageDataUrl: sc.imageDataUrl,
        imageName: sc.imageName
      });
      copy.imageEl = sc.imageEl;
      state.scenes.splice(state.selectedIndex + 1, 0, copy);
      state.selectedIndex += 1;
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      seekTo(getSceneStartTime(state.selectedIndex) + 0.65);
      showToast('تم تكرار المشهد.');
    });

    $('btn-scene-del').addEventListener('click', () => {
      if (state.scenes.length <= 1) {
        showToast('يجب أن يحتوي الفيديو على مشهد واحد على الأقل.', true);
        return;
      }
      state.scenes.splice(state.selectedIndex, 1);
      state.selectedIndex = Math.max(0, Math.min(state.selectedIndex, state.scenes.length - 1));
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      seekTo(getSceneStartTime(state.selectedIndex) + 0.65);
      showToast('تم حذف المشهد.');
    });

    // Scene editor field bindings
    $('ed-badge').addEventListener('input', (e) => updateSelectedSceneField('badge', e.target.value, true));
    $('ed-camera').addEventListener('change', (e) => updateSelectedSceneField('camera', e.target.value, true));
    $('ed-title').addEventListener('input', (e) => updateSelectedSceneField('title', e.target.value, true));
    $('ed-subtitle').addEventListener('input', (e) => updateSelectedSceneField('subtitle', e.target.value, true));
    $('ed-caption').addEventListener('input', (e) => updateSelectedSceneField('caption', e.target.value, true));
    $('ed-image-mode').addEventListener('change', (e) => updateSelectedSceneField('imageMode', e.target.value, true));
    $('ed-duration').addEventListener('input', (e) => {
      const val = Number(e.target.value) || 4;
      $('ed-duration-val').textContent = val.toFixed(1);
      updateSelectedSceneField('duration', val, false);
    });

    // Scene image upload
    $('ed-image-file').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const sc = state.scenes[state.selectedIndex];
      if (!sc) return;

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          sc.imageDataUrl = dataUrl;
          sc.imageName = file.name;
          sc.imageEl = img;
          populateSceneEditor();
          renderSceneList();
          renderCurrentFrame();
          showToast('تمت إضافة الصورة للمشهد!');
        };
        img.onerror = () => showToast('تعذر قراءة ملف الصورة.', true);
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });

    $('btn-clear-image').addEventListener('click', () => {
      const sc = state.scenes[state.selectedIndex];
      if (!sc) return;
      sc.imageDataUrl = null;
      sc.imageName = '';
      sc.imageEl = null;
      populateSceneEditor();
      renderSceneList();
      renderCurrentFrame();
      showToast('تمت إزالة الصورة.');
    });

    // Audio upload & controls
    $('audio-file-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        showToast('جاري تجهيز ملف الصوت...');
        const info = await MS.audio.loadFile(file);
        syncAudioUI();
        showToast(`تم تحميل الصوت (${MS.utils.formatClock(info.duration)})`);
      } catch {
        showToast('تعذر قراءة ملف الصوت. جرّب صيغة MP3 أو WAV أو M4A.', true, 4200);
      }
    });

    $('btn-remove-audio').addEventListener('click', () => {
      MS.audio.clear();
      syncAudioUI();
      showToast('تم حذف ملف الصوت.');
    });

    $('audio-volume').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      $('audio-volume-val').textContent = String(val);
      MS.audio.setVolume(val / 100);
    });

    $('btn-sync-audio').addEventListener('click', () => {
      const meta = MS.audio.getMeta();
      if (!meta.loaded || !state.scenes.length) return;
      const perScene = Math.max(1.5, Number((meta.duration / state.scenes.length).toFixed(1)));
      state.scenes.forEach((sc, idx) => {
        if (idx === state.scenes.length - 1) {
          const used = perScene * (state.scenes.length - 1);
          sc.duration = Math.max(1.5, Number((meta.duration - used).toFixed(1)));
        } else {
          sc.duration = perScene;
        }
      });
      saveDraft();
      renderSceneList();
      populateSceneEditor();
      renderCurrentFrame();
      showToast('تم توزيع مدة المشاهد لتطابق طول الصوت!');
    });

    // Theme & Brand tag
    $('theme-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('.theme-swatch');
      if (!btn) return;
      state.theme = btn.dataset.theme;
      syncThemeUI();
      saveDraft();
      renderCurrentFrame();
    });

    $('brand-tag-input').addEventListener('input', (e) => {
      state.brandTag = e.target.value;
      saveDraft();
      renderCurrentFrame();
    });

    $('btn-reset-demo').addEventListener('click', () => {
      setPlaying(false);
      state.scenes = MS.scenes.getDefaultScenes();
      state.selectedIndex = 0;
      state.currentTime = 0.65;
      state.theme = 'cyan';
      state.brandTag = '';
      saveDraft();
      syncThemeUI();
      renderSceneList();
      populateSceneEditor();
      renderCurrentFrame();
      showToast('تمت استعادة المشاهد النموذجية.');
    });

    // Gemini modal
    $('btn-gemini-modal').addEventListener('click', () => openModal('gemini-modal'));
    $('btn-open-key-inline').addEventListener('click', () => openModal('gemini-modal'));

    $('btn-save-gemini').addEventListener('click', () => {
      const key = $('gemini-key-input').value.trim();
      const model = $('gemini-model-input').value.trim() || MS.gemini.DEFAULT_MODEL;
      const remember = $('gemini-remember').checked;
      MS.gemini.setKey(key, remember);
      MS.gemini.setModel(model);
      syncGeminiUI();
      closeModal('gemini-modal');
      showToast(key ? 'تم حفظ مفتاح Gemini بنجاح.' : 'تم تحديث الإعدادات.');
    });

    $('btn-clear-gemini').addEventListener('click', () => {
      MS.gemini.clearKey();
      $('gemini-key-input').value = '';
      syncGeminiUI();
      closeModal('gemini-modal');
      showToast('تم مسح مفتاح Gemini من الجهاز.');
    });

    // Close modals via backdrop or X button
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.closeModal));
    });

    // Export actions
    $('btn-export-start').addEventListener('click', handleExportStart);
    $('btn-cancel-export').addEventListener('click', () => MS.exporter.cancel());

    $('btn-share-video').addEventListener('click', async () => {
      if (!state.lastExport) return;
      try {
        const file = new File([state.lastExport.blob], state.lastExport.fileName, {
          type: state.lastExport.mime
        });
        await navigator.share({
          title: 'فيديو من موشن ستوديو',
          files: [file]
        });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          showToast('يمكنك الضغط على زر التحميل لحفظ الفيديو.', false);
        }
      }
    });

    // PWA Install button
    const installBtn = $('btn-install');
    installBtn.addEventListener('click', async () => {
      if (state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        const choice = await state.deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          showToast('جارٍ تثبيت موشن ستوديو على جهازك!');
        }
        state.deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      } else {
        openModal('install-modal');
      }
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      installBtn.classList.add('hidden');
      showToast('تم تثبيت التطبيق بنجاح!');
    });

    // Show manual install button on iOS Safari if not standalone
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (isIos && !isStandalone) {
      installBtn.classList.remove('hidden');
    }

    // Keyboard shortcuts on desktop (Space to play/pause)
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    });

    // Keep clean resize rendering
    window.addEventListener('resize', () => {
      if (window.innerWidth <= 900 && !document.body.dataset.mobView) {
        switchMobileView('preview');
      }
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  function init() {
    canvas = $('preview-canvas');
    ctx = canvas.getContext('2d');

    document.body.dataset.mobView = 'preview';
    loadDraft();
    initPickers();
    syncThemeUI();
    syncGeminiUI();
    syncAudioUI();
    renderSceneList();
    populateSceneEditor();
    updateExportSummary();
    bindEvents();
    registerServiceWorker();

    // Start at 0.75s so the first preview frame already displays the full animated card + text clearly
    state.currentTime = Math.min(0.85, state.scenes[0]?.duration * 0.35 || 0.85);
    renderCurrentFrame();

    // Re-render once Arabic Google Fonts finish loading for razor sharp typography
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => renderCurrentFrame());
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
