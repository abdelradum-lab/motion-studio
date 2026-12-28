window.MS = window.MS || {};

MS.scenes = (() => {
  const { uid, suggestIcon } = { uid: MS.utils.uid, suggestIcon: MS.icons.suggestIcon };

  const CAMERA_PRESETS = [
    { id: 'dolly', label: 'دخول للأمام' },
    { id: 'pan-right', label: 'حركة يمين' },
    { id: 'pan-left', label: 'حركة يسار' },
    { id: 'rise', label: 'صعود للأعلى' },
    { id: 'zoom-out', label: 'ابتعاد سينمائي' }
  ];

  const IMAGE_MODES = [
    { id: 'card', label: 'داخل كارت عائم' },
    { id: 'bg', label: 'خلفية شفافة' }
  ];

  function createScene(overrides = {}) {
    return {
      id: uid('sc'),
      badge: overrides.badge || '',
      title: overrides.title || 'عنوان المشهد',
      subtitle: overrides.subtitle || 'سطر فرعي يشرح الفكرة باختصار ووضوح',
      caption: overrides.caption || 'هذا هو نص الكابشن الذي يظهر أسفل الفيديو',
      icon: overrides.icon || 'sparkles',
      duration: Number(overrides.duration) || 4.0,
      camera: overrides.camera || 'dolly',
      imageMode: overrides.imageMode || 'card',
      // Runtime image fields (not persisted to localStorage)
      imageDataUrl: overrides.imageDataUrl || null,
      imageName: overrides.imageName || '',
      imageEl: null
    };
  }

  function getDefaultScenes() {
    return [
      createScene({
        badge: 'مقدمة سريعة',
        title: 'اصنع فيديوهات موشن احترافية',
        subtitle: 'مباشرة من متصفحك وبدون اشتراكات',
        caption: 'حوّل أي فكرة أو سكريبت إلى فيديو رأسي جذاب خلال دقائق',
        icon: 'video',
        duration: 4.0,
        camera: 'dolly'
      }),
      createScene({
        badge: 'الخطوة الأولى',
        title: 'اكتب فكرتك أو السكريبت',
        subtitle: 'تقسيم تلقائي لمشاهد منظمة وقابلة للتعديل',
        caption: 'يمكنك الكتابة يدويًا أو الاستعانة بمفتاح Gemini الخاص بك',
        icon: 'lightbulb',
        duration: 4.5,
        camera: 'pan-left'
      }),
      createScene({
        badge: 'تصميم سينمائي',
        title: 'حركة كاميرا وعمق بصري',
        subtitle: 'أرضية شبكية، خطوط مضيئة وكروت متحركة',
        caption: 'أضف صورك وملف الصوت وتحكم في مدة كل مشهد بكل سهولة',
        icon: 'layers',
        duration: 4.5,
        camera: 'rise'
      }),
      createScene({
        badge: 'جاهز للنشر',
        title: 'صدّر الفيديو بجودة \u2066720×1280\u2069',
        subtitle: 'مناسب لريلز وتيك توك وشورتس مع الصوت',
        caption: 'ثبّت موشن ستوديو على هاتفك وابدأ صناعة المحتوى مجانًا',
        icon: 'rocket',
        duration: 4.5,
        camera: 'zoom-out'
      })
    ];
  }

  // Client-side Arabic script splitter (works 100% offline with zero API keys!)
  function splitScriptLocally(rawText, defaultDuration = 4.0) {
    const text = String(rawText || '').trim();
    if (!text) return [];

    // First try explicit blank-line paragraphs or numbered/bullet lines
    let blocks = text
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    if (blocks.length === 1) {
      const lines = text
        .split(/\n+/)
        .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
        .filter(Boolean);
      if (lines.length >= 2) {
        blocks = lines;
      } else {
        // Split single paragraph by Arabic/English sentence delimiters
        blocks = text
          .split(/(?<=[.!?؟!])\s+|\s*[|؛]\s*/)
          .map((s) => s.trim())
          .filter((s) => s.length > 3);
      }
    }

    // Group very short fragments if there are too many
    if (blocks.length > 10) {
      const merged = [];
      for (let i = 0; i < blocks.length; i += 2) {
        merged.push(blocks.slice(i, i + 2).join(' — '));
      }
      blocks = merged;
    }

    const total = blocks.length;
    return blocks.map((block, idx) => {
      const lines = block
        .split(/\n+/)
        .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
        .filter(Boolean);

      let title = '';
      let subtitle = '';
      let caption = '';

      if (lines.length >= 3) {
        title = lines[0];
        subtitle = lines[1];
        caption = lines.slice(2).join(' ');
      } else if (lines.length === 2) {
        title = lines[0];
        subtitle = lines[1];
        caption = lines[1];
      } else {
        const sentence = lines[0];
        const parts = sentence.split(/[:،,—–-]/).map((p) => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          title = parts[0].split(/\s+/).slice(0, 7).join(' ');
          subtitle = parts[1].split(/\s+/).slice(0, 10).join(' ');
          caption = sentence;
        } else {
          const words = sentence.split(/\s+/);
          title = words.slice(0, Math.min(5, words.length)).join(' ');
          subtitle = words.length > 5
            ? words.slice(5, Math.min(13, words.length)).join(' ')
            : 'تابع المشهد القادم لاكتشاف المزيد';
          caption = sentence;
        }
      }

      const cam = CAMERA_PRESETS[idx % CAMERA_PRESETS.length].id;
      const badge = idx === 0
        ? 'البداية'
        : idx === total - 1
          ? 'الخلاصة'
          : `مشهد ${idx + 1}`;

      // Slightly adjust duration by word count (between 3.0s and 7.0s)
      const wordCount = caption.split(/\s+/).length;
      const suggestedDuration = Math.min(
        7.0,
        Math.max(defaultDuration, Number((2.6 + wordCount * 0.22).toFixed(1)))
      );

      return createScene({
        badge,
        title: title.slice(0, 64),
        subtitle: subtitle.slice(0, 95),
        caption: caption.slice(0, 160),
        icon: suggestIcon(`${title} ${subtitle} ${caption}`),
        duration: suggestedDuration,
        camera: cam
      });
    });
  }

  function getTotalDuration(scenes) {
    return scenes.reduce((sum, s) => sum + Math.max(1, Number(s.duration) || 4), 0);
  }

  function getSceneAtTime(scenes, t) {
    if (!scenes.length) return { index: 0, scene: null, localTime: 0, progress: 0, startTime: 0 };
    const total = getTotalDuration(scenes);
    const clamped = MS.utils.clamp(t, 0, Math.max(0, total - 0.0001));
    let acc = 0;
    for (let i = 0; i < scenes.length; i++) {
      const dur = Math.max(1, Number(scenes[i].duration) || 4);
      if (clamped < acc + dur || i === scenes.length - 1) {
        const localTime = clamped - acc;
        return {
          index: i,
          scene: scenes[i],
          localTime,
          duration: dur,
          progress: MS.utils.clamp(localTime / dur, 0, 1),
          startTime: acc
        };
      }
      acc += dur;
    }
    const last = scenes.length - 1;
    return {
      index: last,
      scene: scenes[last],
      localTime: scenes[last].duration,
      duration: scenes[last].duration,
      progress: 1,
      startTime: total - scenes[last].duration
    };
  }

  function serializeForStorage(scenes) {
    return scenes.map((s) => ({
      id: s.id,
      badge: s.badge,
      title: s.title,
      subtitle: s.subtitle,
      caption: s.caption,
      icon: s.icon,
      duration: s.duration,
      camera: s.camera,
      imageMode: s.imageMode
    }));
  }

  return {
    CAMERA_PRESETS,
    IMAGE_MODES,
    createScene,
    getDefaultScenes,
    splitScriptLocally,
    getTotalDuration,
    getSceneAtTime,
    serializeForStorage
  };
})();
