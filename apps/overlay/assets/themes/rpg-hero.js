// =============================================
// Anima Theme: RPG Hero
// Procedurally generated pixel-art RPG character
// with class evolution and sprite-sheet-style animation
// =============================================
(function() {
  window.ANIMA_THEMES = window.ANIMA_THEMES || {};

  // ---- State color palette ----
  var stateThemes = {
    idle:        { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#5B8DEE', accent: '#6B4C2A', weapon: '#888' },
    thinking:    { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#F5A623', accent: '#6B4C2A', weapon: '#888' },
    coding:      { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#4CD964', accent: '#6B4C2A', weapon: '#888' },
    researching: { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#AF52DE', accent: '#6B4C2A', weapon: '#888' },
    auditing:    { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#FFCC02', accent: '#6B4C2A', weapon: '#888' },
    waiting:     { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#FF6B9D', accent: '#6B4C2A', weapon: '#888' },
    error:       { body: '#8B6C4A', eye: '#fff', pupil: '#FF3B30', glow: '#FF3B30', accent: '#6B4C2A', weapon: '#888' },
    success:     { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#34C759', accent: '#6B4C2A', weapon: '#888' },
    listening:   { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#5AC8FA', accent: '#6B4C2A', weapon: '#888' },
    speaking:    { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#BF5AF2', accent: '#6B4C2A', weapon: '#888' },
    tool_use:    { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#FF9500', accent: '#6B4C2A', weapon: '#888' },
    deploying:   { body: '#8B6C4A', eye: '#fff', pupil: '#222', glow: '#FF6347', accent: '#6B4C2A', weapon: '#888' },
    sleeping:    { body: '#5A4A3A', eye: '#555', pupil: '#333', glow: '#2A2A4A', accent: '#4A3A2A', weapon: '#666' },
  };

  var domainTint = {
    coder:     { hue: 140, sat: 0.6 },
    scholar:   { hue: 270, sat: 0.5 },
    guardian:  { hue: 45,  sat: 0.7 },
    engineer:  { hue: 15,  sat: 0.6 },
    generalist: null,
  };

  // Fantasy-themed tool icons
  var TOOL_ICONS = {
    Edit:      { icon: 'quill',       color: '#4CD964' },
    Write:     { icon: 'quill',       color: '#4CD964' },
    Read:      { icon: 'spellbook',   color: '#AF52DE' },
    Glob:      { icon: 'compass',     color: '#AF52DE' },
    Grep:      { icon: 'lens',        color: '#AF52DE' },
    WebFetch:  { icon: 'crystal',     color: '#5AC8FA' },
    WebSearch: { icon: 'crystal',     color: '#5AC8FA' },
    Bash:      { icon: 'sword',       color: '#FF6347' },
    Task:      { icon: 'pigeon',      color: '#F5A623' },
  };

  // ---- Class progression by stage ----
  var CLASS_CONFIG = {
    hatchling: { name: 'Villager',    tunic: '#A08060', weapon: 'stick',  hat: null },
    juvenile:  { name: 'Apprentice',  tunic: '#4A6FA5', weapon: 'sword',  hat: null },
    adult:     { name: 'Warrior',     tunic: '#7A7A7A', weapon: 'sword',  hat: 'helm' },
    veteran:   { name: 'Mage',        tunic: '#5C2D91', weapon: 'staff',  hat: 'hood' },
    master:    { name: 'Champion',    tunic: '#C09020', weapon: 'staff',  hat: 'crown' },
  };

  // Domain-specific master class colors
  var DOMAIN_MASTER = {
    coder:      { tunic: '#1A3A2A', name: 'Technomancer', staffGlow: '#4CD964' },
    scholar:    { tunic: '#2A1A4A', name: 'Archmage',     staffGlow: '#AF52DE' },
    guardian:   { tunic: '#4A3A1A', name: 'Paladin',      staffGlow: '#FFD700' },
    engineer:   { tunic: '#4A1A0A', name: 'Artificer',    staffGlow: '#FF6347' },
    generalist: { tunic: '#C09020', name: 'Champion',     staffGlow: '#5B8DEE' },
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

  function roundRect(ctx, x, y, w, h, r, color) {
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function getScale(stage) {
    switch (stage) {
      case 'hatchling': return 0.82;
      case 'juvenile':  return 0.90;
      case 'adult':     return 1.0;
      case 'veteran':   return 1.05;
      case 'master':    return 1.1;
      default: return 1.0;
    }
  }

  function getGlowIntensity(stage) {
    switch (stage) {
      case 'hatchling': return 0;
      case 'juvenile':  return 0.08;
      case 'adult':     return 0.18;
      case 'veteran':   return 0.32;
      case 'master':    return 0.5;
      default: return 0;
    }
  }

  function getClassConfig(stage, domain) {
    var config = CLASS_CONFIG[stage] || CLASS_CONFIG.hatchling;
    if (stage === 'master' && DOMAIN_MASTER[domain]) {
      var dm = DOMAIN_MASTER[domain];
      return Object.assign({}, config, { tunic: dm.tunic, name: dm.name, staffGlow: dm.staffGlow });
    }
    return config;
  }

  // ---- Draw the RPG character ----
  function drawRPGCharacter(ctx, t, state, theme, evo, self) {
    var scale = getScale(evo.stage);
    var classConf = getClassConfig(evo.stage, evo.primaryDomain);
    var bounce = Math.sin(t * 2) * 2;
    var breathe = Math.sin(t * 1.5) * 1;
    var baseY = 78 + bounce;
    var cx = 80;

    // Animation frame for walk cycle
    var walkFrame = Math.floor(t * 4) % 4;
    var isActive = ['coding', 'researching', 'tool_use', 'auditing', 'deploying'].indexOf(state) >= 0;

    // ---- Shadow ----
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, 140, 14 * scale, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ---- Evolution aura ----
    self.drawEvoAura(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });

    // ---- Legs (2-frame walk cycle) ----
    var legW = 5 * scale;
    var legH = 14 * scale;
    var legY = baseY + 12 * scale;
    var legSpread = 5 * scale;
    var legAnim = isActive ? Math.sin(t * 6) * 3 : 0;

    // Boots
    ctx.fillStyle = '#5A3A1A';
    px(ctx, cx - legSpread - legW/2, legY + legAnim, legW, legH);
    px(ctx, cx + legSpread - legW/2, legY - legAnim, legW, legH);
    // Boot soles
    ctx.fillStyle = '#3A2A1A';
    px(ctx, cx - legSpread - legW/2 - 1, legY + legH + legAnim - 2, legW + 2, 3);
    px(ctx, cx + legSpread - legW/2 - 1, legY + legH - legAnim - 2, legW + 2, 3);

    // ---- Body / Tunic ----
    var bodyW = 22 * scale;
    var bodyH = 18 * scale;
    roundRect(ctx, cx - bodyW/2, baseY - bodyH/2 + 4, bodyW, bodyH, 3, classConf.tunic);

    // Belt
    ctx.fillStyle = '#3A2A1A';
    px(ctx, cx - bodyW/2 + 2, baseY + bodyH/2 - 2, bodyW - 4, 3);
    // Belt buckle
    ctx.fillStyle = '#FFD700';
    px(ctx, cx - 2, baseY + bodyH/2 - 2, 4, 3);

    // Tunic highlights
    ctx.save();
    ctx.globalAlpha = 0.15;
    px(ctx, cx - bodyW/2 + 3, baseY - bodyH/2 + 6, bodyW/3, bodyH - 6, '#fff');
    ctx.restore();

    // ---- Arms ----
    var armW = 4 * scale;
    var armH = 12 * scale;
    // Skin color
    var skinColor = '#D4A574';

    // Left arm (weapon side)
    var leftArmAngle = 0;
    if (state === 'coding') leftArmAngle = Math.sin(t * 6) * 0.2;
    else if (state === 'thinking') leftArmAngle = -0.3;
    else if (state === 'success') leftArmAngle = -0.8 - Math.abs(Math.sin(t * 4)) * 0.5;

    ctx.save();
    ctx.translate(cx - bodyW/2 - 1, baseY);
    ctx.rotate(leftArmAngle);
    px(ctx, -armW, 0, armW, armH, skinColor);
    ctx.restore();

    // Right arm
    var rightArmAngle = 0;
    if (state === 'speaking') rightArmAngle = Math.sin(t * 3) * 0.3;
    else if (state === 'success') rightArmAngle = 0.8 + Math.abs(Math.sin(t * 4)) * 0.5;

    ctx.save();
    ctx.translate(cx + bodyW/2 + 1, baseY);
    ctx.rotate(rightArmAngle);
    px(ctx, 0, 0, armW, armH, skinColor);
    ctx.restore();

    // ---- Head ----
    var headR = 12 * scale;
    // Skin
    circle(ctx, cx, baseY - 12 * scale, headR, skinColor);

    // ---- Hat / Headgear ----
    if (classConf.hat === 'helm') {
      // Iron helmet
      ctx.fillStyle = '#808080';
      ctx.beginPath();
      ctx.arc(cx, baseY - 14 * scale, headR + 2, Math.PI, 0);
      ctx.fill();
      // Visor
      ctx.fillStyle = '#606060';
      px(ctx, cx - headR, baseY - 14 * scale, headR * 2, 3);
      // Nose guard
      px(ctx, cx - 1, baseY - 14 * scale, 2, 6 * scale, '#707070');
    } else if (classConf.hat === 'hood') {
      // Mage hood
      ctx.fillStyle = classConf.tunic;
      ctx.beginPath();
      ctx.arc(cx, baseY - 14 * scale, headR + 3, Math.PI * 1.15, Math.PI * -0.15);
      ctx.lineTo(cx + headR + 5, baseY - 6 * scale);
      ctx.lineTo(cx - headR - 5, baseY - 6 * scale);
      ctx.fill();
      // Hood edge
      ctx.strokeStyle = '#ffffff22';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, baseY - 14 * scale, headR + 3, Math.PI * 1.15, Math.PI * -0.15);
      ctx.stroke();
    } else if (classConf.hat === 'crown') {
      // Crown
      ctx.fillStyle = '#FFD700';
      var crownY = baseY - 14 * scale - headR - 1;
      ctx.beginPath();
      ctx.moveTo(cx - 10, crownY + 8);
      ctx.lineTo(cx - 10, crownY + 2);
      ctx.lineTo(cx - 7, crownY + 5);
      ctx.lineTo(cx - 4, crownY);
      ctx.lineTo(cx, crownY + 4);
      ctx.lineTo(cx + 4, crownY);
      ctx.lineTo(cx + 7, crownY + 5);
      ctx.lineTo(cx + 10, crownY + 2);
      ctx.lineTo(cx + 10, crownY + 8);
      ctx.closePath();
      ctx.fill();
      // Gems
      circle(ctx, cx, crownY + 3, 1.5, '#FF3B30');
      circle(ctx, cx - 6, crownY + 4, 1, '#5B8DEE');
      circle(ctx, cx + 6, crownY + 4, 1, '#4CD964');
    }

    // Hair (if no hat — hatchling/juvenile)
    if (!classConf.hat) {
      ctx.fillStyle = '#5A3A1A';
      ctx.beginPath();
      ctx.arc(cx, baseY - 16 * scale, headR - 1, Math.PI * 1.2, Math.PI * -0.2);
      ctx.fill();
      // Side hair tufts
      px(ctx, cx - headR - 1, baseY - 12 * scale, 3, 6 * scale, '#5A3A1A');
      px(ctx, cx + headR - 2, baseY - 12 * scale, 3, 6 * scale, '#5A3A1A');
    }

    // ---- Eyes ----
    var eyeSpacing = 6 * scale;
    var eyeY = baseY - 12 * scale;
    var blink = Math.sin(t * 0.7) > 0.95;

    if (state === 'sleeping') {
      // Lying down indication — closed eyes, peaceful
      ctx.strokeStyle = theme.eye;
      ctx.lineWidth = 1.5;
      [-1, 1].forEach(function(side) {
        var ex = cx + side * eyeSpacing;
        ctx.beginPath();
        ctx.moveTo(ex - 3, eyeY);
        ctx.lineTo(ex + 3, eyeY);
        ctx.stroke();
      });
      // Zzz
      ctx.fillStyle = '#aaa';
      ctx.font = 'bold 10px monospace';
      ctx.globalAlpha = 0.5 + Math.sin(t * 1.5) * 0.3;
      ctx.fillText('Z', cx + 20 + Math.sin(t) * 2, baseY - 30 + Math.sin(t * 0.8) * 3);
      ctx.font = 'bold 7px monospace';
      ctx.fillText('z', cx + 26 + Math.sin(t + 1) * 2, baseY - 38 + Math.sin(t * 0.8 + 1) * 3);
      ctx.globalAlpha = 1;
      self.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
      return;
    }

    if (state === 'error') {
      // Stumble — X-eyes
      ctx.strokeStyle = theme.pupil;
      ctx.lineWidth = 2;
      [-1, 1].forEach(function(side) {
        var ex = cx + side * eyeSpacing;
        ctx.beginPath();
        ctx.moveTo(ex - 3, eyeY - 2);
        ctx.lineTo(ex + 3, eyeY + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ex + 3, eyeY - 2);
        ctx.lineTo(ex - 3, eyeY + 2);
        ctx.stroke();
      });
      // Sweat drop
      ctx.save();
      ctx.fillStyle = '#5AC8FA';
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + headR + 2, eyeY - 4);
      ctx.quadraticCurveTo(cx + headR + 5, eyeY, cx + headR + 2, eyeY + 4);
      ctx.quadraticCurveTo(cx + headR - 1, eyeY, cx + headR + 2, eyeY - 4);
      ctx.fill();
      ctx.restore();
      self.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
      return;
    }

    if (state === 'success') {
      // Happy eyes (^_^)
      ctx.strokeStyle = theme.pupil;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      [-1, 1].forEach(function(side) {
        var ex = cx + side * eyeSpacing;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 3 * scale, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      });
      // Jump effect — character goes up
      // Stars
      ctx.save();
      ctx.fillStyle = '#FFD700';
      var stars = [
        { x: cx - 20, y: baseY - 35, phase: 0 },
        { x: cx + 20, y: baseY - 30, phase: 1.5 },
        { x: cx, y: baseY - 40, phase: 3 },
      ];
      stars.forEach(function(s) {
        var a = Math.sin(t * 3 + s.phase);
        if (a > 0) {
          ctx.globalAlpha = a * 0.7;
          ctx.font = '8px serif';
          ctx.textAlign = 'center';
          ctx.fillText('\u2605', s.x, s.y + Math.sin(t + s.phase) * 3);
        }
      });
      ctx.restore();
      self.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
      return;
    }

    // Normal eyes
    if (!blink) {
      var pupilOX = 0, pupilOY = 0;
      if (state === 'thinking') { pupilOY = -2; pupilOX = Math.sin(t * 0.5) * 1.5; }
      else if (state === 'researching') { pupilOX = Math.sin(t * 2) * 2; }
      else if (state === 'waiting') { pupilOX = Math.sin(t * 3) * 2; }
      else if (state === 'deploying') { pupilOY = -2; }

      [-1, 1].forEach(function(side) {
        var ex = cx + side * eyeSpacing;
        circle(ctx, ex, eyeY, 3 * scale, theme.eye);
        circle(ctx, ex + pupilOX, eyeY + pupilOY, 1.5 * scale, theme.pupil);
        ctx.save();
        ctx.globalAlpha = 0.7;
        circle(ctx, ex + pupilOX + 1, eyeY + pupilOY - 1, 0.8 * scale, '#fff');
        ctx.restore();
      });
    } else {
      ctx.strokeStyle = theme.pupil;
      ctx.lineWidth = 1.5;
      [-1, 1].forEach(function(side) {
        var ex = cx + side * eyeSpacing;
        ctx.beginPath();
        ctx.moveTo(ex - 3, eyeY);
        ctx.lineTo(ex + 3, eyeY);
        ctx.stroke();
      });
    }

    // ---- Mouth ----
    var mouthY = baseY - 6 * scale;
    if (state === 'speaking') {
      var mouthOpen = Math.abs(Math.sin(t * 6)) * 2;
      ctx.fillStyle = '#8B4513';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY, 3, 1 + mouthOpen, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (state === 'thinking') {
      // Small 'hmm' mouth
      ctx.beginPath();
      ctx.arc(cx, mouthY, 2 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = '#8B4513';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // Default small smile
      ctx.beginPath();
      ctx.arc(cx, mouthY - 1, 4 * scale, 0.2, Math.PI - 0.2);
      ctx.strokeStyle = '#8B4513';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ---- Weapon (held in left hand) ----
    var weaponX = cx - bodyW/2 - armW - 2;
    var weaponY = baseY - 2;

    if (classConf.weapon === 'stick') {
      // Simple wooden stick
      ctx.strokeStyle = '#8B6C4A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(weaponX, weaponY);
      ctx.lineTo(weaponX - 2, weaponY + 18);
      ctx.stroke();
    } else if (classConf.weapon === 'sword') {
      // Sword
      ctx.fillStyle = '#C0C0C0';
      px(ctx, weaponX - 1, weaponY - 8, 2, 16); // blade
      ctx.fillStyle = '#FFD700';
      px(ctx, weaponX - 4, weaponY + 8, 8, 2); // crossguard
      ctx.fillStyle = '#8B4513';
      px(ctx, weaponX - 1, weaponY + 10, 2, 5); // grip
    } else if (classConf.weapon === 'staff') {
      // Magic staff
      ctx.strokeStyle = '#5A3A1A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(weaponX, weaponY - 10);
      ctx.lineTo(weaponX - 1, weaponY + 20);
      ctx.stroke();
      // Staff orb
      var staffGlowColor = (classConf.staffGlow) || theme.glow;
      ctx.save();
      ctx.globalAlpha = 0.6 + Math.sin(t * 3) * 0.3;
      circle(ctx, weaponX, weaponY - 13, 4, staffGlowColor);
      ctx.globalAlpha = 0.3;
      circle(ctx, weaponX, weaponY - 13, 7, staffGlowColor);
      ctx.restore();
    }

    // ---- State extras ----
    if (state === 'thinking') {
      // ? bubble
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = 0.7;
      circle(ctx, cx + 22, baseY - 35, 8);
      circle(ctx, cx + 18, baseY - 25, 4);
      circle(ctx, cx + 16, baseY - 20, 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.glow;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', cx + 22, baseY - 32);
      ctx.restore();
    } else if (state === 'coding') {
      // Small desk/typing indication
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#5A3A1A';
      px(ctx, cx - 15, baseY + 10, 30, 2); // desk surface
      // Typing particles
      ctx.fillStyle = '#4CD964';
      ctx.globalAlpha = 0.5;
      for (var ci = 0; ci < 3; ci++) {
        if (Math.sin(t * 8 + ci * 2) > 0.3) {
          px(ctx, cx - 8 + ci * 6 + Math.random() * 2, baseY + 6 + Math.random() * 2, 2, 2);
        }
      }
      ctx.restore();
    } else if (state === 'researching') {
      // Reading scroll
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#F5D6A0';
      px(ctx, cx + bodyW/2 + 4, baseY - 5, 10, 14);
      ctx.fillStyle = '#8B6C4A';
      px(ctx, cx + bodyW/2 + 3, baseY - 6, 12, 2);
      px(ctx, cx + bodyW/2 + 3, baseY + 9, 12, 2);
      // Text lines
      ctx.fillStyle = '#666';
      for (var ri = 0; ri < 3; ri++) {
        px(ctx, cx + bodyW/2 + 6, baseY - 2 + ri * 3, 6, 1);
      }
      ctx.restore();
    } else if (state === 'deploying') {
      // Rocket/launch particles underneath
      var launchColors = ['#FF6347', '#FF9500', '#FFCC02'];
      ctx.save();
      for (var di = 0; di < 4; di++) {
        ctx.globalAlpha = 0.4 - di * 0.08;
        ctx.fillStyle = launchColors[di % 3];
        circle(ctx, cx - 5 + Math.random() * 10, 135 + di * 3, 3 + Math.random() * 2);
      }
      ctx.restore();
    } else if (state === 'waiting') {
      // Foot-tap + exclamation
      ctx.save();
      ctx.fillStyle = '#FF6B9D';
      ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.3;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', cx + 25, baseY - 25 + Math.sin(t * 2) * 2);
      ctx.restore();
    }

    // ---- Accessories ----
    self.drawAccessories(ctx, { t: t, baseY: baseY, theme: theme, evo: evo });
  }

  // ---- Accessory draw functions for RPG Hero ----
  function drawRpgWoodenShield(ctx, t, baseY, cx) {
    ctx.save();
    var sx = cx + 22 + Math.sin(t * 1.5);
    var sy = baseY + 4;
    // Shield body
    ctx.fillStyle = '#8B6C4A';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 8);
    ctx.lineTo(sx + 8, sy - 6);
    ctx.lineTo(sx + 8, sy + 4);
    ctx.lineTo(sx, sy + 8);
    ctx.lineTo(sx - 8, sy + 4);
    ctx.lineTo(sx - 8, sy - 6);
    ctx.closePath();
    ctx.fill();
    // Wooden planks
    ctx.strokeStyle = '#6B4C2A';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 8);
    ctx.lineTo(sx, sy + 8);
    ctx.stroke();
    // Metal boss
    circle(ctx, sx, sy, 2, '#888');
    ctx.restore();
  }

  function drawRpgIronHelm(ctx, t, baseY, scale) {
    ctx.save();
    var cx = 80;
    var headR = 12 * scale;
    ctx.fillStyle = '#A0A0B0';
    ctx.beginPath();
    ctx.arc(cx, baseY - 14 * scale, headR + 3, Math.PI, 0);
    ctx.fill();
    // Visor
    ctx.fillStyle = '#707080';
    px(ctx, cx - headR - 1, baseY - 15 * scale, headR * 2 + 2, 4);
    // Plume
    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 14 * scale - headR - 2);
    ctx.quadraticCurveTo(cx + 8, baseY - 14 * scale - headR - 10, cx + 15, baseY - 14 * scale - headR - 4 + Math.sin(t * 3) * 2);
    ctx.quadraticCurveTo(cx + 8, baseY - 14 * scale - headR - 6, cx, baseY - 14 * scale - headR);
    ctx.fill();
    ctx.restore();
  }

  function drawRpgCyberVisor(ctx, t, baseY, scale) {
    ctx.save();
    var cx = 80;
    var eyeY = baseY - 12 * scale;
    // Visor
    ctx.fillStyle = '#1A3A2A';
    ctx.globalAlpha = 0.8;
    roundRect(ctx, cx - 14, eyeY - 4, 28, 8, 3);
    // Scanner line
    ctx.fillStyle = '#4CD964';
    ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.3;
    var scanX = cx - 10 + ((t * 20) % 20);
    px(ctx, scanX, eyeY - 2, 2, 4);
    ctx.restore();
  }

  function drawRpgEnchantedTome(ctx, t, baseY, cx) {
    ctx.save();
    var bx = cx + 22;
    var by = baseY;
    // Book
    ctx.fillStyle = '#2A1A4A';
    roundRect(ctx, bx - 6, by - 8, 12, 16, 2);
    // Pages
    ctx.fillStyle = '#F5D6A0';
    px(ctx, bx - 4, by - 6, 8, 12);
    // Glowing rune
    ctx.fillStyle = '#AF52DE';
    ctx.globalAlpha = 0.6 + Math.sin(t * 2) * 0.3;
    ctx.font = '8px serif';
    ctx.textAlign = 'center';
    ctx.fillText('\u2726', bx, by + 2);
    // Floating sparkles
    ctx.fillStyle = '#AF52DE';
    for (var i = 0; i < 3; i++) {
      var sx = bx + Math.sin(t * 1.5 + i * 2) * 8;
      var sy = by - 10 - ((t * 12 + i * 8) % 15);
      ctx.globalAlpha = 0.4 * (1 - ((t * 12 + i * 8) % 15) / 15);
      circle(ctx, sx, sy, 1);
    }
    ctx.restore();
  }

  function drawRpgGoldenShield(ctx, t, baseY, cx) {
    ctx.save();
    var sx = cx + 24 + Math.sin(t * 1.5);
    var sy = baseY + 2;
    // Shield
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 10);
    ctx.lineTo(sx + 10, sy - 8);
    ctx.lineTo(sx + 10, sy + 4);
    ctx.lineTo(sx + 5, sy + 10);
    ctx.lineTo(sx, sy + 6);
    ctx.lineTo(sx - 5, sy + 10);
    ctx.lineTo(sx - 10, sy + 4);
    ctx.lineTo(sx - 10, sy - 8);
    ctx.closePath();
    ctx.fill();
    // Cross
    ctx.fillStyle = '#B8860B';
    px(ctx, sx - 1, sy - 7, 2, 14);
    px(ctx, sx - 7, sy - 1, 14, 2);
    // Glow
    ctx.globalAlpha = 0.2 + Math.sin(t * 2) * 0.1;
    circle(ctx, sx, sy, 14, '#FFD700');
    ctx.restore();
  }

  function drawRpgClockworkWings(ctx, t, baseY, cx, scale) {
    ctx.save();
    var wingFlap = Math.sin(t * 5) * 8;
    var bodyW = 22 * scale;

    // Left wing
    ctx.strokeStyle = '#B87333';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(184, 115, 51, 0.3)';
    ctx.beginPath();
    ctx.moveTo(cx - bodyW/2, baseY - 2);
    ctx.lineTo(cx - bodyW/2 - 15 - wingFlap, baseY - 15);
    ctx.lineTo(cx - bodyW/2 - 12 - wingFlap, baseY - 5);
    ctx.lineTo(cx - bodyW/2 - 8, baseY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right wing
    ctx.beginPath();
    ctx.moveTo(cx + bodyW/2, baseY - 2);
    ctx.lineTo(cx + bodyW/2 + 15 + wingFlap, baseY - 15);
    ctx.lineTo(cx + bodyW/2 + 12 + wingFlap, baseY - 5);
    ctx.lineTo(cx + bodyW/2 + 8, baseY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gear details
    ctx.strokeStyle = '#D4A060';
    ctx.lineWidth = 1;
    [-1, 1].forEach(function(side) {
      var gx = cx + side * (bodyW/2 + 6);
      var gy = baseY - 3;
      ctx.beginPath();
      ctx.arc(gx, gy, 3, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawRpgAura(ctx, t, baseY, color, symbol) {
    ctx.save();
    // Circular particle aura
    for (var i = 0; i < 6; i++) {
      var angle = t * 0.6 + (i * Math.PI / 3);
      var ax = 80 + Math.cos(angle) * 40;
      var ay = baseY + Math.sin(angle) * 25;
      ctx.globalAlpha = 0.25 + Math.sin(t * 2 + i) * 0.15;
      ctx.fillStyle = color;
      circle(ctx, ax, ay, 2);
    }
    // Floating symbol
    ctx.globalAlpha = 0.3 + Math.sin(t * 1.5) * 0.15;
    ctx.fillStyle = color;
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText(symbol, 80 + Math.sin(t * 0.8) * 5, baseY - 45 + Math.sin(t) * 3);
    ctx.restore();
  }

  // ================================================================
  // Theme object
  // ================================================================
  window.ANIMA_THEMES['rpg-hero'] = {
    id: 'rpg-hero',
    name: 'RPG Hero',
    renderMode: 'procedural',
    stateThemes: stateThemes,
    domainTint: domainTint,

    init: function() {},
    destroy: function() {},

    getScale: getScale,
    getGlowIntensity: getGlowIntensity,

    drawCharacter: function(ctx, p) {
      drawRPGCharacter(ctx, p.t, p.state, p.theme, p.evo, this);
    },

    drawToolIcon: function(ctx, p) {
      var tool = p.tool, t = p.t;
      if (!tool) return;
      var info = TOOL_ICONS[tool];
      if (!info) return;

      var tx = 122 + Math.sin(t * 2) * 2;
      var ty = 50 + Math.sin(t * 2 + 1) * 2;

      ctx.save();
      ctx.fillStyle = info.color;

      switch(info.icon) {
        case 'quill':
          // Feather quill
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx, ty + 12);
          ctx.quadraticCurveTo(tx + 3, ty + 4, tx + 2, ty);
          ctx.stroke();
          // Feather
          ctx.beginPath();
          ctx.moveTo(tx + 2, ty);
          ctx.quadraticCurveTo(tx + 8, ty - 4, tx + 10, ty - 8);
          ctx.quadraticCurveTo(tx + 4, ty - 2, tx + 2, ty);
          ctx.fill();
          break;
        case 'spellbook':
          // Open book with magic
          px(ctx, tx - 6, ty, 14, 10, '#2A1A4A');
          px(ctx, tx, ty, 2, 10, '#F5D6A0');
          // Glow
          ctx.globalAlpha = 0.4 + Math.sin(t * 3) * 0.2;
          circle(ctx, tx + 1, ty + 5, 4, info.color);
          break;
        case 'compass':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx + 5, ty + 5, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#FF3B30';
          ctx.beginPath();
          ctx.moveTo(tx + 5, ty - 1);
          ctx.lineTo(tx + 7, ty + 5);
          ctx.lineTo(tx + 3, ty + 5);
          ctx.fill();
          break;
        case 'lens':
          ctx.strokeStyle = info.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + 4, ty + 4, 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx + 9, ty + 9);
          ctx.lineTo(tx + 14, ty + 14);
          ctx.stroke();
          break;
        case 'crystal':
          // Crystal ball
          ctx.save();
          ctx.globalAlpha = 0.6;
          circle(ctx, tx + 5, ty + 5, 7, info.color);
          ctx.globalAlpha = 0.3;
          circle(ctx, tx + 5, ty + 5, 9, info.color);
          ctx.globalAlpha = 0.8;
          circle(ctx, tx + 3, ty + 3, 2, '#fff');
          ctx.restore();
          break;
        case 'sword':
          // Small sword icon
          ctx.fillStyle = '#C0C0C0';
          px(ctx, tx + 2, ty, 2, 10); // blade
          ctx.fillStyle = info.color;
          px(ctx, tx - 1, ty + 10, 8, 2); // crossguard
          ctx.fillStyle = '#8B4513';
          px(ctx, tx + 2, ty + 12, 2, 4); // grip
          break;
        case 'pigeon':
          // Carrier pigeon
          circle(ctx, tx + 5, ty + 3, 4, info.color);
          circle(ctx, tx + 9, ty + 2, 2.5, info.color);
          px(ctx, tx + 11, ty + 1, 3, 1, '#FF9500'); // beak
          // Wing flap
          ctx.save();
          ctx.globalAlpha = 0.6;
          ctx.beginPath();
          ctx.ellipse(tx + 4, ty + Math.sin(t * 8) * 2, 5, 2.5, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          // Tiny scroll on back
          px(ctx, tx + 3, ty, 4, 2, '#F5D6A0');
          break;
      }
      ctx.restore();
    },

    drawEvoAura: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var intensity = getGlowIntensity(evo.stage);
      if (intensity <= 0) return;

      var auraColor = theme.glow;
      ctx.save();

      var pulseR = 38 + Math.sin(t * 1.5) * 3;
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
        for (var i = 0; i < 4; i++) {
          var angle = t * 0.8 + (i * Math.PI / 2);
          var orbitR = pulseR + 5;
          var ox = 80 + Math.cos(angle) * orbitR;
          var oy = baseY + Math.sin(angle) * orbitR * 0.5;
          ctx.globalAlpha = 0.5 + Math.sin(t * 3 + i) * 0.3;
          circle(ctx, ox, oy, 2, '#FFD700');
        }
      }

      ctx.restore();
    },

    drawAccessories: function(ctx, p) {
      var t = p.t, baseY = p.baseY, theme = p.theme, evo = p.evo;
      var equipped = (evo && evo.equippedAccessories) || [];
      var scale = getScale(evo.stage);
      var cx = 80;

      equipped.forEach(function(id) {
        switch (id) {
          case 'rpg-wooden-shield':   drawRpgWoodenShield(ctx, t, baseY, cx); break;
          case 'rpg-iron-helm':       drawRpgIronHelm(ctx, t, baseY, scale); break;
          case 'rpg-cyber-visor':     drawRpgCyberVisor(ctx, t, baseY, scale); break;
          case 'rpg-enchanted-tome':  drawRpgEnchantedTome(ctx, t, baseY, cx); break;
          case 'rpg-golden-shield':   drawRpgGoldenShield(ctx, t, baseY, cx); break;
          case 'rpg-clockwork-wings': drawRpgClockworkWings(ctx, t, baseY, cx, scale); break;
          case 'rpg-cyber-aura':      drawRpgAura(ctx, t, baseY, '#4CD964', '\u26A1'); break;
          case 'rpg-arcane-aura':     drawRpgAura(ctx, t, baseY, '#AF52DE', '\u2726'); break;
          case 'rpg-holy-aura':       drawRpgAura(ctx, t, baseY, '#FFD700', '\u2606'); break;
          case 'rpg-steam-aura':      drawRpgAura(ctx, t, baseY, '#FF6347', '\u2699'); break;
        }
      });
    },
  };
})();
