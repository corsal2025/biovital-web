(function () {
  'use strict';
  var story = document.querySelector('.motion-story');
  if (!story) return;
  var canvas = story.querySelector('canvas');
  var ctx;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch (error) { return; }
  if (!ctx || !window.IntersectionObserver) return;

  var stage = story.querySelector('.motion-stage');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var pointer = { x: 0, y: 0, strength: 0, target: 0 };
  var width = 0, height = 0, points = [], frame = 0, visible = false, progress = 0;
  var progressRail = document.createElement('div');
  progressRail.className = 'motion-progress';
  progressRail.setAttribute('aria-hidden', 'true');
  var progressFill = document.createElement('span');
  progressRail.appendChild(progressFill);
  document.body.appendChild(progressRail);
  story.classList.add('is-ready');
  var tau = Math.PI * 2;
  function makeHalo(color) {
    var sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    var paint = sprite.getContext('2d');
    if (!paint) return null;
    var glow = paint.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, 'rgba(' + color + ',.65)');
    glow.addColorStop(.25, 'rgba(' + color + ',.18)');
    glow.addColorStop(1, 'rgba(' + color + ',0)');
    paint.fillStyle = glow;
    paint.fillRect(0, 0, 32, 32);
    return sprite;
  }
  var violetHalo = makeHalo('184,151,255');
  var amberHalo = makeHalo('239,181,117');

  function ease(value) { return value * value * (3 - 2 * value); }
  function mix(a, b, value) { return a + (b - a) * value; }
  function seed(index) { var value = Math.sin(index * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    var ratio = Math.min(window.devicePixelRatio || 1, width <= 768 ? 1.5 : 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    points = [];
    var count = width <= 768 ? 2300 : 6400;
    for (var i = 0; i < count; i++) {
      var a = seed(i + 1) * tau;
      var b = seed(i + count + 2) * tau;
      var r = .64 + .17 * Math.cos(b) + .035 * Math.sin(a * 12 + b);
      var latitude = Math.acos(1 - 2 * (i + .5) / count);
      var longitude = i * 2.399963229728653;
      var arm = i % 9;
      var along = seed(i + 3 * count);
      var branchAngle = arm / 9 * tau + along * .65;
      points.push({
        ring: [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * .18],
        network: [Math.cos(branchAngle) * along * .94 + Math.cos(b) * .075, Math.sin(branchAngle) * along * .94 + Math.sin(b) * .075, Math.sin(along * 9 + arm) * .24],
        sphere: [Math.sin(latitude) * Math.cos(longitude) * .78, Math.cos(latitude) * .78, Math.sin(latitude) * Math.sin(longitude) * .78],
        phase: a, color: i % 6 === 0 ? '239,181,117' : (i % 3 === 0 ? '220,207,255' : '174,145,249')
      });
    }
    updateProgress();
    draw(0);
  }

  function updateProgress() {
    var range = story.offsetHeight - innerHeight;
    progress = reduced.matches ? .5 : Math.max(0, Math.min(1, -story.getBoundingClientRect().top / Math.max(1, range)));
    story.dataset.motionProgress = progress.toFixed(3);
    story.dataset.motionState = String(Math.min(2, Math.floor(progress * 3)));
    progressFill.style.transform = 'scaleY(' + progress + ')';
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    var mobile = width <= 768;
    var copyBottom = story.querySelector('.motion-copy').offsetHeight;
    var available = Math.max(100, height - 90 - copyBottom);
    var radius = mobile ? Math.min(width * .58, available * .48) : Math.min(width * .31, height * .4);
    var centerX = width * (mobile ? .5 : .72);
    var centerY = mobile ? copyBottom + available / 2 : height * .53;
    var clock = reduced.matches ? 0 : time * .00018;
    var first = progress < .5;
    var blend = ease(first ? progress * 2 : (progress - .5) * 2);
    var rotation = clock + progress * .75;
    var cos = Math.cos(rotation), sin = Math.sin(rotation);
    var tilt = -.28 + Math.sin(progress * Math.PI) * .36;
    var tiltCos = Math.cos(tilt), tiltSin = Math.sin(tilt);
    var haloBudget = mobile ? 45 : 140;
    pointer.strength = mix(pointer.strength, pointer.target, .14);
    if (pointer.strength < .001) pointer.strength = 0;
    for (var i = 0; i < points.length; i++) {
      var point = points[i];
      var start = first ? point.ring : point.network;
      var end = first ? point.network : point.sphere;
      var breathe = 1 + Math.sin(clock * 3 + point.phase * 6) * .035;
      var x = mix(start[0], end[0], blend) * breathe;
      var y = mix(start[1], end[1], blend) * breathe;
      var z = mix(start[2], end[2], blend);
      var rx = x * cos - z * sin;
      var rz = x * sin + z * cos;
      var ry = y * tiltCos - rz * tiltSin;
      var depth = y * tiltSin + rz * tiltCos;
      var perspective = 2.8 / (2.8 - depth);
      var nearness = Math.max(0, Math.min(1, (depth + 1) * .5));
      var size = (mobile ? .9 : 1.05) * perspective * (.5 + nearness * nearness * 2.1);
      var alpha = .13 + Math.pow(nearness, 1.6) * .85;
      var screenX = centerX + rx * radius * perspective;
      var screenY = centerY + ry * radius * perspective;
      if (pointer.strength > 0) {
        var dx = screenX - pointer.x, dy = screenY - pointer.y;
        var distance = Math.sqrt(dx * dx + dy * dy);
        var reach = Math.min(120, width * .12);
        if (distance < reach) {
          var push = Math.pow(1 - distance / reach, 2) * 38 * pointer.strength;
          screenX += (distance > 0 ? dx / distance : Math.cos(point.phase)) * push;
          screenY += (distance > 0 ? dy / distance : Math.sin(point.phase)) * push;
        }
      }
      if (haloBudget > 0 && i % 23 === 0 && nearness > .56) {
        var halo = i % 6 === 0 ? amberHalo : violetHalo;
        if (halo) {
          var extent = size * 9;
          ctx.globalAlpha = nearness * .5;
          ctx.drawImage(halo, screenX - extent / 2, screenY - extent / 2, extent, extent);
          ctx.globalAlpha = 1;
          haloBudget--;
        }
      }
      ctx.fillStyle = 'rgba(' + point.color + ',' + alpha.toFixed(2) + ')';
      ctx.fillRect(screenX, screenY, size, size);
    }
  }

  function tick(time) {
    frame = 0;
    if (!visible || document.hidden || reduced.matches) return;
    updateProgress();
    draw(time);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!visible || document.hidden || reduced.matches) { pointer.target = 0; pointer.strength = 0; }
    progressRail.classList.toggle('is-visible', visible && !reduced.matches);
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
    else if (reduced.matches) { updateProgress(); draw(0); }
  }
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(story);
  window.addEventListener('resize', resize, { passive: true });
  stage.addEventListener('pointermove', function (event) {
    if (!finePointer.matches || reduced.matches || !visible || document.hidden || event.pointerType === 'touch') return;
    var rect = stage.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.target = 1;
  }, { passive: true });
  function releasePointer() { pointer.target = 0; }
  stage.addEventListener('pointerleave', releasePointer);
  window.addEventListener('blur', releasePointer);
  finePointer.addEventListener('change', releasePointer);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', function () { resize(); sync(); });
  resize();
})();
