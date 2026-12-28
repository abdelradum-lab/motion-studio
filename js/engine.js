window.MS = window.MS || {};

MS.engine = (() => {
  const WIDTH = 720;
  const HEIGHT = 1280;

  const THEMES = {
    cyan: {
      name: 'كحلي سماوي',
      bgTop: '#030814',
      bgMid: '#07152e',
      bgHorizon: '#0e2c5c',
      bgBottom: '#040a18',
      primary: '#38bdf8',
      secondary: '#0ea5e9',
      accent: '#7dd3fc',
      glowRgb: '56, 189, 248',
      altGlowRgb: '34, 211, 238',
      cardBg: 'rgba(8, 22, 46, 0.72)',
      captionBg: 'rgba(4, 12, 28, 0.84)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1'
    },
    royal: {
      name: 'أزرق ملكي',
      bgTop: '#040714',
      bgMid: '#0b1638',
      bgHorizon: '#163172',
      bgBottom: '#040817',
      primary: '#60a5fa',
      secondary: '#3b82f6',
      accent: '#bae6fd',
      glowRgb: '96, 165, 250',
      altGlowRgb: '14, 165, 233',
      cardBg: 'rgba(10, 20, 50, 0.72)',
      captionBg: 'rgba(5, 11, 29, 0.85)',
      textPrimary: '#f8fafc',
      textSecondary: '#dbeafe'
    },
    teal: {
      name: 'كحلي زمردي',
      bgTop: '#020912',
      bgMid: '#061c2c',
      bgHorizon: '#0d3b54',
      bgBottom: '#030b14',
      primary: '#2dd4bf',
      secondary: '#14b8a6',
      accent: '#99f6e4',
      glowRgb: '45, 212, 191',
      altGlowRgb: '56, 189, 248',
      cardBg: 'rgba(6, 26, 38, 0.72)',
      captionBg: 'rgba(3, 14, 22, 0.85)',
      textPrimary: '#f8fafc',
      textSecondary: '#ccfbf1'
    }
  };

  // Precompute deterministic dust particles and floating depth streaks
  const rng = MS.utils.seededRandom(20261228);
  const PARTICLES = Array.from({ length: 58 }, () => ({
    x: rng(),
    y: rng(),
    z: 0.25 + rng() * 0.75, // depth
    size: 1.0 + rng() * 2.4,
    speed: 0.015 + rng() * 0.04,
    twinkleOffset: rng() * Math.PI * 2
  }));

  const LIGHT_STREAKS = Array.from({ length: 14 }, () => ({
    angle: (rng() - 0.5) * 1.45,
    offset: rng(),
    speed: 0.16 + rng() * 0.26,
    length: 0.10 + rng() * 0.18,
    alpha: 0.16 + rng() * 0.34,
    width: 1.2 + rng() * 1.6
  }));

  const FLOAT_NODES = Array.from({ length: 7 }, (_, i) => ({
    x: 0.12 + rng() * 0.76,
    y: 0.15 + rng() * 0.44,
    size: 4 + rng() * 6,
    phase: i * 1.15,
    depth: 0.4 + rng() * 0.6
  }));

  function getCameraState(cameraType, localTime, duration, sceneIndex) {
    const enterT = MS.utils.easeOutExpo(MS.utils.clamp(localTime / 0.65, 0, 1));
    const exitDur = 0.45;
    const exitT = localTime > duration - exitDur
      ? MS.utils.easeInOutCubic(MS.utils.clamp((localTime - (duration - exitDur)) / exitDur, 0, 1))
      : 0;
    const progress = MS.utils.clamp(localTime / Math.max(0.5, duration), 0, 1);

    let offsetX = 0;
    let offsetY = 0;
    let zoom = 1;
    let horizonShift = 0;
    let roll = 0;

    // Gentle living drift during scene
    const driftX = Math.sin(localTime * 0.8 + sceneIndex * 1.7) * 10;
    const driftY = Math.cos(localTime * 0.65 + sceneIndex * 2.1) * 7;

    switch (cameraType) {
      case 'pan-right':
        offsetX = MS.utils.lerp(-120, 0, enterT) + MS.utils.lerp(0, 75, exitT) + MS.utils.lerp(-12, 16, progress);
        offsetY = driftY * 0.7;
        zoom = MS.utils.lerp(0.95, 1.04, progress);
        roll = MS.utils.lerp(-0.014, 0, enterT);
        break;
      case 'pan-left':
        offsetX = MS.utils.lerp(120, 0, enterT) + MS.utils.lerp(0, -75, exitT) + MS.utils.lerp(12, -16, progress);
        offsetY = driftY * 0.7;
        zoom = MS.utils.lerp(0.95, 1.04, progress);
        roll = MS.utils.lerp(0.014, 0, enterT);
        break;
      case 'rise':
        offsetX = driftX * 0.7;
        offsetY = MS.utils.lerp(105, 0, enterT) + MS.utils.lerp(0, -60, exitT);
        horizonShift = MS.utils.lerp(-38, 18, progress);
        zoom = MS.utils.lerp(0.96, 1.05, progress);
        break;
      case 'zoom-out':
        offsetX = driftX * 0.6;
        offsetY = driftY * 0.6;
        zoom = MS.utils.lerp(1.18, 0.98, enterT) + MS.utils.lerp(0, -0.05, exitT);
        horizonShift = MS.utils.lerp(24, -10, progress);
        break;
      case 'dolly':
      default:
        offsetX = driftX * 0.8;
        offsetY = MS.utils.lerp(36, 0, enterT) + driftY * 0.6;
        zoom = MS.utils.lerp(0.90, 1.0, enterT) + progress * 0.055 + exitT * 0.07;
        horizonShift = MS.utils.lerp(-18, 14, progress);
        break;
    }

    return { offsetX, offsetY, zoom, horizonShift, roll, enterT, exitT, progress };
  }

  function drawBackground(ctx, theme, globalTime, cam, audioLevel, bgImage) {
    // Base deep navy vertical gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.46, theme.bgMid);
    bgGrad.addColorStop(0.67, theme.bgHorizon);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Optional scene background image blended softly with tech navy atmosphere
    if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
      ctx.save();
      const imgAspect = bgImage.naturalWidth / bgImage.naturalHeight;
      const canvasAspect = WIDTH / HEIGHT;
      let drawW = WIDTH;
      let drawH = HEIGHT;
      if (imgAspect > canvasAspect) {
        drawH = HEIGHT * (1.06 + cam.progress * 0.08);
        drawW = drawH * imgAspect;
      } else {
        drawW = WIDTH * (1.06 + cam.progress * 0.08);
        drawH = drawW / imgAspect;
      }
      ctx.globalAlpha = 0.28 * (1 - cam.exitT * 0.6);
      ctx.drawImage(
        bgImage,
        (WIDTH - drawW) / 2 - cam.offsetX * 0.12,
        (HEIGHT - drawH) / 2 - cam.offsetY * 0.12,
        drawW,
        drawH
      );
      ctx.restore();

      // Re-apply subtle navy vignette wash so text remains razor sharp
      const wash = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      wash.addColorStop(0, 'rgba(3, 8, 20, 0.72)');
      wash.addColorStop(0.5, 'rgba(7, 20, 44, 0.56)');
      wash.addColorStop(1, 'rgba(3, 8, 20, 0.88)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    const horizonY = HEIGHT * 0.675 + cam.horizonShift - cam.offsetY * 0.18;
    const vanishX = WIDTH * 0.5 - cam.offsetX * 0.35;

    // Volumetric radial glow above the horizon
    const pulse = 1 + Math.sin(globalTime * 1.4) * 0.08 + audioLevel * 0.32;
    const sunGrad = ctx.createRadialGradient(
      vanishX,
      horizonY - 24,
      10,
      vanishX,
      horizonY - 24,
      460 * pulse
    );
    sunGrad.addColorStop(0, `rgba(${theme.glowRgb}, ${0.32 + audioLevel * 0.18})`);
    sunGrad.addColorStop(0.32, `rgba(${theme.altGlowRgb}, 0.13)`);
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle upper atmospheric glow
    const topGlow = ctx.createRadialGradient(WIDTH * 0.5 + cam.offsetX * 0.15, 160, 10, WIDTH * 0.5, 180, 420);
    topGlow.addColorStop(0, `rgba(${theme.glowRgb}, 0.10)`);
    topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, WIDTH, 600);

    // Diagonal glowing volumetric light rays from top-center depth
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const rayAngle = -0.35 + i * 0.24 + Math.sin(globalTime * 0.25 + i) * 0.04;
      ctx.save();
      ctx.translate(vanishX, horizonY);
      ctx.rotate(rayAngle);
      const rg = ctx.createLinearGradient(0, 0, 0, -820);
      rg.addColorStop(0, `rgba(${theme.glowRgb}, 0.075)`);
      rg.addColorStop(0.6, `rgba(${theme.glowRgb}, 0.025)`);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-140, -820);
      ctx.lineTo(140, -820);
      ctx.lineTo(16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Subtle sky coordinate rings for tech depth
    ctx.save();
    ctx.translate(vanishX, horizonY - 120);
    ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.08)`;
    ctx.lineWidth = 1.2;
    for (let r = 180; r <= 540; r += 120) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (1 + audioLevel * 0.04), Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.restore();

    // 3D Perspective Grid Floor
    drawPerspectiveGrid(ctx, theme, globalTime, vanishX, horizonY, cam, audioLevel);

    // Glowing flying light streaks radiating from vanishing point (depth sensation)
    drawLightStreaks(ctx, theme, globalTime, vanishX, horizonY, audioLevel);

    // Floating dust particles across 3 parallax planes
    drawParticles(ctx, theme, globalTime, cam);

    // Connected floating tech nodes behind the hero card
    drawFloatingNodes(ctx, theme, globalTime, cam);
  }

  function drawPerspectiveGrid(ctx, theme, globalTime, vanishX, horizonY, cam, audioLevel) {
    const floorBottom = HEIGHT + 80;
    const floorHeight = floorBottom - horizonY;
    if (floorHeight <= 10) return;

    ctx.save();
    // Clip strictly below horizon
    ctx.beginPath();
    ctx.rect(0, horizonY, WIDTH, HEIGHT - horizonY + 10);
    ctx.clip();

    // Dark reflective floor surface gradient
    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, HEIGHT);
    floorGrad.addColorStop(0, `rgba(${theme.glowRgb}, 0.14)`);
    floorGrad.addColorStop(0.16, 'rgba(6, 17, 38, 0.72)');
    floorGrad.addColorStop(1, 'rgba(2, 6, 15, 0.96)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, WIDTH, HEIGHT - horizonY);

    // Perspective vertical meridians
    const numCols = 18;
    const shiftX = (cam.offsetX * 0.008) % 1;
    ctx.lineWidth = 1.3;
    for (let i = -numCols; i <= numCols; i++) {
      const spread = (i + shiftX) / 6.2;
      const bottomX = vanishX + spread * WIDTH * 1.55;
      const grad = ctx.createLinearGradient(vanishX, horizonY, bottomX, floorBottom);
      const centerFactor = Math.max(0.18, 1 - Math.abs(i) / (numCols * 0.95));
      grad.addColorStop(0, `rgba(${theme.glowRgb}, ${0.42 * centerFactor})`);
      grad.addColorStop(0.55, `rgba(${theme.glowRgb}, ${0.22 * centerFactor})`);
      grad.addColorStop(1, `rgba(${theme.glowRgb}, ${0.04 * centerFactor})`);
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(vanishX, horizonY);
      ctx.lineTo(bottomX, floorBottom);
      ctx.stroke();
    }

    // Receding animated horizontal rows rushing toward viewer
    const speed = 0.58;
    const rows = 15;
    const travel = (globalTime * speed) % 1;
    for (let i = 0; i < rows; i++) {
      const linear = ((i + travel) / rows);
      // Perspective projection curve
      const p = Math.pow(linear, 2.35);
      const y = horizonY + p * floorHeight;
      const alpha = MS.utils.clamp(Math.sin(linear * Math.PI * 0.95) * (0.5 + audioLevel * 0.25), 0.04, 0.72);
      ctx.strokeStyle = `rgba(${theme.glowRgb}, ${alpha})`;
      ctx.lineWidth = 0.9 + p * 1.9;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    ctx.restore();

    // Glowing horizon laser line
    ctx.save();
    ctx.shadowColor = theme.primary;
    ctx.shadowBlur = 18 + audioLevel * 20;
    const lineGrad = ctx.createLinearGradient(0, 0, WIDTH, 0);
    lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    lineGrad.addColorStop(0.18, `rgba(${theme.glowRgb}, 0.55)`);
    lineGrad.addColorStop(0.5, '#e0f2fe');
    lineGrad.addColorStop(0.82, `rgba(${theme.glowRgb}, 0.55)`);
    lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(WIDTH, horizonY);
    ctx.stroke();
    ctx.restore();
  }

  function drawLightStreaks(ctx, theme, globalTime, vanishX, horizonY, audioLevel) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of LIGHT_STREAKS) {
      const t = (globalTime * s.speed + s.offset) % 1;
      const tEnd = Math.min(1, t + s.length);
      const d1 = Math.pow(t, 2.0) * 900;
      const d2 = Math.pow(tEnd, 2.0) * 900;
      const dx = Math.sin(s.angle);
      const dy = -Math.cos(s.angle) * 0.65;
      const x1 = vanishX + dx * d1;
      const y1 = horizonY + dy * d1;
      const x2 = vanishX + dx * d2;
      const y2 = horizonY + dy * d2;

      const fade = Math.sin(t * Math.PI);
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(${theme.glowRgb}, ${s.alpha * fade * (1 + audioLevel * 0.5)})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width * (0.6 + t * 0.9);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(ctx, theme, globalTime, cam) {
    ctx.save();
    for (const p of PARTICLES) {
      const py = ((p.y - globalTime * p.speed) % 1 + 1) % 1;
      const px = p.x * WIDTH - cam.offsetX * (0.12 + p.z * 0.35);
      const x = ((px % WIDTH) + WIDTH) % WIDTH;
      const y = py * HEIGHT * 0.85;
      const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(globalTime * 2.4 + p.twinkleOffset));
      ctx.fillStyle = `rgba(${theme.glowRgb}, ${twinkle * (0.2 + p.z * 0.45)})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size * p.z, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFloatingNodes(ctx, theme, globalTime, cam) {
    ctx.save();
    const pts = FLOAT_NODES.map((n) => ({
      x: n.x * WIDTH + Math.sin(globalTime * 0.5 + n.phase) * 20 - cam.offsetX * 0.25 * n.depth,
      y: n.y * HEIGHT + Math.cos(globalTime * 0.45 + n.phase) * 14 - cam.offsetY * 0.2 * n.depth,
      size: n.size
    }));

    // Subtle connecting hairline edges
    ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.14)`;
    ctx.lineWidth = 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 280) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Glowing node diamonds
    for (const pt of pts) {
      ctx.fillStyle = `rgba(${theme.glowRgb}, 0.32)`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHeaderBar(ctx, theme, sceneIndex, totalScenes, brandTag, globalTime) {
    ctx.save();
    const y = 78;

    // Minimal glass pill for scene index on right (RTL)
    const counterText = `${String(sceneIndex + 1).padStart(2, '0')} / ${String(totalScenes).padStart(2, '0')}`;
    ctx.font = '700 22px "Cairo", "Tajawal", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    MS.utils.roundRect(ctx, WIDTH - 148, y - 20, 102, 40, 20);
    ctx.fillStyle = 'rgba(8, 22, 46, 0.62)';
    ctx.fill();
    ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.32)`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.direction = 'ltr';
    ctx.fillText(counterText, WIDTH - 97, y + 1);

    // Optional brand tag on left
    const cleanBrand = String(brandTag || '').trim();
    if (cleanBrand) {
      ctx.direction = 'rtl';
      ctx.font = '600 21px "Cairo", "Tajawal", sans-serif';
      const w = Math.min(280, ctx.measureText(cleanBrand).width + 36);
      MS.utils.roundRect(ctx, 46, y - 20, w, 40, 20);
      ctx.fillStyle = 'rgba(8, 22, 46, 0.56)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(cleanBrand, 46 + w / 2, y + 1);
    }

    // Center minimalist dot progress indicator
    const dotGap = 18;
    const totalW = (totalScenes - 1) * dotGap;
    const startX = WIDTH / 2 + totalW / 2;
    for (let i = 0; i < totalScenes; i++) {
      const dx = startX - i * dotGap;
      const isCurrent = i === sceneIndex;
      ctx.beginPath();
      if (isCurrent) {
        MS.utils.roundRect(ctx, dx - 12, y - 4, 24, 8, 4);
        ctx.fillStyle = theme.primary;
        ctx.fill();
      } else {
        ctx.arc(dx, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = i < sceneIndex
          ? `rgba(${theme.glowRgb}, 0.55)`
          : 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawHeroVisual(ctx, theme, scene, localTime, duration, cam, audioLevel) {
    const enter = MS.utils.easeOutBack(MS.utils.clamp((localTime - 0.05) / 0.65, 0, 1));
    const exitAlpha = 1 - cam.exitT;
    const floatY = Math.sin(localTime * 1.9) * 8;
    const centerX = WIDTH / 2;
    const centerY = 398 + floatY;

    ctx.save();
    ctx.globalAlpha = MS.utils.clamp(enter * 1.15, 0, 1) * exitAlpha;
    ctx.translate(centerX, centerY);

    const hasCardImage = scene.imageEl &&
      scene.imageEl.complete &&
      scene.imageEl.naturalWidth > 0 &&
      scene.imageMode !== 'bg';

    if (hasCardImage) {
      // Animated glass media frame with Ken Burns motion
      const cardW = 540;
      const cardH = 330;
      const scale = 0.86 + enter * 0.14;
      ctx.scale(scale, scale);

      // Ambient shadow glow under frame
      ctx.save();
      ctx.shadowColor = `rgba(${theme.glowRgb}, 0.42)`;
      ctx.shadowBlur = 42;
      MS.utils.roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 28);
      ctx.fillStyle = '#061224';
      ctx.fill();
      ctx.restore();

      // Clipped image with gentle Ken Burns zoom
      ctx.save();
      MS.utils.roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 28);
      ctx.clip();

      const img = scene.imageEl;
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const frameRatio = cardW / cardH;
      const kb = 1.03 + cam.progress * 0.09;
      let dw, dh;
      if (imgRatio > frameRatio) {
        dh = cardH * kb;
        dw = dh * imgRatio;
      } else {
        dw = cardW * kb;
        dh = dw / imgRatio;
      }
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);

      // Subtle glossy corner reflection
      const sheen = ctx.createLinearGradient(-cardW / 2, -cardH / 2, cardW / 3, cardH / 2);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
      sheen.addColorStop(0.4, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'rgba(5, 11, 24, 0.28)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
      ctx.restore();

      // Hairline metallic frame border
      MS.utils.roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 28);
      ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.65)`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Small corner icon badge floating cleanly at top-right of image card
      const badgeX = cardW / 2 - 22;
      const badgeY = -cardH / 2 + 22;
      ctx.save();
      ctx.translate(badgeX, badgeY);
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(6, 18, 40, 0.92)';
      ctx.fill();
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      MS.icons.draw(ctx, scene.icon, 18, theme.primary, theme.accent);
      ctx.restore();
    } else {
      // Iconic animated tech HUD card + rotating orbital rings
      const scale = 0.72 + enter * 0.28 + audioLevel * 0.05;
      ctx.scale(scale, scale);

      // Outer dashed rotating ring
      ctx.save();
      ctx.rotate(localTime * 0.35);
      ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.28)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Secondary counter-rotating partial arc
      ctx.save();
      ctx.rotate(-localTime * 0.55);
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0.2, Math.PI * 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 128, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();

      // Glowing back halo behind card
      const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, 155);
      halo.addColorStop(0, `rgba(${theme.glowRgb}, ${0.34 + audioLevel * 0.25})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 155, 0, Math.PI * 2);
      ctx.fill();

      // Main frosted glass icon card
      ctx.save();
      ctx.shadowColor = `rgba(${theme.glowRgb}, 0.35)`;
      ctx.shadowBlur = 32;
      MS.utils.roundRect(ctx, -96, -96, 192, 192, 42);
      const cardGrad = ctx.createLinearGradient(-96, -96, 96, 96);
      cardGrad.addColorStop(0, 'rgba(18, 46, 92, 0.85)');
      cardGrad.addColorStop(1, 'rgba(6, 18, 40, 0.90)');
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.restore();

      MS.utils.roundRect(ctx, -96, -96, 192, 192, 42);
      ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.65)`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crisp inner vector icon
      MS.icons.draw(ctx, scene.icon, 58, theme.primary, theme.accent);

      // Tiny orbital accent dot
      const dotAng = localTime * 0.95;
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(Math.cos(dotAng) * 150, Math.sin(dotAng) * 150, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawSceneTextCard(ctx, theme, scene, localTime, cam) {
    const enterBadge = MS.utils.easeOutCubic(MS.utils.clamp((localTime - 0.12) / 0.45, 0, 1));
    const enterTitle = MS.utils.easeOutCubic(MS.utils.clamp((localTime - 0.20) / 0.50, 0, 1));
    const enterSub = MS.utils.easeOutCubic(MS.utils.clamp((localTime - 0.34) / 0.50, 0, 1));
    const exitAlpha = 1 - cam.exitT;

    const cardX = 48;
    const cardW = WIDTH - 96;
    const cardTop = 610;

    ctx.save();
    ctx.globalAlpha = exitAlpha;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Measure wrapped title & subtitle to size the glass panel cleanly
    ctx.font = '800 50px "Cairo", "Tajawal", sans-serif';
    const titleLines = MS.utils.wrapText(ctx, scene.title, cardW - 64, 2);

    ctx.font = '500 28px "Cairo", "Tajawal", sans-serif';
    const subLines = MS.utils.wrapText(ctx, scene.subtitle, cardW - 76, 2);

    const badgeH = scene.badge ? 46 : 0;
    const titleH = titleLines.length * 64;
    const subH = subLines.length > 0 ? 14 + subLines.length * 40 : 0;
    const padY = 34;
    const cardH = Math.max(190, padY * 2 + badgeH + titleH + subH);

    // Floating glass content panel
    const cardEnter = MS.utils.easeOutCubic(MS.utils.clamp((localTime - 0.08) / 0.52, 0, 1));
    const cardYOffset = MS.utils.lerp(42, 0, cardEnter) + cam.exitT * -26;

    ctx.save();
    ctx.globalAlpha = cardEnter * exitAlpha;
    ctx.translate(0, cardYOffset);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 32;
    MS.utils.roundRect(ctx, cardX, cardTop, cardW, cardH, 30);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Hairline border
    const borderGrad = ctx.createLinearGradient(cardX, cardTop, cardX + cardW, cardTop + cardH);
    borderGrad.addColorStop(0, `rgba(${theme.glowRgb}, 0.58)`);
    borderGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
    borderGrad.addColorStop(1, `rgba(${theme.glowRgb}, 0.35)`);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Subtle top accent line inside card
    ctx.fillStyle = theme.primary;
    MS.utils.roundRect(ctx, WIDTH / 2 - 48, cardTop + 1, 96, 4, 2);
    ctx.fill();

    let cursorY = cardTop + padY;

    // Badge label (optional)
    if (scene.badge) {
      ctx.save();
      ctx.globalAlpha = enterBadge * exitAlpha;
      ctx.font = '700 21px "Cairo", "Tajawal", sans-serif';
      const bw = Math.min(cardW - 80, ctx.measureText(scene.badge).width + 44);
      MS.utils.roundRect(ctx, WIDTH / 2 - bw / 2, cursorY - 2, bw, 36, 18);
      ctx.fillStyle = `rgba(${theme.glowRgb}, 0.16)`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.45)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.fillText(scene.badge, WIDTH / 2, cursorY + 17);
      ctx.restore();
      cursorY += badgeH + 6;
    }

    // Main title
    ctx.save();
    ctx.globalAlpha = enterTitle * exitAlpha;
    ctx.font = '800 50px "Cairo", "Tajawal", sans-serif';
    ctx.fillStyle = theme.textPrimary;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 12;
    const tShift = MS.utils.lerp(24, 0, enterTitle);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, WIDTH / 2, cursorY + 30 + idx * 64 + tShift);
    });
    ctx.restore();
    cursorY += titleH;

    // Subtitle
    if (subLines.length) {
      cursorY += 12;
      ctx.save();
      ctx.globalAlpha = enterSub * exitAlpha;
      ctx.font = '500 28px "Cairo", "Tajawal", sans-serif';
      ctx.fillStyle = theme.textSecondary;
      const sShift = MS.utils.lerp(20, 0, enterSub);
      subLines.forEach((line, idx) => {
        ctx.fillText(line, WIDTH / 2, cursorY + 20 + idx * 40 + sShift);
      });
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawCaptionBar(ctx, theme, scene, localTime, globalProgress, cam, spectrum) {
    const caption = String(scene.caption || '').trim();
    if (!caption) return;

    const enter = MS.utils.easeOutCubic(MS.utils.clamp((localTime - 0.25) / 0.45, 0, 1));
    const exitAlpha = 1 - cam.exitT * 0.85;

    ctx.save();
    ctx.globalAlpha = enter * exitAlpha;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const boxX = 42;
    const boxW = WIDTH - 84;
    ctx.font = '700 27px "Cairo", "Tajawal", sans-serif';
    const lines = MS.utils.wrapText(ctx, caption, boxW - 58, 3);
    const lineH = 40;
    const boxH = Math.max(88, lines.length * lineH + 38);
    // Keep safe margin from very bottom for Reels/TikTok UI chrome
    const boxY = HEIGHT - 118 - boxH + MS.utils.lerp(24, 0, enter);

    // Subtle frosted caption plate
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 24;
    MS.utils.roundRect(ctx, boxX, boxY, boxW, boxH, 24);
    ctx.fillStyle = theme.captionBg;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = `rgba(${theme.glowRgb}, 0.42)`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Accent strip on right edge (RTL anchor)
    MS.utils.roundRect(ctx, boxX + boxW - 10, boxY + 18, 4.5, boxH - 36, 3);
    ctx.fillStyle = theme.primary;
    ctx.fill();

    // Optional live audio spectrum mini bars along top edge of caption
    if (spectrum && spectrum.some((v) => v > 0.02)) {
      const bars = spectrum.length;
      const barW = 4;
      const gap = 5;
      const totalBarW = bars * barW + (bars - 1) * gap;
      const startX = WIDTH / 2 - totalBarW / 2;
      for (let i = 0; i < bars; i++) {
        const amp = Math.max(0.08, spectrum[i]);
        const bh = 4 + amp * 20;
        ctx.fillStyle = `rgba(${theme.glowRgb}, ${0.45 + amp * 0.5})`;
        MS.utils.roundRect(ctx, startX + i * (barW + gap), boxY - bh - 8, barW, bh, 2);
        ctx.fill();
      }
    }

    // Caption text
    ctx.fillStyle = '#f8fafc';
    const textStartY = boxY + (boxH - lines.length * lineH) / 2 + lineH / 2 + 1;
    lines.forEach((line, idx) => {
      ctx.fillText(line, WIDTH / 2 - 4, textStartY + idx * lineH);
    });

    ctx.restore();

    // Overall video progress bar along the bottom edge
    ctx.save();
    const barY = HEIGHT - 54;
    const trackX = 64;
    const trackW = WIDTH - 128;
    MS.utils.roundRect(ctx, trackX, barY, trackW, 6, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();

    const fillW = Math.max(6, trackW * MS.utils.clamp(globalProgress, 0, 1));
    MS.utils.roundRect(ctx, trackX + trackW - fillW, barY, fillW, 6, 3); // RTL fill from right to left
    const pGrad = ctx.createLinearGradient(trackX + trackW, 0, trackX, 0);
    pGrad.addColorStop(0, theme.primary);
    pGrad.addColorStop(1, theme.accent);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.restore();
  }

  function drawVignette(ctx) {
    const vig = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT * 0.45,
      HEIGHT * 0.25,
      WIDTH / 2,
      HEIGHT * 0.5,
      HEIGHT * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 16, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  function renderFrame(ctx, state, globalTime, audioLevel = 0, spectrum = null) {
    const scenes = state.scenes || [];
    const totalDuration = Math.max(0.5, MS.scenes.getTotalDuration(scenes));
    const theme = THEMES[state.theme] || THEMES.cyan;
    const safeTime = MS.utils.clamp(globalTime, 0, totalDuration);

    ctx.save();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    if (!scenes.length) {
      drawBackground(ctx, theme, safeTime, {
        offsetX: 0, offsetY: 0, zoom: 1, horizonShift: 0, roll: 0, enterT: 1, exitT: 0, progress: 0
      }, 0, null);
      ctx.fillStyle = '#e2e8f0';
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.font = '700 38px "Cairo", "Tajawal", sans-serif';
      ctx.fillText('أضف مشهدًا للبدء', WIDTH / 2, HEIGHT / 2 - 40);
      ctx.restore();
      return;
    }

    const active = MS.scenes.getSceneAtTime(scenes, safeTime);
    const { scene, index, localTime, duration } = active;
    const cam = getCameraState(scene.camera || 'dolly', localTime, duration, index);
    const bgImg = (scene.imageEl && scene.imageMode === 'bg') ? scene.imageEl : null;

    // 1. Background world (moves softly with camera)
    drawBackground(ctx, theme, safeTime, cam, audioLevel, bgImg);

    // 2. Virtual Camera transform applied to hero + text layer
    ctx.save();
    ctx.translate(WIDTH / 2, HEIGHT * 0.44);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.rotate(cam.roll);
    ctx.translate(-WIDTH / 2 - cam.offsetX * 0.45, -HEIGHT * 0.44 - cam.offsetY * 0.45);

    drawHeroVisual(ctx, theme, scene, localTime, duration, cam, audioLevel);
    drawSceneTextCard(ctx, theme, scene, localTime, cam);
    ctx.restore();

    // 3. Fixed HUD layers (header & bottom captions)
    drawHeaderBar(ctx, theme, index, scenes.length, state.brandTag, safeTime);
    drawCaptionBar(ctx, theme, scene, localTime, safeTime / totalDuration, cam, spectrum);

    // 4. Subtle edge vignette
    drawVignette(ctx);

    ctx.restore();
  }

  return {
    WIDTH,
    HEIGHT,
    THEMES,
    renderFrame
  };
})();
