// =============================================
// Anima Theme: Pixel Pet
// White rectangular pixel creature with antenna
// =============================================
(function() {
  window.ANIMA_THEMES = window.ANIMA_THEMES || {};

  // ---- Color palette per state (antenna glow + expression cues) ----
  var stateThemes = {
    idle:        { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#5B8DEE', accent: '#E8DDD0', antenna: '#5B8DEE' },
    thinking:    { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#F5A623', accent: '#E8DDD0', antenna: '#F5A623' },
    coding:      { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#4CD964', accent: '#E8DDD0', antenna: '#4CD964' },
    researching: { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#AF52DE', accent: '#E8DDD0', antenna: '#AF52DE' },
    auditing:    { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#FFCC02', accent: '#E8DDD0', antenna: '#FFCC02' },
    waiting:     { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#FF6B9D', accent: '#E8DDD0', antenna: '#FF6B9D' },
    error:       { body: '#F8F0E8', eye: '#FF3B30', pupil: '#FF3B30', glow: '#FF3B30', accent: '#E8DDD0', antenna: '#FF3B30' },
    success:     { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#34C759', accent: '#E8DDD0', antenna: '#34C759' },
    listening:   { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#5AC8FA', accent: '#E8DDD0', antenna: '#5AC8FA' },
    speaking:    { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#BF5AF2', accent: '#E8DDD0', antenna: '#BF5AF2' },
    tool_use:    { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#FF9500', accent: '#E8DDD0', antenna: '#FF9500' },
    deploying:   { body: '#F8F0E8', eye: '#222', pupil: '#222', glow: '#FF6347', accent: '#E8DDD0', antenna: '#FF6347' },
    sleeping:    { body: '#E0D8D0', eye: '#888', pupil: '#888', glow: '#3A3A5C', accent: '#D0C8C0', antenna: '#3A3A5C' },
  };

  var domainTint = {
    coder:     { hue: 140, sat: 0.6 },
    scholar:   { hue: 270, sat: 0.5 },
    guardian:  { hue: 45,  sat: 0.7 },
    engineer:  { hue: 15,  sat: 0.6 },
    generalist: null,
  };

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

  var PX = 4; // pixel scale

  // ---- Helpers ----
  function px(ctx, x, y, w, h, color) {
    if (color) ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w || PX, h || PX);
  }

  function circle(ctx, cx, cy, r, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(ctx, x, y, w, h, r, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  // ---- Evolution helpers ----
  function getScale(stage) {
    switch (stage) {
      case 'hatchling': return 0.80;
      case 'juvenile':  return 0.88;
      case 'adult':     return 1.0;
      case 'veteran':   return 1.06;
      case 'master':    return 1.12;
      default: return 1.0;
    }
  }

  function getGlowIntensity(stage) {
    switch (stage) {
      case 'hatchling': return 0;
      case 'juvenile':  return 0.08;
      case 'adult':     return 0.15;
      case 'veteran':   return 0.3;
      case 'master':    return 0.45;
      default: return 0;
    }
  }

  // ---- Accessory draw functions for pixel pet ----
  function drawPetTinyBow(ctx, t, topY, cx) {
    ctx.save();
    ctx.fillStyle = '#FF6B9D';
    // Left loop
    ctx.beginPath();
    ctx.ellipse(cx - 6, topY - 4, 5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Right loop
    ctx.beginPath();
    ctx.ellipse(cx + 6, topY - 4, 5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Center knot
    circle(ctx, cx, topY - 3, 2, '#D4507E');
    ctx.restore();
  }

  function drawPetFlowerCrown(ctx, t, topY, cx) {
    ctx.save();
    var colors = ['#FF6B9D', '#FFCC02', '#5AC8FA', '#4CD964', '#AF52DE'];
    for (var i = 0; i < 5; i++) {
      var angle = (i / 5) * Math.PI - Math.PI * 0.1;
      var fx = cx - 16 + i * 8;
      var fy = topY - 3 + Math.sin(angle) * 2;
      circle(ctx, fx, fy, 3, colors[i]);
      circle(ctx, fx, fy, 1.5, '#FFD700');
    }
    ctx.restore();
  }

  function drawPetPixelHeadphones(ctx, t, topY, cx) {
    ctx.save();
    // Headband
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, topY - 2, 18, Math.PI, 0);
    ctx.stroke();
    // Left ear cup
    roundRect(ctx, cx - 22, topY - 4, 8, 12, 2, '#4CD964');
    // Right ear cup
    roundRect(ctx, cx + 14, topY - 4, 8, 12, 2, '#4CD964');
    ctx.restore();
  }

  function drawPetWizardHat(ctx, t, topY, cx) {
    ctx.save();
    // Hat cone
    ctx.fillStyle = '#2A2A6A';
    ctx.beginPath();
    ctx.moveTo(cx, topY - 28);
    ctx.lineTo(cx + 16, topY - 2);
    ctx.lineTo(cx - 16, topY - 2);
    ctx.closePath();
    ctx.fill();
    // Hat brim
    ctx.fillStyle = '#2A2A6A';
    ctx.beginPath();
    ctx.ellipse(cx, topY - 2, 20, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Star decoration
    ctx.fillStyle = '#FFD700';
    ctx.globalAlpha = 0.7 + Math.sin(t * 2) * 0.3;
    ctx.font = '8px serif';
    ctx.textAlign = 'center';
    ctx.fillText('\u2605', cx, topY - 12);
    ctx.restore();
  }

  function drawPetPixelHelmet(ctx, t, topY, cx) {
    ctx.save();
    // Helmet dome
    ctx.fillStyle = '#C0C0C0';
    ctx.beginPath();
    ctx.arc(cx, topY, 16, Math.PI, 0);
    ctx.fill();
    // Visor slit
    ctx.fillStyle = '#5AC8FA';
    ctx.globalAlpha = 0.6 + Math.sin(t * 3) * 0.2;
    ctx.fillRect(cx - 12, topY - 4, 24, 3);
    ctx.restore();
  }

  function drawPetPropellerCap(ctx, t, topY, cx) {
    ctx.save();
    // Cap
    roundRect(ctx, cx - 14, topY - 6, 28, 10, 3, '#FF9500');
    // Propeller hub
    circle(ctx, cx, topY - 8, 3, '#888');
    // Propeller blades (spinning)
    var angle = t * 8;
    ctx.fillStyle = '#FFD700';
    for (var i = 0; i < 3; i++) {
      var a = angle + (i * Math.PI * 2 / 3);
      ctx.save();
      ctx.translate(cx, topY - 8);
      ctx.rotate(a);
      ctx.fillRect(-1, -2, 12, 4);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPetCyberGlow(ctx, t, baseY) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#4CD964';
    ctx.lineWidth = 0.5;
    for (var i = 0; i < 5; i++) {
      var y = baseY - 25 + i * 10;
      var off = Math.sin(t * 2 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(45 + off, y);
      ctx.lineTo(115 + off, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    for (var j = 0; j < 6; j++) {
      var bx = 55 + ((t * 18 + j * 14) % 50);
      var by = baseY - 18 + Math.sin(t + j) * 20;
      ctx.fillStyle = j % 2 === 0 ? '#4CD964' : '#00FF88';
      ctx.fillRect(bx, by, 2, 2);
    }
    ctx.restore();
  }

  function drawPetWisdomGlow(ctx, t, baseY) {
    ctx.save();
    var runes = ['\u2727', '\u2726', '\u2606', '\u25C7'];
    ctx.font = '7px serif';
    ctx.fillStyle = '#AF52DE';
    for (var i = 0; i < 4; i++) {
      var angle = t * 0.5 + (i * Math.PI / 2);
      var rx = 80 + Math.cos(angle) * 40;
      var ry = baseY + Math.sin(angle) * 25;
      ctx.globalAlpha = 0.25 + Math.sin(t * 2 + i) * 0.15;
      ctx.fillText(runes[i], rx, ry);
    }
    ctx.restore();
  }

  function drawPetFlameGlow(ctx, t, baseY) {
    ctx.save();
    for (var i = 0; i < 6; i++) {
      var fx = 65 + (i * 9);
      var fy = baseY + 25 - ((t * 25 + i * 18) % 50);
      var fa = 1 - ((t * 25 + i * 18) % 50) / 50;
      ctx.globalAlpha = fa * 0.35;
      ctx.fillStyle = i % 3 === 0 ? '#FF3B30' : i % 3 === 1 ? '#FF9500' : '#FFCC02';
      circle(ctx, fx + Math.sin(t * 3 + i) * 2, fy, 2 + fa * 2);
    }
    ctx.restore();
  }

  function drawPetLightningGlow(ctx, t, baseY) {
    ctx.save();
    if (Math.sin(t * 5) > 0.7) {
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#00BFFF';
      ctx.lineWidth = 1.2;
      var lx = 50 + Math.random() * 60;
      ctx.beginPath();
      ctx.moveTo(lx, baseY - 30);
      ctx.lineTo(lx + 4, baseY - 16);
      ctx.lineTo(lx - 2, baseY - 12);
      ctx.lineTo(lx + 5, baseY);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    for (var i = 0; i < 4; i++) {
      if (Math.sin(t * 7 + i * 2) > 0.5) {
        ctx.fillStyle = '#00BFFF';
        circle(ctx, 80 + Math.cos(t * 2 + i * 1.2) * 30, baseY + Math.sin(t * 2 + i * 1.2) * 20, 1);
      }
    }
    ctx.restore();
  }

  // ================================================================
  // Theme object
  // ================================================================
  window.ANIMA_THEMES['pixel-pet'] = {
    id: 'pixel-pet',
    name: 'Pixel Pet',
    renderMode: 'procedural',
    stateThemes: stateThemes,
    domainTint: domainTint,

    init: function() {},
    destroy: function() {},

    getScale: getScale,
    getGlowIntensity: getGlowIntensity,

    drawCharacter: function(ctx, p) {
      var t = p.t, state = p.state, theme = p.theme, evo = p.evo;
      var scale = getScale(evo.stage);
      var bounce = Math.sin(t * 2.5) * 2;
      var breathe = Math.sin(t * 1.8) * 1;

      var baseY = 75 + bounce;
      var cx = 80; // center x

      // Body dimensions (rectangular pet)
      var bodyW = (28 + breathe) * scale;
      var bodyH = 20 * scale;
      var legH = 6 * scale;

      // ---- Shadow ----
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(cx, 142, bodyW * 0.7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ---- Evolution aura ----
      this.drawEvoAura(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });

      // ---- Legs (before body) ----
      var legW = 6 * scale;
      var legGap = 8 * scale;

      if (state === 'sleeping') {
        // Legs retracted (just tiny stubs)
        ctx.fillStyle = theme.accent;
        px(ctx, cx - legGap - legW/2, baseY + bodyH/2, legW, 2);
        px(ctx, cx + legGap - legW/2, baseY + bodyH/2, legW, 2);
      } else {
        // Walk cycle for active states
        var walkOffset = 0;
        if (state === 'coding' || state === 'researching' || state === 'tool_use') {
          walkOffset = Math.sin(t * 6) * 2;
        }
        ctx.fillStyle = theme.accent;
        // Left leg
        px(ctx, cx - legGap - legW/2, baseY + bodyH/2 + walkOffset, legW, legH);
        // Right leg
        px(ctx, cx + legGap - legW/2, baseY + bodyH/2 - walkOffset, legW, legH);

        // Feet (tiny darker rectangles)
        ctx.fillStyle = '#D0C0B0';
        px(ctx, cx - legGap - legW/2 - 1, baseY + bodyH/2 + legH + walkOffset - 1, legW + 2, 2);
        px(ctx, cx + legGap - legW/2 - 1, baseY + bodyH/2 + legH - walkOffset - 1, legW + 2, 2);
      }

      // ---- Main body (rounded rectangle) ----
      roundRect(ctx, cx - bodyW/2, baseY - bodyH/2, bodyW, bodyH, 6 * scale, theme.body);

      // Body bottom shadow
      ctx.save();
      ctx.globalAlpha = 0.08;
      roundRect(ctx, cx - bodyW/2 + 2, baseY + bodyH/4, bodyW - 4, bodyH/4, 3, '#000');
      ctx.restore();

      // Body top highlight
      ctx.save();
      ctx.globalAlpha = 0.2;
      roundRect(ctx, cx - bodyW/3, baseY - bodyH/2 + 2, bodyW * 2/3, bodyH/4, 3, '#fff');
      ctx.restore();

      // ---- Antenna ----
      var antennaH = 12 * scale;
      if (evo.stage === 'juvenile' || evo.stage === 'adult') antennaH = 14 * scale;
      if (evo.stage === 'veteran' || evo.stage === 'master') antennaH = 18 * scale;

      var antennaX = cx;
      var antennaTopY = baseY - bodyH/2 - antennaH;
      var antennaSway = Math.sin(t * 2) * 2;

      // Antenna stalk
      ctx.strokeStyle = '#C0B0A0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(antennaX, baseY - bodyH/2);
      ctx.quadraticCurveTo(antennaX + antennaSway, baseY - bodyH/2 - antennaH/2, antennaX + antennaSway, antennaTopY);
      ctx.stroke();

      // Antenna glow ball
      var glowPulse = 0.6 + Math.sin(t * 3) * 0.3;
      ctx.save();
      ctx.globalAlpha = glowPulse;
      circle(ctx, antennaX + antennaSway, antennaTopY, 4 * scale, theme.antenna);
      ctx.restore();
      // Inner bright spot
      ctx.save();
      ctx.globalAlpha = glowPulse * 0.6;
      circle(ctx, antennaX + antennaSway, antennaTopY, 2 * scale, '#fff');
      ctx.restore();

      // ---- Veteran+ domain trim ----
      if (evo.stage === 'veteran' || evo.stage === 'master') {
        var trimColor = theme.antenna;
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - bodyW/2 - 1, baseY - bodyH/2 - 1, bodyW + 2, bodyH + 2, 7 * scale);
        ctx.stroke();
        ctx.restore();
      }

      // ---- Master particle trail ----
      if (evo.stage === 'master') {
        ctx.save();
        for (var mi = 0; mi < 5; mi++) {
          var mx = cx + Math.sin(t * 1.5 + mi * 1.2) * (bodyW + 10);
          var my = baseY + Math.cos(t * 1.5 + mi * 1.2) * (bodyH + 8);
          ctx.globalAlpha = 0.3 + Math.sin(t * 3 + mi) * 0.2;
          circle(ctx, mx, my, 1.5, theme.antenna);
        }
        ctx.restore();
      }

      // ---- Eyes & Expression ----
      var eyeSpacing = 8 * scale;
      var eyeY = baseY - 2 * scale;

      if (state === 'sleeping') {
        // Closed eyes (Z-shaped lines)
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1.5;
        [-1, 1].forEach(function(side) {
          var ex = cx + side * eyeSpacing;
          ctx.beginPath();
          ctx.moveTo(ex - 3, eyeY - 1);
          ctx.lineTo(ex + 3, eyeY - 1);
          ctx.stroke();
        });
        // Zzz
        ctx.fillStyle = '#aaa';
        ctx.font = 'bold 10px monospace';
        ctx.globalAlpha = 0.4 + Math.sin(t * 1.5) * 0.3;
        ctx.fillText('z', cx + 22 + Math.sin(t) * 2, baseY - 20 + Math.sin(t * 0.8) * 3);
        ctx.font = 'bold 7px monospace';
        ctx.fillText('z', cx + 28 + Math.sin(t + 1) * 2, baseY - 28 + Math.sin(t * 0.8 + 1) * 3);
        ctx.globalAlpha = 1;
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      }

      if (state === 'error') {
        // X-eyes
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 2;
        [-1, 1].forEach(function(side) {
          var ex = cx + side * eyeSpacing;
          ctx.beginPath();
          ctx.moveTo(ex - 3, eyeY - 3);
          ctx.lineTo(ex + 3, eyeY + 3);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ex + 3, eyeY - 3);
          ctx.lineTo(ex - 3, eyeY + 3);
          ctx.stroke();
        });
        // Wavy frown
        ctx.beginPath();
        ctx.moveTo(cx - 6, baseY + 6 * scale);
        ctx.quadraticCurveTo(cx - 3, baseY + 9 * scale, cx, baseY + 6 * scale);
        ctx.quadraticCurveTo(cx + 3, baseY + 3 * scale, cx + 6, baseY + 6 * scale);
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Rain cloud
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#888';
        circle(ctx, cx - 5, baseY - bodyH/2 - 20, 6);
        circle(ctx, cx + 3, baseY - bodyH/2 - 22, 7);
        circle(ctx, cx + 10, baseY - bodyH/2 - 19, 5);
        // Rain drops
        ctx.fillStyle = '#5AC8FA';
        for (var ri = 0; ri < 3; ri++) {
          var rdrop = ((t * 40 + ri * 15) % 20);
          ctx.globalAlpha = 0.4 * (1 - rdrop / 20);
          px(ctx, cx - 6 + ri * 7, baseY - bodyH/2 - 12 + rdrop, 1, 3);
        }
        ctx.restore();
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      }

      if (state === 'success') {
        // Star eyes
        ctx.fillStyle = theme.eye;
        ctx.font = (6 * scale) + 'px serif';
        ctx.textAlign = 'center';
        ctx.fillText('\u2605', cx - eyeSpacing, eyeY + 2);
        ctx.fillText('\u2605', cx + eyeSpacing, eyeY + 2);
        // Big U smile
        ctx.beginPath();
        ctx.arc(cx, baseY + 4 * scale, 6 * scale, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Hearts float up
        ctx.save();
        ctx.fillStyle = '#FF6B9D';
        for (var hi = 0; hi < 3; hi++) {
          var hx = cx - 15 + hi * 15;
          var hy = baseY - bodyH/2 - 10 - ((t * 20 + hi * 12) % 30);
          ctx.globalAlpha = 0.6 * (1 - ((t * 20 + hi * 12) % 30) / 30);
          ctx.font = '8px serif';
          ctx.fillText('\u2764', hx, hy);
        }
        ctx.restore();
        this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
        return;
      }

      // ---- Normal eyes ----
      var blink = Math.sin(t * 0.7) > 0.95;
      var pupilOffsetX = 0, pupilOffsetY = 0;
      var eyeW = 4 * scale, eyeH = 4 * scale;

      if (state === 'thinking') {
        // Spiral pupils (drawn as rotating dots)
        pupilOffsetX = Math.sin(t * 0.5) * 1.5;
        pupilOffsetY = -1;
      } else if (state === 'coding') {
        eyeW = 3 * scale; eyeH = 3 * scale;
        pupilOffsetY = 1;
      } else if (state === 'researching') {
        eyeW = 5 * scale; eyeH = 5 * scale;
        pupilOffsetX = Math.sin(t * 2) * 2;
      } else if (state === 'listening') {
        eyeW = 5 * scale; eyeH = 5 * scale;
      } else if (state === 'speaking') {
        eyeW = 3 * scale;
      } else if (state === 'waiting') {
        pupilOffsetX = Math.sin(t * 3) * 2;
        pupilOffsetY = Math.abs(Math.sin(t * 3));
      } else if (state === 'deploying') {
        pupilOffsetY = -2;
        eyeW = 5 * scale;
      } else if (state === 'auditing') {
        eyeH = 3 * scale; // squinting
      }

      if (!blink) {
        [-1, 1].forEach(function(side) {
          var ex = cx + side * eyeSpacing;
          // Round pixel eyes
          circle(ctx, ex + pupilOffsetX, eyeY + pupilOffsetY, eyeW / 2, theme.eye);
          // Eye glint
          ctx.save();
          ctx.globalAlpha = 0.6;
          circle(ctx, ex + pupilOffsetX + 1, eyeY + pupilOffsetY - 1, 1 * scale, '#fff');
          ctx.restore();
        });
      } else {
        // Blink — small horizontal lines
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1.5;
        [-1, 1].forEach(function(side) {
          var ex = cx + side * eyeSpacing;
          ctx.beginPath();
          ctx.moveTo(ex - 3 * scale, eyeY);
          ctx.lineTo(ex + 3 * scale, eyeY);
          ctx.stroke();
        });
      }

      // ---- Mouth ----
      if (state === 'speaking') {
        // Open/close rectangle mouth
        var mouthOpen = Math.abs(Math.sin(t * 6)) * 3;
        ctx.fillStyle = theme.eye;
        ctx.fillRect(cx - 3, baseY + 5 * scale, 6, mouthOpen + 1);
      } else if (state === 'idle' || state === 'listening') {
        // ^^ soft smile
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 4, baseY + 5 * scale);
        ctx.lineTo(cx - 1, baseY + 7 * scale);
        ctx.lineTo(cx + 1, baseY + 7 * scale);
        ctx.lineTo(cx + 4, baseY + 5 * scale);
        ctx.stroke();
      } else if (state === 'coding' || state === 'auditing') {
        // Flat --
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 4, baseY + 6 * scale);
        ctx.lineTo(cx + 4, baseY + 6 * scale);
        ctx.stroke();
      } else if (state === 'thinking') {
        // Small o
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, baseY + 6 * scale, 2 * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state === 'waiting') {
        // o surprised
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, baseY + 6 * scale, 3 * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state === 'deploying') {
        // Small open looking up
        ctx.beginPath();
        ctx.arc(cx, baseY + 5 * scale, 4 * scale, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = theme.eye;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // ---- State extras ----
      if (state === 'thinking') {
        // ?! particles float up
        ctx.save();
        ctx.fillStyle = theme.antenna;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        var symbols = ['?', '!', '?'];
        for (var si = 0; si < 3; si++) {
          var sy = baseY - bodyH/2 - 8 - ((t * 15 + si * 12) % 25);
          var sx = cx + 15 + si * 8 + Math.sin(t + si) * 3;
          ctx.globalAlpha = 0.5 * (1 - ((t * 15 + si * 12) % 25) / 25);
          ctx.fillText(symbols[si], sx, sy);
        }
        ctx.restore();
      } else if (state === 'waiting') {
        // Foot-tap animation (extra bounce on one leg)
        var tapPhase = (t * 4) % (Math.PI * 2);
        if (tapPhase < Math.PI) {
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = '#FF6B9D';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('!', cx + 25, baseY - 18 + Math.sin(t * 2) * 2);
          ctx.restore();
        }
      } else if (state === 'deploying') {
        // Wing flaps on sides
        ctx.save();
        var wingFlap = Math.sin(t * 8) * 4;
        ctx.fillStyle = theme.antenna;
        ctx.globalAlpha = 0.4;
        // Left wing
        ctx.beginPath();
        ctx.moveTo(cx - bodyW/2, baseY - 2);
        ctx.lineTo(cx - bodyW/2 - 10 - wingFlap, baseY - 8);
        ctx.lineTo(cx - bodyW/2 - 5, baseY + 4);
        ctx.fill();
        // Right wing
        ctx.beginPath();
        ctx.moveTo(cx + bodyW/2, baseY - 2);
        ctx.lineTo(cx + bodyW/2 + 10 + wingFlap, baseY - 8);
        ctx.lineTo(cx + bodyW/2 + 5, baseY + 4);
        ctx.fill();
        ctx.restore();
      }

      // ---- Accessories ----
      this.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
    },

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
          break;
        case 'rod':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx, ty+12);
          ctx.lineTo(tx+4, ty);
          ctx.lineTo(tx+12, ty-2);
          ctx.stroke();
          break;
        case 'scroll':
          px(ctx, tx-s, ty-s, s*4, s*5, '#F5D6A0');
          px(ctx, tx-s*2, ty-s, s, s*5, info.color);
          px(ctx, tx+s*3, ty-s, s, s*5, info.color);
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
          break;
        case 'bird':
          circle(ctx, tx+5, ty+3, 5, info.color);
          circle(ctx, tx+10, ty+2, 3, info.color);
          px(ctx, tx+12, ty+1, s, s/2, '#FF9500');
          break;
      }
      ctx.restore();
    },

    drawEvoAura: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var intensity = getGlowIntensity(evo.stage);
      if (intensity <= 0) return;

      var auraColor = theme.antenna || theme.glow;
      ctx.save();

      var pulseR = 36 + Math.sin(t * 1.5) * 3;
      ctx.globalAlpha = intensity * (0.1 + Math.sin(t * 2) * 0.04);
      circle(ctx, 80, baseY, pulseR, auraColor);

      if (evo.stage === 'veteran' || evo.stage === 'master') {
        ctx.globalAlpha = intensity * 0.08;
        ctx.strokeStyle = auraColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(80, baseY, pulseR + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (evo.stage === 'master') {
        for (var i = 0; i < 3; i++) {
          var angle = t * 0.8 + (i * Math.PI * 2 / 3);
          var orbitR = pulseR + 5;
          var ox = 80 + Math.cos(angle) * orbitR;
          var oy = baseY + Math.sin(angle) * orbitR * 0.5;
          ctx.globalAlpha = 0.5 + Math.sin(t * 3 + i) * 0.3;
          circle(ctx, ox, oy, 1.5, '#FFD700');
        }
      }

      ctx.restore();
    },

    drawAccessories: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var equipped = (evo && evo.equippedAccessories) || [];
      var scale = getScale(evo.stage);
      var bodyH = 20 * scale;
      var cx = 80;
      var topY = baseY - bodyH/2;

      equipped.forEach(function(id) {
        switch (id) {
          case 'pet-tiny-bow':        drawPetTinyBow(ctx, t, topY, cx); break;
          case 'pet-flower-crown':    drawPetFlowerCrown(ctx, t, topY, cx); break;
          case 'pet-pixel-headphones':drawPetPixelHeadphones(ctx, t, topY, cx); break;
          case 'pet-wizard-hat':      drawPetWizardHat(ctx, t, topY, cx); break;
          case 'pet-pixel-helmet':    drawPetPixelHelmet(ctx, t, topY, cx); break;
          case 'pet-propeller-cap':   drawPetPropellerCap(ctx, t, topY, cx); break;
          case 'pet-cyber-glow':      drawPetCyberGlow(ctx, t, baseY); break;
          case 'pet-wisdom-glow':     drawPetWisdomGlow(ctx, t, baseY); break;
          case 'pet-flame-glow':      drawPetFlameGlow(ctx, t, baseY); break;
          case 'pet-lightning-glow':  drawPetLightningGlow(ctx, t, baseY); break;
        }
      });
    },
  };
})();
