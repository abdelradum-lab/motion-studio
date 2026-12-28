window.MS = window.MS || {};

MS.gemini = (() => {
  const STORAGE_KEY = 'ms_gemini_key_v1';
  const MODEL_STORAGE_KEY = 'ms_gemini_model_v1';
  const DEFAULT_MODEL = 'gemini-2.5-flash';
  let sessionKey = '';

  function getSavedKey() {
    if (sessionKey) return sessionKey;
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  }

  function setKey(key, remember = false) {
    const clean = String(key || '').trim();
    sessionKey = clean;
    try {
      if (remember && clean) {
        localStorage.setItem(STORAGE_KEY, clean);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in private mode
    }
  }

  function clearKey() {
    sessionKey = '';
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  function isRemembered() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  }

  function getModel() {
    try {
      return localStorage.getItem(MODEL_STORAGE_KEY) || DEFAULT_MODEL;
    } catch {
      return DEFAULT_MODEL;
    }
  }

  function setModel(model) {
    const clean = String(model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, clean);
    } catch {}
  }

  async function generateScenes(topicOrScript, { sceneCount = 4, tone = 'مشوّق واحترافي', apiKey = null, model = null } = {}) {
    const key = String(apiKey || getSavedKey()).trim();
    if (!key) {
      throw new Error('أدخل مفتاح Gemini API أولًا، أو استخدم زر "تقسيم تلقائي بدون مفتاح".');
    }
    const promptInput = String(topicOrScript || '').trim();
    if (!promptInput) {
      throw new Error('اكتب موضوع الفيديو أو السكريبت أولًا.');
    }

    const chosenModel = String(model || getModel() || DEFAULT_MODEL).trim();
    const iconList = MS.icons.CATALOG.map((i) => i.id).join(', ');
    const camList = MS.scenes.CAMERA_PRESETS.map((c) => c.id).join(', ');

    const systemInstruction = [
      'أنت مخرج فيديوهات موشن جرافيك عربية قصيرة (720×1280).',
      `حوّل الموضوع أو السكريبت التالي إلى ${sceneCount} مشاهد متسلسلة وجذابة بأسلوب ${tone}.`,
      'أعد النتيجة بصيغة JSON فقط بدون أي شرح إضافي أو علامات Markdown.',
      'الهيكل المطلوب:',
      '{ "scenes": [ { "badge": "عنوان قصير للشارة 1-2 كلمات", "title": "عنوان جذاب 3-6 كلمات", "subtitle": "سطر فرعي مختصر 5-9 كلمات", "caption": "كابشن واضح أسفل الفيديو 8-18 كلمة", "icon": "أحد المعرفات المسموحة", "camera": "أحد حركات الكاميرا", "duration": 4.0 } ] }',
      `معرفات الأيقونات المسموحة فقط: ${iconList}`,
      `حركات الكاميرا المسموحة فقط: ${camList}`,
      'اجعل المدة بين 3.0 و 6.5 ثانية حسب طول النص.'
    ].join('\n');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(key)}`;

    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nالنص/الموضوع:\n${promptInput}` }]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json'
          }
        })
      });
    } catch {
      throw new Error('تعذر الاتصال بـ Gemini API. تحقق من اتصال الإنترنت أو جرّب التقسيم المحلي بدون مفتاح.');
    }

    if (!response.ok) {
      let errMsg = `خطأ من Gemini API (${response.status}).`;
      try {
        const errJson = await response.json();
        const apiMsg = errJson?.error?.message || '';
        if (response.status === 400 && /key/i.test(apiMsg)) {
          errMsg = 'مفتاح Gemini API غير صحيح. تأكد من نسخه بالكامل.';
        } else if (response.status === 403) {
          errMsg = 'المفتاح لا يملك صلاحية استخدام هذا النموذج أو تم إيقافه.';
        } else if (response.status === 404) {
          errMsg = `النموذج (${chosenModel}) غير متاح. جرّب تعديل اسم النموذج في الإعدادات.`;
        } else if (response.status === 429) {
          errMsg = 'تم تجاوز الحد المجاني مؤقتًا. انتظر لحظة وحاول مرة أخرى.';
        } else if (apiMsg) {
          errMsg = `Gemini: ${apiMsg}`;
        }
      } catch {}
      throw new Error(errMsg);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawText) {
      throw new Error('لم يرجع النموذج أي مشاهد. حاول صياغة الموضوع بشكل أوضح.');
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // Fallback: extract first JSON object from string
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) {
        throw new Error('استجابة Gemini لم تكن بصيغة JSON صالحة. حاول مرة أخرى.');
      }
      parsed = JSON.parse(match[0]);
    }

    const arr = Array.isArray(parsed) ? parsed : parsed?.scenes;
    if (!Array.isArray(arr) || !arr.length) {
      throw new Error('لم يتم العثور على مشاهد في استجابة Gemini.');
    }

    const validIcons = new Set(MS.icons.CATALOG.map((i) => i.id));
    const validCams = new Set(MS.scenes.CAMERA_PRESETS.map((c) => c.id));

    return arr.slice(0, 12).map((item, idx) => {
      const title = String(item.title || `مشهد ${idx + 1}`).trim();
      const subtitle = String(item.subtitle || '').trim();
      const caption = String(item.caption || subtitle || title).trim();
      const icon = validIcons.has(item.icon) ? item.icon : MS.icons.suggestIcon(`${title} ${subtitle} ${caption}`);
      const camera = validCams.has(item.camera)
        ? item.camera
        : MS.scenes.CAMERA_PRESETS[idx % MS.scenes.CAMERA_PRESETS.length].id;
      const duration = MS.utils.clamp(Number(item.duration) || 4.0, 2.0, 10.0);

      return MS.scenes.createScene({
        badge: String(item.badge || `مشهد ${idx + 1}`).trim().slice(0, 24),
        title: title.slice(0, 64),
        subtitle: subtitle.slice(0, 95),
        caption: caption.slice(0, 160),
        icon,
        camera,
        duration: Number(duration.toFixed(1))
      });
    });
  }

  return {
    DEFAULT_MODEL,
    getSavedKey,
    setKey,
    clearKey,
    isRemembered,
    getModel,
    setModel,
    generateScenes
  };
})();
