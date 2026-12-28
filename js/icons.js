window.MS = window.MS || {};

MS.icons = (() => {
  const CATALOG = [
    { id: 'sparkles', label: 'ابتكار' },
    { id: 'rocket', label: 'انطلاق' },
    { id: 'brain', label: 'ذكاء' },
    { id: 'bolt', label: 'سرعة' },
    { id: 'chart', label: 'نمو' },
    { id: 'shield', label: 'أمان' },
    { id: 'target', label: 'هدف' },
    { id: 'globe', label: 'عالمي' },
    { id: 'code', label: 'تقنية' },
    { id: 'layers', label: 'طبقات' },
    { id: 'video', label: 'فيديو' },
    { id: 'mobile', label: 'موبايل' },
    { id: 'lightbulb', label: 'فكرة' },
    { id: 'clock', label: 'وقت' },
    { id: 'check', label: 'إنجاز' },
    { id: 'star', label: 'تميّز' }
  ];

  // Draws crisp geometric vector icons centered at (0, 0) within radius `r`
  function draw(ctx, name, r, strokeColor = '#38bdf8', accentColor = '#7dd3fc') {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = accentColor;
    ctx.lineWidth = Math.max(2.2, r * 0.11);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (name) {
      case 'rocket': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.88);
        ctx.bezierCurveTo(r * 0.55, -r * 0.45, r * 0.5, r * 0.35, r * 0.28, r * 0.56);
        ctx.lineTo(-r * 0.28, r * 0.56);
        ctx.bezierCurveTo(-r * 0.5, r * 0.35, -r * 0.55, -r * 0.45, 0, -r * 0.88);
        ctx.closePath();
        ctx.stroke();
        // Window
        ctx.beginPath();
        ctx.arc(0, -r * 0.16, r * 0.18, 0, Math.PI * 2);
        ctx.stroke();
        // Fins
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, r * 0.22);
        ctx.lineTo(-r * 0.72, r * 0.58);
        ctx.lineTo(-r * 0.28, r * 0.56);
        ctx.moveTo(r * 0.36, r * 0.22);
        ctx.lineTo(r * 0.72, r * 0.58);
        ctx.lineTo(r * 0.28, r * 0.56);
        ctx.stroke();
        // Flame
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, r * 0.66);
        ctx.lineTo(0, r * 0.94);
        ctx.lineTo(r * 0.16, r * 0.66);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'brain': {
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.22, r * 0.34, Math.PI * 0.75, Math.PI * 2.05);
        ctx.arc(r * 0.25, -r * 0.22, r * 0.34, Math.PI * 0.95, Math.PI * 2.25);
        ctx.arc(r * 0.30, r * 0.24, r * 0.30, -Math.PI * 0.25, Math.PI * 0.85);
        ctx.arc(-r * 0.30, r * 0.24, r * 0.30, Math.PI * 0.15, Math.PI * 1.25);
        ctx.stroke();
        // Neural nodes
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(0, r * 0.52);
        ctx.moveTo(-r * 0.32, -r * 0.08);
        ctx.lineTo(0, -r * 0.08);
        ctx.lineTo(r * 0.32, r * 0.12);
        ctx.stroke();
        [[-r * 0.32, -r * 0.08], [r * 0.32, r * 0.12], [0, -r * 0.32]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(px, py, r * 0.09, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'bolt': {
        ctx.beginPath();
        ctx.moveTo(r * 0.14, -r * 0.85);
        ctx.lineTo(-r * 0.52, r * 0.06);
        ctx.lineTo(r * 0.04, r * 0.06);
        ctx.lineTo(-r * 0.16, r * 0.85);
        ctx.lineTo(r * 0.52, -r * 0.10);
        ctx.lineTo(-r * 0.04, -r * 0.10);
        ctx.closePath();
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        break;
      }

      case 'chart': {
        // Baseline
        ctx.beginPath();
        ctx.moveTo(-r * 0.72, r * 0.62);
        ctx.lineTo(r * 0.74, r * 0.62);
        ctx.stroke();
        // Bars
        const bars = [
          [-r * 0.52, r * 0.12, r * 0.22, r * 0.50],
          [-r * 0.12, -r * 0.18, r * 0.22, r * 0.80],
          [r * 0.28, -r * 0.48, r * 0.22, r * 1.10]
        ];
        bars.forEach(([x, y, w, h]) => {
          MS.utils.roundRect(ctx, x, y, w, h, r * 0.06);
          ctx.globalAlpha = 0.2;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.stroke();
        });
        // Trend line
        ctx.beginPath();
        ctx.moveTo(-r * 0.58, -r * 0.12);
        ctx.lineTo(-r * 0.04, -r * 0.44);
        ctx.lineTo(r * 0.52, -r * 0.76);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'shield': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82);
        ctx.lineTo(r * 0.66, -r * 0.50);
        ctx.lineTo(r * 0.60, r * 0.10);
        ctx.quadraticCurveTo(r * 0.48, r * 0.62, 0, r * 0.86);
        ctx.quadraticCurveTo(-r * 0.48, r * 0.62, -r * 0.60, r * 0.10);
        ctx.lineTo(-r * 0.66, -r * 0.50);
        ctx.closePath();
        ctx.globalAlpha = 0.16;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.26, 0);
        ctx.lineTo(-r * 0.06, r * 0.20);
        ctx.lineTo(r * 0.30, -r * 0.22);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'target': {
        [0.78, 0.48, 0.18].forEach((scale, idx) => {
          ctx.beginPath();
          ctx.arc(0, 0, r * scale, 0, Math.PI * 2);
          if (idx === 2) {
            ctx.fill();
          } else {
            ctx.stroke();
          }
        });
        ctx.beginPath();
        ctx.moveTo(r * 0.24, -r * 0.24);
        ctx.lineTo(r * 0.84, -r * 0.84);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'globe': {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.34, r * 0.76, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.74, 0);
        ctx.lineTo(r * 0.74, 0);
        ctx.moveTo(-r * 0.62, -r * 0.36);
        ctx.lineTo(r * 0.62, -r * 0.36);
        ctx.moveTo(-r * 0.62, r * 0.36);
        ctx.lineTo(r * 0.62, r * 0.36);
        ctx.stroke();
        break;
      }

      case 'code': {
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, -r * 0.42);
        ctx.lineTo(-r * 0.76, 0);
        ctx.lineTo(-r * 0.32, r * 0.42);
        ctx.moveTo(r * 0.32, -r * 0.42);
        ctx.lineTo(r * 0.76, 0);
        ctx.lineTo(r * 0.32, r * 0.42);
        ctx.moveTo(r * 0.14, -r * 0.62);
        ctx.lineTo(-r * 0.14, r * 0.62);
        ctx.stroke();
        break;
      }

      case 'layers': {
        const offsets = [-r * 0.34, 0, r * 0.34];
        offsets.forEach((oy, idx) => {
          ctx.beginPath();
          ctx.moveTo(0, oy - r * 0.28);
          ctx.lineTo(r * 0.76, oy);
          ctx.lineTo(0, oy + r * 0.28);
          ctx.lineTo(-r * 0.76, oy);
          ctx.closePath();
          if (idx === 0) {
            ctx.globalAlpha = 0.2;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          ctx.stroke();
        });
        break;
      }

      case 'video': {
        MS.utils.roundRect(ctx, -r * 0.76, -r * 0.50, r * 1.12, r * 1.0, r * 0.18);
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.38, -r * 0.18);
        ctx.lineTo(r * 0.84, -r * 0.44);
        ctx.lineTo(r * 0.84, r * 0.44);
        ctx.lineTo(r * 0.38, r * 0.18);
        ctx.closePath();
        ctx.stroke();
        // Play triangle
        ctx.beginPath();
        ctx.moveTo(-r * 0.30, -r * 0.20);
        ctx.lineTo(r * 0.08, 0);
        ctx.lineTo(-r * 0.30, r * 0.20);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'mobile': {
        MS.utils.roundRect(ctx, -r * 0.46, -r * 0.80, r * 0.92, r * 1.60, r * 0.18);
        ctx.globalAlpha = 0.15;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, -r * 0.56);
        ctx.lineTo(r * 0.16, -r * 0.56);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, r * 0.54, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'lightbulb': {
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.48, Math.PI * 0.72, Math.PI * 2.28);
        ctx.lineTo(r * 0.22, r * 0.44);
        ctx.lineTo(-r * 0.22, r * 0.44);
        ctx.closePath();
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.20, r * 0.62);
        ctx.lineTo(r * 0.20, r * 0.62);
        ctx.moveTo(-r * 0.14, r * 0.80);
        ctx.lineTo(r * 0.14, r * 0.80);
        ctx.stroke();
        break;
      }

      case 'clock': {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
        ctx.globalAlpha = 0.12;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r * 0.44);
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.34, r * 0.20);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'check': {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.04);
        ctx.lineTo(-r * 0.08, r * 0.30);
        ctx.lineTo(r * 0.38, -r * 0.26);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }

      case 'star': {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? r * 0.82 : r * 0.36;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
        break;
      }

      case 'sparkles':
      default: {
        const drawStar4 = (cx, cy, sr) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy - sr);
          ctx.quadraticCurveTo(cx, cy, cx + sr, cy);
          ctx.quadraticCurveTo(cx, cy, cx, cy + sr);
          ctx.quadraticCurveTo(cx, cy, cx - sr, cy);
          ctx.quadraticCurveTo(cx, cy, cx, cy - sr);
          ctx.closePath();
          ctx.stroke();
        };
        drawStar4(-r * 0.10, r * 0.06, r * 0.62);
        ctx.beginPath();
        ctx.moveTo(r * 0.50, -r * 0.72);
        ctx.lineTo(r * 0.50, -r * 0.26);
        ctx.moveTo(r * 0.27, -r * 0.49);
        ctx.lineTo(r * 0.73, -r * 0.49);
        ctx.strokeStyle = accentColor;
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  function suggestIcon(text) {
    const t = String(text || '').toLowerCase();
    if (/ذكاء|ai|نموذج|روبوت|تحليل|خوارزم/.test(t)) return 'brain';
    if (/سرعة|أداء|فوري|سريع|طاقة|برق/.test(t)) return 'bolt';
    if (/نمو|ربح|مبيعات|إحصاء|نتائج|أرقام|سوق|تسويق/.test(t)) return 'chart';
    if (/أمان|حماية|خصوصية|تشفير|ثقة|آمن/.test(t)) return 'shield';
    if (/انطلق|ابدأ|إطلاق|مستقبل|نطلق|تطوير|قفزة/.test(t)) return 'rocket';
    if (/هدف|خطة|نجاح|استراتيج|تركيز/.test(t)) return 'target';
    if (/عالم|إنترنت|شبكة|تواصل|موقع/.test(t)) return 'globe';
    if (/برمجة|كود|تطبيق|تقنية|نظام|سيرفر/.test(t)) return 'code';
    if (/خطوات|مراحل|طبقات|بناء|هيكل/.test(t)) return 'layers';
    if (/فيديو|تصميم|موشن|جرافيك|صورة|مونتاج|عرض/.test(t)) return 'video';
    if (/موبايل|هاتف|تليفون|جوال|تثبيت/.test(t)) return 'mobile';
    if (/فكرة|إبداع|ملهم|سر|اكتشف/.test(t)) return 'lightbulb';
    if (/وقت|ساعة|ثوان|يومي|دقيق|أسرع/.test(t)) return 'clock';
    if (/تم|إنجاز|ممتاز|جاهز|حل|صح/.test(t)) return 'check';
    if (/مميز|أفضل|جودة|احترافي|مجاني/.test(t)) return 'star';
    return 'sparkles';
  }

  return { CATALOG, draw, suggestIcon };
})();
