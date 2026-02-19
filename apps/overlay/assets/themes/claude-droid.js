// =============================================
// Anima Theme: Claude Droid
// Procedural pixel art blob character
// =============================================
(function() {
  window.ANIMA_THEMES = window.ANIMA_THEMES || {};

  // ---- Color palette per state ----
  var stateThemes = {
    idle:        { body: '#E8A87C', eye: '#fff', pupil: '#222', glow: '#E8A87C', accent: '#C4845A' },
    thinking:    { body: '#F5A623', eye: '#fff', pupil: '#222', glow: '#F5A623', accent: '#D4891A' },
    coding:      { body: '#4CD964', eye: '#fff', pupil: '#222', glow: '#4CD964', accent: '#36B34A' },
    researching: { body: '#AF52DE', eye: '#fff', pupil: '#222', glow: '#AF52DE', accent: '#8E3CBE' },
    auditing:    { body: '#FFCC02', eye: '#fff', pupil: '#222', glow: '#FFCC02', accent: '#D4A900' },
    waiting:     { body: '#FF6B9D', eye: '#fff', pupil: '#222', glow: '#FF6B9D', accent: '#D4507E' },
    error:       { body: '#FF3B30', eye: '#fff', pupil: '#222', glow: '#FF3B30', accent: '#CC2E26' },
    success:     { body: '#34C759', eye: '#fff', pupil: '#222', glow: '#34C759', accent: '#28A745' },
    listening:   { body: '#5AC8FA', eye: '#fff', pupil: '#222', glow: '#5AC8FA', accent: '#3DAED4' },
    speaking:    { body: '#BF5AF2', eye: '#fff', pupil: '#222', glow: '#BF5AF2', accent: '#9B3FCC' },
    tool_use:    { body: '#FF9500', eye: '#fff', pupil: '#222', glow: '#FF9500', accent: '#CC7700' },
    deploying:   { body: '#FF6347', eye: '#fff', pupil: '#222', glow: '#FF6347', accent: '#CC4F38' },
    sleeping:    { body: '#3A3A5C', eye: '#555', pupil: '#333', glow: '#2A2A4A', accent: '#2A2A4A' },
  };

  // ---- Domain color overrides ----
  var domainTint = {
    coder:     { hue: 140, sat: 0.6 },
    scholar:   { hue: 270, sat: 0.5 },
    guardian:  { hue: 45,  sat: 0.7 },
    engineer:  { hue: 15,  sat: 0.6 },
    generalist: null,
  };

  // ---- Tool sprites ----
  var TOOL_ICONS = {
    Edit:      { icon: 'pen',      color: '#4CD964' },
    Write:     { icon: 'scroll',   color: '#4CD964' },
    Read:      { icon: 'book',     color: '#AF52DE' },
    Glob:      { icon: 'compass',  color: '#AF52DE' },
    Grep:      { icon: 'lens',     color: '#AF52DE' },
    WebFetch:  { icon: 'rod',      color: '#5AC8FA' },
    WebSearch: { icon: 'globe',    color: '#5AC8FA' },
    Bash:      { icon: 'terminal', color: '#4CD964' },
    Task:      { icon: 'bird',     color: '#F5A623' },
  };

  // ---- Helpers ----
  function px(ctx, x, y, w, h, color) {
    if (color) ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w || 4, h || 4);
  }

  function circle(ctx, cx, cy, r, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function ellipse(ctx, cx, cy, rx, ry, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Evolution helpers ----
  function getScale(stage) {
    switch (stage) {
      case 'hatchling': return 0.85;
      case 'juvenile':  return 0.92;
      case 'adult':     return 1.0;
      case 'veteran':   return 1.05;
      case 'master':    return 1.1;
      default: return 1.0;
    }
  }

  function getGlowIntensity(stage) {
    switch (stage) {
      case 'hatchling': return 0;
      case 'juvenile':  return 0.1;
      case 'adult':     return 0.2;
      case 'veteran':   return 0.35;
      case 'master':    return 0.5;
      default: return 0;
    }
  }

  // ---- Sparkles effect (success) ----
  function drawSparkles(ctx, t, theme) {
    var sparkles = [
      { x: 40, y: 30, phase: 0 },
      { x: 120, y: 35, phase: 1.5 },
      { x: 55, y: 20, phase: 3 },
      { x: 105, y: 25, phase: 4.5 },
    ];
    sparkles.forEach(function(s) {
      var a = Math.sin(t * 3 + s.phase);
      if (a > 0) {
        ctx.save();
        ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = '#FFD700';
        var sz = 2 + a * 3;
        ctx.translate(s.x, s.y);
        ctx.rotate(t + s.phase);
        ctx.fillRect(-sz/2, -1, sz, 2);
        ctx.fillRect(-1, -sz/2, 2, sz);
        ctx.restore();
      }
    });
  }

  function drawThoughtBubbles(ctx, t, baseY) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#fff';
    circle(ctx, 110 + Math.sin(t * 0.8) * 3, baseY - 30 + Math.sin(t) * 4, 4);
    circle(ctx, 118 + Math.sin(t * 0.8 + 1) * 3, baseY - 40 + Math.sin(t + 1) * 4, 6);
    circle(ctx, 124 + Math.sin(t * 0.8 + 2) * 3, baseY - 52 + Math.sin(t + 2) * 4, 8);
    ctx.restore();
  }

  function drawRocketTrail(ctx, t, baseY) {
    var colors = ['#FF6347', '#FF9500', '#FFCC02'];
    for (var i = 0; i < 5; i++) {
      var rx = 72 + Math.random() * 16;
      var ry = baseY + 30 + Math.random() * 10 + i * 3;
      var rs = 2 + Math.random() * 4;
      ctx.save();
      ctx.globalAlpha = 0.6 - i * 0.1;
      ctx.fillStyle = colors[i % colors.length];
      circle(ctx, rx, ry, rs);
      ctx.restore();
    }
  }

  // ---- Accessory draw functions ----
  function drawTinySparkle(ctx, t, baseY) {
    ctx.save();
    var sparkleA = Math.sin(t * 4) * 0.5 + 0.5;
    ctx.globalAlpha = sparkleA * 0.8;
    ctx.fillStyle = '#FFD700';
    var sx = 50 + Math.sin(t * 0.7) * 5;
    var sy = baseY - 35 + Math.cos(t * 0.9) * 3;
    ctx.translate(sx, sy);
    ctx.rotate(t * 2);
    var sz = 2 + sparkleA * 2;
    ctx.fillRect(-sz/2, -0.5, sz, 1);
    ctx.fillRect(-0.5, -sz/2, 1, sz);
    ctx.restore();
  }

  function drawGlowRing(ctx, t, baseY, theme) {
    ctx.save();
    ctx.globalAlpha = 0.15 + Math.sin(t * 1.8) * 0.05;
    ctx.strokeStyle = theme.glow;
    ctx.lineWidth = 2;
    var ringR = 38 + Math.sin(t * 1.2) * 2;
    ctx.beginPath();
    ctx.arc(80, baseY, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHackerHood(ctx, t, baseY) {
    ctx.save();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.arc(80, baseY - 22, 20, Math.PI, 0);
    ctx.quadraticCurveTo(100, baseY - 8, 95, baseY);
    ctx.lineTo(65, baseY);
    ctx.quadraticCurveTo(60, baseY - 8, 60, baseY - 22);
    ctx.fill();
    ctx.strokeStyle = '#16213e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(80, baseY - 22, 20, Math.PI, 0);
    ctx.stroke();
    ctx.globalAlpha = 0.3 + Math.sin(t * 3) * 0.15;
    ctx.fillStyle = '#4CD964';
    ctx.fillRect(68, baseY - 10, 24, 2);
    ctx.restore();
  }

  function drawScholarGlasses(ctx, t, baseY) {
    ctx.save();
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(68, baseY - 1, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(92, baseY - 1, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(76, baseY - 1);
    ctx.lineTo(84, baseY - 1);
    ctx.stroke();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#fff';
    circle(ctx, 65, baseY - 4, 2, '#fff');
    circle(ctx, 89, baseY - 4, 2, '#fff');
    ctx.restore();
  }

  function drawGuardianShield(ctx, t, baseY) {
    ctx.save();
    var sx = 28 + Math.sin(t * 1.5) * 2;
    var sy = baseY + 5 + Math.sin(t * 2) * 2;
    ctx.fillStyle = '#FFCC02';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 10);
    ctx.lineTo(sx + 12, sy - 8);
    ctx.lineTo(sx + 12, sy + 4);
    ctx.lineTo(sx + 6, sy + 10);
    ctx.lineTo(sx, sy + 4);
    ctx.lineTo(sx - 6, sy + 10);
    ctx.lineTo(sx - 12, sy + 4);
    ctx.lineTo(sx - 12, sy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#D4A900';
    ctx.fillRect(sx - 1, sy - 7, 2, 14);
    ctx.fillRect(sx - 8, sy - 2, 16, 2);
    ctx.restore();
  }

  function drawRocketBoots(ctx, t, baseY) {
    ctx.save();
    var bootY = baseY + 28;
    ctx.fillStyle = '#CC4F38';
    ctx.fillRect(66, bootY, 8, 6);
    ctx.fillStyle = '#FF6347';
    ctx.fillRect(64, bootY + 6, 12, 3);
    ctx.fillStyle = '#CC4F38';
    ctx.fillRect(86, bootY, 8, 6);
    ctx.fillStyle = '#FF6347';
    ctx.fillRect(84, bootY + 6, 12, 3);
    ctx.globalAlpha = 0.6 + Math.sin(t * 8) * 0.3;
    var flameColors = ['#FF6347', '#FF9500', '#FFCC02'];
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = flameColors[i];
      circle(ctx, 70 + Math.random() * 2, bootY + 10 + i * 2, 2 - i * 0.5);
      circle(ctx, 90 + Math.random() * 2, bootY + 10 + i * 2, 2 - i * 0.5);
    }
    ctx.restore();
  }

  function drawCyberAura(ctx, t, baseY) {
    ctx.save();
    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = '#4CD964';
    ctx.lineWidth = 0.5;
    for (var i = 0; i < 6; i++) {
      var y = baseY - 30 + i * 12;
      var offset = Math.sin(t * 2 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(40 + offset, y);
      ctx.lineTo(120 + offset, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4;
    for (var j = 0; j < 8; j++) {
      var px2 = 50 + ((t * 20 + j * 15) % 60);
      var py = baseY - 20 + Math.sin(t + j) * 25;
      ctx.fillStyle = j % 2 === 0 ? '#4CD964' : '#00FF88';
      ctx.fillRect(px2, py, 2, 2);
    }
    ctx.restore();
  }

  function drawWisdomAura(ctx, t, baseY) {
    ctx.save();
    var runes = ['\u2727', '\u2726', '\u2606', '\u25C7'];
    ctx.font = '8px serif';
    ctx.fillStyle = '#AF52DE';
    for (var i = 0; i < 4; i++) {
      var angle = t * 0.5 + (i * Math.PI / 2);
      var rx = 80 + Math.cos(angle) * 45;
      var ry = baseY + Math.sin(angle) * 30;
      ctx.globalAlpha = 0.3 + Math.sin(t * 2 + i) * 0.2;
      ctx.fillText(runes[i], rx, ry);
    }
    ctx.restore();
  }

  function drawFlameAura(ctx, t, baseY) {
    ctx.save();
    for (var i = 0; i < 8; i++) {
      var fx = 60 + (i * 10);
      var fy = baseY + 30 - ((t * 30 + i * 20) % 60);
      var fa = 1 - ((t * 30 + i * 20) % 60) / 60;
      ctx.globalAlpha = fa * 0.4;
      ctx.fillStyle = i % 3 === 0 ? '#FF3B30' : i % 3 === 1 ? '#FF9500' : '#FFCC02';
      circle(ctx, fx + Math.sin(t * 3 + i) * 3, fy, 2 + fa * 2);
    }
    ctx.restore();
  }

  function drawLightningAura(ctx, t, baseY) {
    ctx.save();
    if (Math.sin(t * 5) > 0.7) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#00BFFF';
      ctx.lineWidth = 1.5;
      var lx = 45 + Math.random() * 70;
      ctx.beginPath();
      ctx.moveTo(lx, baseY - 35);
      ctx.lineTo(lx + 5, baseY - 20);
      ctx.lineTo(lx - 3, baseY - 15);
      ctx.lineTo(lx + 7, baseY);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.3;
    for (var i = 0; i < 5; i++) {
      if (Math.sin(t * 7 + i * 2) > 0.5) {
        ctx.fillStyle = '#00BFFF';
        circle(ctx,
          80 + Math.cos(t * 2 + i * 1.2) * 35,
          baseY + Math.sin(t * 2 + i * 1.2) * 25,
          1
        );
      }
    }
    ctx.restore();
  }

  // ================================================================
  // Theme object
  // ================================================================
  window.ANIMA_THEMES['claude-droid'] = {
    id: 'claude-droid',
    name: 'Claude Droid',
    renderMode: 'procedural',
    stateThemes: stateThemes,
    domainTint: domainTint,

    init: function() { /* no-op for procedural theme */ },
    destroy: function() { /* no-op */ },

    getScale: getScale,
    getGlowIntensity: getGlowIntensity,

    // ---- Main character drawing ----
    drawCharacter: function(ctx, p) {
      var t = p.t, state = p.state, theme = p.theme, evo = p.evo;
      var scale = getScale(evo.stage);
      var bounce = Math.sin(t * 2) * 3;
      var breathe = Math.sin(t * 1.5) * 2;
      var blink = Math.sin(t * 0.7) > 0.95;
      var baseY = 70 + bounce;

      // Shadow
      ellipse(ctx, 80, 140, (28 + breathe * 0.5) * scale, 8, 'rgba(0,0,0,0.15)');

      // Evolution aura (behind character)
      this.drawEvoAura(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });

      // Glow underneath
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin(t * 2) * 0.1;
      circle(ctx, 80, baseY + 15, 38 * scale, theme.glow);
      ctx.restore();

      // Body (round blob)
      var bodyR = (32 + breathe) * scale;
      ellipse(ctx, 80, baseY + 8, bodyR, bodyR - 4, theme.accent);
      circle(ctx, 80, baseY, bodyR, theme.body);

      // Highlight
      ctx.save();
      ctx.globalAlpha = 0.3;
      circle(ctx, 80 - 12 * scale, baseY - 14 * scale, 12 * scale, '#fff');
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.15;
      circle(ctx, 80 - 8 * scale, baseY - 10 * scale, 8 * scale, '#fff');
      ctx.restore();

      // ---- Eyes ----
      var eyeOffsetY = 0;
      var eyeSpacing = 14 * scale;
      var eyeSize = 8 * scale;
      var pupilSize = 4 * scale;
      var pupilOffsetX = 0;
      var pupilOffsetY = 0;

      if (state === 'sleeping') {
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(80 - 12 * scale, baseY - 2);
        ctx.lineTo(80 - 4 * scale, baseY);
        ctx.lineTo(80 - 12 * scale, baseY + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(80 + 12 * scale, baseY - 2);
        ctx.lineTo(80 + 4 * scale, baseY);
        ctx.lineTo(80 + 12 * scale, baseY + 2);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.globalAlpha = 0.5 + Math.sin(t * 1.5) * 0.3;
        ctx.fillText('z', 105 + Math.sin(t) * 3, baseY - 25 + Math.sin(t * 0.8) * 5);
        ctx.font = 'bold 10px monospace';
        ctx.fillText('z', 115 + Math.sin(t + 1) * 3, baseY - 35 + Math.sin(t * 0.8 + 1) * 5);
        ctx.globalAlpha = 1;
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      }

      if (state === 'thinking') {
        pupilOffsetY = -2;
        pupilOffsetX = Math.sin(t * 0.5) * 2;
      } else if (state === 'coding') {
        pupilSize = 3 * scale;
        pupilOffsetY = 1;
        eyeSize = 7 * scale;
      } else if (state === 'researching') {
        pupilOffsetX = Math.sin(t * 2) * 3;
        eyeSize = 9 * scale;
      } else if (state === 'error') {
        ctx.strokeStyle = theme.pupil;
        ctx.lineWidth = 3;
        [-1, 1].forEach(function(side) {
          var ex = 80 + side * eyeSpacing;
          ctx.beginPath();
          ctx.moveTo(ex - 5 * scale, baseY - 6 * scale);
          ctx.lineTo(ex + 5 * scale, baseY + 4 * scale);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ex + 5 * scale, baseY - 6 * scale);
          ctx.lineTo(ex - 5 * scale, baseY + 4 * scale);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(80 - 10 * scale, baseY + 16 * scale);
        ctx.quadraticCurveTo(80, baseY + 12 * scale, 80 + 10 * scale, baseY + 16 * scale);
        ctx.strokeStyle = theme.pupil;
        ctx.lineWidth = 2;
        ctx.stroke();
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      } else if (state === 'success') {
        ctx.strokeStyle = theme.pupil;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        [-1, 1].forEach(function(side) {
          var ex = 80 + side * eyeSpacing;
          ctx.beginPath();
          ctx.arc(ex, baseY - 1, 6 * scale, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.arc(80, baseY + 6 * scale, 10 * scale, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = theme.pupil;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawSparkles(ctx, t, theme);
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      } else if (state === 'listening') {
        eyeSize = 10 * scale;
        pupilSize = 5 * scale;
        pupilOffsetY = -1;
      } else if (state === 'speaking') {
        pupilSize = 3 * scale;
      } else if (state === 'waiting') {
        pupilOffsetX = Math.sin(t * 3) * 2;
        pupilOffsetY = Math.abs(Math.sin(t * 3)) * 2;
      } else if (state === 'deploying') {
        pupilOffsetY = -3;
        eyeSize = 9 * scale;
      } else if (state === 'auditing') {
        pupilSize = 3 * scale;
        pupilOffsetY = 1;
      }

      // Draw normal eyes
      if (!blink) {
        [-1, 1].forEach(function(side) {
          var ex = 80 + side * eyeSpacing;
          circle(ctx, ex, baseY + eyeOffsetY, eyeSize, theme.eye);
          circle(ctx, ex + pupilOffsetX, baseY + eyeOffsetY + pupilOffsetY, pupilSize, theme.pupil);
          ctx.save();
          ctx.globalAlpha = 0.8;
          circle(ctx, ex + pupilOffsetX + 2, baseY + eyeOffsetY + pupilOffsetY - 2, 1.5 * scale, '#fff');
          ctx.restore();
        });
      } else {
        ctx.strokeStyle = theme.pupil;
        ctx.lineWidth = 2;
        [-1, 1].forEach(function(side) {
          var ex = 80 + side * eyeSpacing;
          ctx.beginPath();
          ctx.moveTo(ex - 6 * scale, baseY + eyeOffsetY);
          ctx.lineTo(ex + 6 * scale, baseY + eyeOffsetY);
          ctx.stroke();
        });
      }

      // ---- Mouth ----
      if (state === 'speaking') {
        var mouthOpen = Math.abs(Math.sin(t * 6)) * 5;
        ellipse(ctx, 80, baseY + 16 * scale, 6 * scale, (2 + mouthOpen) * scale, theme.pupil);
      } else if (state === 'idle' || state === 'listening') {
        ctx.beginPath();
        ctx.arc(80, baseY + 10 * scale, 7 * scale, 0.2, Math.PI - 0.2);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (state === 'coding' || state === 'auditing') {
        circle(ctx, 80, baseY + 14 * scale, 2 * scale, theme.accent);
      } else if (state === 'thinking') {
        ctx.beginPath();
        ctx.arc(80, baseY + 15 * scale, 4 * scale, 0, Math.PI * 2);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (state === 'deploying') {
        ctx.beginPath();
        ctx.arc(80, baseY + 10 * scale, 8 * scale, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (state === 'waiting') {
        ctx.beginPath();
        ctx.arc(80, baseY + 20 * scale, 7 * scale, Math.PI + 0.3, -0.3);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // ---- State extras ----
      if (state === 'thinking') {
        drawThoughtBubbles(ctx, t, baseY);
      } else if (state === 'deploying') {
        drawRocketTrail(ctx, t, baseY);
      } else if (state === 'waiting') {
        ctx.save();
        var ringPhase = (t * 1.5) % (Math.PI * 2);
        var ringScale = 0.5 + (ringPhase / (Math.PI * 2)) * 0.5;
        var ringAlpha = 1 - (ringPhase / (Math.PI * 2));
        ctx.globalAlpha = ringAlpha * 0.4;
        ctx.strokeStyle = theme.glow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(80, baseY, 35 * ringScale + 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.7 + Math.sin(t * 4) * 0.3;
        ctx.fillStyle = '#FF6B9D';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', 115, baseY - 28 + Math.sin(t * 2) * 3);
        ctx.restore();
      }

      // Accessories
      this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
    },

    // ---- Tool icon ----
    drawToolIcon: function(ctx, p) {
      var tool = p.tool, t = p.t;
      if (!tool) return;
      var info = TOOL_ICONS[tool];
      if (!info) return;

      var tx = 120 + Math.sin(t * 2) * 2;
      var ty = 55 + Math.sin(t * 2 + 1) * 2;
      var s = 3;

      ctx.save();
      ctx.fillStyle = info.color;

      switch(info.icon) {
        case 'pen':
          px(ctx, tx, ty, s, s*5);
          px(ctx, tx+s, ty-s, s, s);
          px(ctx, tx-s, ty+s*5, s*3, s);
          break;
        case 'book':
          px(ctx, tx-s*2, ty, s*5, s*4);
          px(ctx, tx, ty, s, s*4, '#fff');
          px(ctx, tx-s, ty+s, s, s*2, '#888');
          px(ctx, tx+s, ty+s, s, s*2, '#888');
          break;
        case 'lens':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx+4, ty+4, 6, 0, Math.PI*2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx+9, ty+9);
          ctx.lineTo(tx+14, ty+14);
          ctx.stroke();
          break;
        case 'terminal':
          px(ctx, tx-s*2, ty-s, s*6, s*4, '#222');
          px(ctx, tx-s, ty, s, s, '#4CD964');
          px(ctx, tx, ty+s, s, s, '#4CD964');
          px(ctx, tx+s, ty, s*2, s, '#888');
          break;
        case 'globe':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx+5, ty+5, 7, 0, Math.PI*2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx-2, ty+5);
          ctx.lineTo(tx+12, ty+5);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(tx+5, ty+5, 3, 7, 0, 0, Math.PI*2);
          ctx.stroke();
          break;
        case 'rod':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx, ty+12);
          ctx.lineTo(tx+4, ty);
          ctx.lineTo(tx+12, ty-2);
          ctx.stroke();
          ctx.strokeStyle = '#888';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx+12, ty-2);
          ctx.quadraticCurveTo(tx+14, ty+6, tx+10, ty+10);
          ctx.stroke();
          break;
        case 'scroll':
          px(ctx, tx-s, ty-s, s*4, s*5, '#F5D6A0');
          px(ctx, tx-s*2, ty-s, s, s*5, info.color);
          px(ctx, tx+s*3, ty-s, s, s*5, info.color);
          px(ctx, tx, ty, s*2, s, '#666');
          px(ctx, tx, ty+s*2, s*2, s, '#666');
          break;
        case 'compass':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx+5, ty+5, 7, 0, Math.PI*2);
          ctx.stroke();
          ctx.fillStyle = '#FF3B30';
          ctx.beginPath();
          ctx.moveTo(tx+5, ty-1);
          ctx.lineTo(tx+7, ty+5);
          ctx.lineTo(tx+3, ty+5);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.moveTo(tx+5, ty+11);
          ctx.lineTo(tx+7, ty+5);
          ctx.lineTo(tx+3, ty+5);
          ctx.fill();
          break;
        case 'bird':
          circle(ctx, tx+5, ty+3, 5, info.color);
          circle(ctx, tx+10, ty+2, 3, info.color);
          px(ctx, tx+12, ty+1, s, s/2, '#FF9500');
          ctx.save();
          ctx.globalAlpha = 0.7;
          ellipse(ctx, tx+3, ty + Math.sin(t*8)*2, 6, 3, info.color);
          ctx.restore();
          break;
      }
      ctx.restore();
    },

    // ---- Evolution aura (behind character) ----
    drawEvoAura: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var intensity = getGlowIntensity(evo.stage);
      if (intensity <= 0) return;

      var auraColor = theme.glow;
      ctx.save();

      var pulseR = 42 + Math.sin(t * 1.5) * 4;
      ctx.globalAlpha = intensity * (0.15 + Math.sin(t * 2) * 0.05);
      circle(ctx, 80, baseY, pulseR, auraColor);

      if (evo.stage === 'veteran' || evo.stage === 'master') {
        ctx.globalAlpha = intensity * 0.1;
        ctx.strokeStyle = auraColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(80, baseY, pulseR + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (evo.stage === 'master') {
        for (var i = 0; i < 4; i++) {
          var angle = t * 0.8 + (i * Math.PI / 2);
          var orbitR = pulseR + 6;
          var orbX = 80 + Math.cos(angle) * orbitR;
          var orbY = baseY + Math.sin(angle) * orbitR * 0.6;
          ctx.globalAlpha = 0.6 + Math.sin(t * 3 + i) * 0.3;
          circle(ctx, orbX, orbY, 2, '#FFD700');
        }
      }

      ctx.restore();
    },

    // ---- Equipped accessories ----
    drawAccessories: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var equipped = (evo && evo.equippedAccessories) || [];

      equipped.forEach(function(id) {
        switch (id) {
          case 'tiny-sparkle':   drawTinySparkle(ctx, t, baseY); break;
          case 'glow-ring':      drawGlowRing(ctx, t, baseY, theme); break;
          case 'hacker-hood':    drawHackerHood(ctx, t, baseY); break;
          case 'scholar-glasses':drawScholarGlasses(ctx, t, baseY); break;
          case 'guardian-shield':drawGuardianShield(ctx, t, baseY); break;
          case 'rocket-boots':   drawRocketBoots(ctx, t, baseY); break;
          case 'cyber-aura':     drawCyberAura(ctx, t, baseY); break;
          case 'wisdom-aura':    drawWisdomAura(ctx, t, baseY); break;
          case 'flame-aura':     drawFlameAura(ctx, t, baseY); break;
          case 'lightning-aura': drawLightningAura(ctx, t, baseY); break;
        }
      });
    },
  };
})();
