// Self-contained offline HTML5 Canvas 2D engine for Android/iOS WebView (Google Play / Expo)
export const MAP_WEBVIEW_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #123557; touch-action: none; user-select: none; }
  canvas { width: 100%; height: 100%; display: block; touch-action: none; }
</style>
</head>
<body>
<canvas id="map"></canvas>
<script>
(function() {
  const MAP_WIDTH = 2048;
  const MAP_HEIGHT = 1248;
  const MIN_LAT = -58.0;
  const MAX_LAT = 81.0;

  function rawMercatorY(latDeg) {
    const clamped = Math.max(MIN_LAT, Math.min(MAX_LAT, latDeg));
    const rad = (clamped * Math.PI) / 180.0;
    return (1.0 - Math.log(Math.tan(rad) + 1.0 / Math.cos(rad)) / Math.PI) / 2.0;
  }
  const MERC_Y_TOP = rawMercatorY(MAX_LAT);
  const MERC_Y_BOTTOM = rawMercatorY(MIN_LAT);
  const MERC_Y_SPAN = MERC_Y_BOTTOM - MERC_Y_TOP;

  function lngLatToMap(lng, lat) {
    const clampedLng = Math.max(-180.0, Math.min(180.0, lng));
    const nx = ((clampedLng + 180.0) / 360.0) * MAP_WIDTH;
    const rawY = rawMercatorY(lat);
    const my = Math.max(0, Math.min(1, (rawY - MERC_Y_TOP) / MERC_Y_SPAN)) * MAP_HEIGHT;
    return { x: nx, y: my };
  }

  function projectRings(rawRings) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const rings = [];
    for (let i = 0; i < rawRings.length; i++) {
      const raw = rawRings[i];
      const len = raw.length;
      const projected = new Float32Array(len);
      for (let j = 0; j < len; j += 2) {
        const pt = lngLatToMap(raw[j], raw[j + 1]);
        projected[j] = pt.x;
        projected[j + 1] = pt.y;
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      rings.push(projected);
    }
    return { rings, minX, minY, maxX, maxY };
  }

  function pointInPolygon(px, py, ring) {
    const n = ring.length / 2;
    if (n < 3) return false;
    let inside = false;
    let j = n - 1;
    for (let i = 0; i < n; i++) {
      const xi = ring[i * 2], yi = ring[i * 2 + 1];
      const xj = ring[j * 2], yj = ring[j * 2 + 1];
      const dy = yj - yi;
      const safeDy = Math.abs(dy) < 1e-6 ? 1e-6 : dy;
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / safeDy + xi)) {
        inside = !inside;
      }
      j = i;
    }
    return inside;
  }

  function findEntityAt(mapX, mapY, entities) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (mapX < e.minX || mapX > e.maxX || mapY < e.minY || mapY > e.maxY) continue;
      for (let r = 0; r < e.rings.length; r++) {
        if (pointInPolygon(mapX, mapY, e.rings[r])) return e;
      }
    }
    return null;
  }

  const OCEAN_LABELS = [
    { name: 'OCÉANO PACÍFICO', lng: -145, lat: 8, minZoom: 0.8 },
    { name: 'OCÉANO ATLÁNTICO', lng: -36, lat: 24, minZoom: 0.8 },
    { name: 'ATLÁNTICO SUR', lng: -20, lat: -28, minZoom: 0.8 },
    { name: 'OCÉANO ÍNDICO', lng: 76, lat: -18, minZoom: 0.8 },
    { name: 'OCÉANO ÁRTICO', lng: 10, lat: 76, minZoom: 0.8 },
    { name: 'MAR MEDITERRÁNEO', lng: 18, lat: 35.5, minZoom: 1.4 },
    { name: 'MAR CARIBE', lng: -75, lat: 15.5, minZoom: 1.5 },
    { name: 'MAR DE ARABIA', lng: 64, lat: 14, minZoom: 1.6 },
    { name: 'MAR DE CHINA', lng: 115, lat: 14, minZoom: 1.6 },
    { name: 'MAR ROJO', lng: 38.5, lat: 20, minZoom: 2.2 }
  ].map(o => {
    const pt = lngLatToMap(o.lng, o.lat);
    return { name: o.name, x: pt.x, y: pt.y, minZoom: o.minZoom };
  });

  const STRATEGY_PALETTE = [
    '#c9b98b', '#a9bc8c', '#d2b482', '#9ab389',
    '#c8a97e', '#b4c292', '#c2b280', '#9eb595'
  ];

  function getCountryTerrainColor(c) {
    const lat = c.centroidLat, lng = c.centroidLng, seed = c.colorSeed || 0;
    if (lat > 62) return seed % 2 === 0 ? '#cfd9d5' : '#c4d2ce';
    const isSaharaArabia = lat >= 13 && lat <= 33 && lng >= -18 && lng <= 60;
    const isOutback = lat >= -32 && lat <= -17 && lng >= 115 && lng <= 145;
    if (isSaharaArabia || isOutback) {
      const desert = ['#e3cc98', '#dcc288', '#e6d3a3', '#d6b97c'];
      return desert[seed % desert.length];
    }
    if (lat >= -12 && lat <= 12) {
      const lush = ['#8fae7a', '#9bb884', '#85a673', '#a3bd89'];
      return lush[seed % lush.length];
    }
    return STRATEGY_PALETTE[seed % STRATEGY_PALETTE.length];
  }

  function traceRings(ctx, rings) {
    ctx.beginPath();
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const n = ring.length;
      if (n < 4) continue;
      ctx.moveTo(ring[0], ring[1]);
      for (let j = 2; j < n; j += 2) ctx.lineTo(ring[j], ring[j + 1]);
      ctx.closePath();
    }
  }

  const canvas = document.getElementById('map');
  const ctx = canvas.getContext('2d', { alpha: false });
  let terrainPattern = null;

  function ensureTerrainPattern() {
    if (terrainPattern) return terrainPattern;
    const tile = document.createElement('canvas');
    tile.width = 96; tile.height = 96;
    const tctx = tile.getContext('2d');
    for (let i = 0; i < 420; i++) {
      const x = (i * 37) % 96;
      const y = (i * 53 + (i % 7) * 11) % 96;
      tctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 235, 0.09)' : 'rgba(65, 50, 30, 0.08)';
      tctx.fillRect(x, y, 2, 2);
    }
    terrainPattern = ctx.createPattern(tile, 'repeat');
    return terrainPattern;
  }

  let countries = [];
  let provinces = [];
  let state = {
    showProvinces: true,
    showLabels: true,
    selectedProvinceId: null,
    selectedCountryCode: null,
    provinceFactions: {}
  };
  let camera = { x: MAP_WIDTH * 0.48, y: MAP_HEIGHT * 0.44, zoom: 1.15 };
  let viewport = { width: window.innerWidth, height: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) };
  let rafId = null;

  function postToRN(payload) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(payload));
    }
  }

  function resize() {
    viewport.width = window.innerWidth;
    viewport.height = window.innerHeight;
    viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewport.width * viewport.dpr);
    canvas.height = Math.round(viewport.height * viewport.dpr);
    scheduleRender();
  }
  window.addEventListener('resize', resize);

  function scheduleRender() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      render();
    });
  }

  function render() {
    const { width, height, dpr } = viewport;
    if (!width || !height) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { x: camX, y: camY, zoom } = camera;
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * zoom;

    const viewMinX = camX - width / (2 * scale);
    const viewMaxX = camX + width / (2 * scale);
    const viewMinY = camY - height / (2 * scale);
    const viewMaxY = camY + height / (2 * scale);

    // 1. Ocean
    const oceanGrad = ctx.createRadialGradient(width * 0.5, height * 0.45, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
    oceanGrad.addColorStop(0, '#2a6596');
    oceanGrad.addColorStop(0.55, '#1d4f7a');
    oceanGrad.addColorStop(1, '#123557');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Grid
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= MAP_WIDTH; gx += MAP_WIDTH / 12) {
      const sx = width / 2 + (gx - camX) * scale;
      if (sx >= 0 && sx <= width) { ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, height); ctx.stroke(); }
    }
    for (let gy = 0; gy <= MAP_HEIGHT; gy += MAP_HEIGHT / 8) {
      const sy = height / 2 + (gy - camY) * scale;
      if (sy >= 0 && sy <= height) { ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(width, sy); ctx.stroke(); }
    }
    ctx.restore();

    // 2B. Ocean Labels
    if (state.showLabels) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const oceanFontSize = Math.max(9, Math.min(16, Math.round(9 + zoom * 1.4)));
      ctx.font = 'italic 600 ' + oceanFontSize + 'px Georgia, serif';
      ctx.fillStyle = 'rgba(205, 234, 255, 0.36)';
      for (let i = 0; i < OCEAN_LABELS.length; i++) {
        const o = OCEAN_LABELS[i];
        if (zoom < o.minZoom) continue;
        const sx = width / 2 + (o.x - camX) * scale;
        const sy = height / 2 + (o.y - camY) * scale;
        if (sx < -60 || sx > width + 60 || sy < -20 || sy > height + 20) continue;
        ctx.fillText(o.name, sx, sy);
      }
      ctx.restore();
    }

    if (!countries.length) return;

    // 3. Map Space
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    const visibleCountries = [];
    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      if (c.maxX >= viewMinX && c.minX <= viewMaxX && c.maxY >= viewMinY && c.minY <= viewMaxY) {
        visibleCountries.push(c);
      }
    }

    // Coastal shallow halo
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 6.5 / scale;
    for (let i = 0; i < visibleCountries.length; i++) { traceRings(ctx, visibleCountries[i].rings); ctx.stroke(); }
    ctx.restore();

    // Drop shadow
    ctx.save();
    const shadowOffset = 2.6 / scale;
    ctx.translate(shadowOffset, shadowOffset * 1.25);
    ctx.fillStyle = 'rgba(7, 23, 42, 0.42)';
    for (let i = 0; i < visibleCountries.length; i++) { traceRings(ctx, visibleCountries[i].rings); ctx.fill(); }
    ctx.restore();

    // White coastline rim
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2.6 / scale;
    for (let i = 0; i < visibleCountries.length; i++) { traceRings(ctx, visibleCountries[i].rings); ctx.stroke(); }
    ctx.restore();

    // Countries fill
    const pattern = ensureTerrainPattern();
    for (let i = 0; i < visibleCountries.length; i++) {
      const c = visibleCountries[i];
      traceRings(ctx, c.rings);
      ctx.fillStyle = getCountryTerrainColor(c);
      ctx.fill();
      if (pattern) { ctx.fillStyle = pattern; ctx.fill(); }
      if (state.selectedCountryCode === c.code) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
      }
    }

    // Provinces
    if (state.showProvinces && provinces.length) {
      const drawBorders = zoom >= 1.5;
      const borderAlpha = Math.min(0.55, Math.max(0.18, (zoom - 1.3) * 0.22));
      ctx.lineWidth = 0.7 / scale;
      ctx.lineJoin = 'round';

      for (let i = 0; i < provinces.length; i++) {
        const p = provinces[i];
        if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) continue;

        const faction = state.provinceFactions[p.id];
        const isSelected = state.selectedProvinceId === p.id;
        const isInSelectedCountry = state.selectedCountryCode === p.code;

        if (faction || isSelected) {
          traceRings(ctx, p.rings);
          if (isSelected) ctx.fillStyle = 'rgba(250, 204, 21, 0.58)';
          else if (faction === 'player') ctx.fillStyle = 'rgba(37, 99, 235, 0.50)';
          else if (faction === 'enemy') ctx.fillStyle = 'rgba(220, 38, 38, 0.50)';
          else if (faction === 'ally') ctx.fillStyle = 'rgba(22, 163, 74, 0.48)';
          else ctx.fillStyle = 'rgba(100, 116, 139, 0.30)';
          ctx.fill();
        }

        if (drawBorders || isSelected || isInSelectedCountry || faction) {
          traceRings(ctx, p.rings);
          if (isSelected) {
            ctx.save(); ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4 / scale; ctx.stroke(); ctx.restore();
          } else if (faction === 'player') {
            ctx.save(); ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)'; ctx.lineWidth = 1.15 / scale; ctx.stroke(); ctx.restore();
          } else if (faction === 'enemy') {
            ctx.save(); ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)'; ctx.lineWidth = 1.15 / scale; ctx.stroke(); ctx.restore();
          } else if (faction === 'ally') {
            ctx.save(); ctx.strokeStyle = 'rgba(34, 197, 94, 0.9)'; ctx.lineWidth = 1.15 / scale; ctx.stroke(); ctx.restore();
          } else {
            ctx.strokeStyle = isInSelectedCountry ? 'rgba(51, 41, 28, 0.48)' : 'rgba(72, 58, 38, ' + borderAlpha.toFixed(2) + ')';
            ctx.stroke();
          }
        }
      }
    }

    // Country borders
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.35 / scale;
    ctx.strokeStyle = 'rgba(66, 52, 34, 0.72)';
    for (let i = 0; i < visibleCountries.length; i++) {
      const c = visibleCountries[i];
      traceRings(ctx, c.rings);
      if (state.selectedCountryCode === c.code) {
        ctx.save(); ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.8 / scale; ctx.stroke(); ctx.restore();
      } else {
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Screen-space labels
    if (state.showLabels) {
      const placed = [];
      const overlaps = (x1, y1, x2, y2) => {
        for (let k = 0; k < placed.length; k++) {
          const r = placed[k];
          if (!(x2 < r.x1 || x1 > r.x2 || y2 < r.y1 || y1 > r.y2)) return true;
        }
        return false;
      };

      const showingProvLabels = state.showProvinces && zoom >= 2.2;

      if (showingProvLabels || state.selectedProvinceId) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const provFontSize = Math.max(10, Math.min(14, Math.round(8.5 + zoom * 1.15)));
        ctx.font = '700 ' + provFontSize + 'px sans-serif';

        for (let i = 0; i < provinces.length; i++) {
          const p = provinces[i];
          const isSelected = state.selectedProvinceId === p.id;
          const isInSelectedCountry = state.selectedCountryCode === p.code;
          if (!isSelected) {
            if (!showingProvLabels && !isInSelectedCountry) continue;
            if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) continue;
            const boxW = (p.maxX - p.minX) * scale;
            if (boxW < (isInSelectedCountry ? 18 : 26) && zoom < 5.0) continue;
          }
          const sx = width / 2 + (p.mapCenterX - camX) * scale;
          const sy = height / 2 + (p.mapCenterY - camY) * scale;
          if (sx < 14 || sx > width - 14 || sy < 14 || sy > height - 14) continue;

          const tw = ctx.measureText(p.name).width / 2;
          const th = provFontSize * 0.55;
          const rx1 = sx - tw - 4, ry1 = sy - th - 2, rx2 = sx + tw + 4, ry2 = sy + th + 2;
          if (!isSelected && overlaps(rx1, ry1, rx2, ry2)) continue;
          placed.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });

          ctx.lineJoin = 'round';
          ctx.lineWidth = isSelected ? 4 : 3.2;
          ctx.strokeStyle = isSelected ? 'rgba(30, 20, 5, 0.95)' : 'rgba(24, 20, 14, 0.85)';
          ctx.strokeText(p.name, sx, sy);
          ctx.fillStyle = isSelected ? '#fde047' : '#f8fafc';
          ctx.fillText(p.name, sx, sy);
        }
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = showingProvLabels ? Math.max(0.32, 1 - (zoom - 2.2) * 0.35) : 1.0;

      for (let i = 0; i < visibleCountries.length; i++) {
        const c = visibleCountries[i];
        const boxW = (c.maxX - c.minX) * scale;
        if (boxW < 22 && zoom < 2.5) continue;
        const sx = width / 2 + (c.mapCenterX - camX) * scale;
        const sy = height / 2 + (c.mapCenterY - camY) * scale;
        if (sx < 24 || sx > width - 24 || sy < 20 || sy > height - 20) continue;

        const dynamicSize = Math.round(Math.min(20, Math.max(10, boxW * 0.14 + zoom * 1.4)));
        ctx.font = '900 ' + dynamicSize + 'px sans-serif';
        const label = c.name.toUpperCase();
        const tw = ctx.measureText(label).width / 2;
        const th = dynamicSize * 0.58;
        const rx1 = sx - tw - 5, ry1 = sy - th - 3, rx2 = sx + tw + 5, ry2 = sy + th + 3;

        if (!showingProvLabels && overlaps(rx1, ry1, rx2, ry2)) continue;
        if (!showingProvLabels) placed.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });

        ctx.lineWidth = Math.max(3.2, dynamicSize * 0.24);
        ctx.strokeStyle = 'rgba(22, 18, 12, 0.92)';
        ctx.strokeText(label, sx, sy);
        ctx.fillStyle = state.selectedCountryCode === c.code ? '#fef08a' : '#ffffff';
        ctx.fillText(label, sx, sy);
      }
      ctx.restore();
    }
  }

  function zoomAtPoint(screenX, screenY, newZoomRaw) {
    const { width, height } = viewport;
    if (!width || !height) return;
    const oldZoom = camera.zoom;
    const newZoom = Math.max(0.9, Math.min(18.0, newZoomRaw));
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const oldScale = baseScale * oldZoom;
    const newScale = baseScale * newZoom;
    const focalX = camera.x + (screenX - width / 2) / oldScale;
    const focalY = camera.y + (screenY - height / 2) / oldScale;
    camera.x = Math.max(0, Math.min(MAP_WIDTH, focalX - (screenX - width / 2) / newScale));
    camera.y = Math.max(0, Math.min(MAP_HEIGHT, focalY - (screenY - height / 2) / newScale));
    camera.zoom = newZoom;
    postToRN({ type: 'ZOOM', zoom: Number(newZoom.toFixed(2)) });
    scheduleRender();
  }

  // Touch controls
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let tapStart = { x: 0, y: 0, time: 0 };
  let lastTap = { x: 0, y: 0, time: 0 };
  let pinch = null;

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      isDragging = true;
      dragStart = { x: t.clientX, y: t.clientY };
      tapStart = { x: t.clientX, y: t.clientY, time: Date.now() };
    } else if (e.touches.length === 2) {
      isDragging = false;
      const t0 = e.touches[0], t1 = e.touches[1];
      pinch = {
        dist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
        midX: (t0.clientX + t1.clientX) / 2,
        midY: (t0.clientY + t1.clientY) / 2
      };
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      const t = e.touches[0];
      const dx = t.clientX - dragStart.x;
      const dy = t.clientY - dragStart.y;
      dragStart = { x: t.clientX, y: t.clientY };
      const baseScale = Math.min(viewport.width / MAP_WIDTH, viewport.height / MAP_HEIGHT) * 1.15;
      const scale = baseScale * camera.zoom;
      camera.x = Math.max(0, Math.min(MAP_WIDTH, camera.x - dx / scale));
      camera.y = Math.max(0, Math.min(MAP_HEIGHT, camera.y - dy / scale));
      scheduleRender();
    } else if (e.touches.length === 2 && pinch) {
      const t0 = e.touches[0], t1 = e.touches[1];
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      const factor = dist / Math.max(1, pinch.dist);
      pinch = { dist, midX, midY };
      zoomAtPoint(midX, midY, camera.zoom * factor);
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    isDragging = false;
    pinch = null;
    if (e.changedTouches.length === 1) {
      const t = e.changedTouches[0];
      const dist = Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y);
      if (dist < 10 && Date.now() - tapStart.time < 350) {
        const now = Date.now();
        if (now - lastTap.time < 300 && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 30) {
          lastTap = { x: 0, y: 0, time: 0 };
          zoomAtPoint(t.clientX, t.clientY, camera.zoom * 1.9);
          return;
        }
        lastTap = { x: t.clientX, y: t.clientY, time: now };

        const baseScale = Math.min(viewport.width / MAP_WIDTH, viewport.height / MAP_HEIGHT) * 1.15;
        const scale = baseScale * camera.zoom;
        const mapX = camera.x + (t.clientX - viewport.width / 2) / scale;
        const mapY = camera.y + (t.clientY - viewport.height / 2) / scale;

        let prov = null;
        if (state.showProvinces || camera.zoom >= 1.5) {
          prov = findEntityAt(mapX, mapY, provinces);
        }
        const country = findEntityAt(mapX, mapY, countries);
        postToRN({
          type: 'SELECT',
          provinceId: prov ? prov.id : null,
          countryCode: country ? country.code : null
        });
      }
    }
  }, { passive: true });

  // Message bridge from React Native
  function handleMessage(raw) {
    try {
      const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (msg.type === 'INIT_DATA') {
        countries = msg.countries.map(c => {
          const { rings, minX, minY, maxX, maxY } = projectRings(c.r);
          const ctr = lngLatToMap(c.x, c.y);
          const c0 = c.c.charCodeAt(0) || 65, c1 = c.c.charCodeAt(1) || 66, c2 = c.c.charCodeAt(2) || 67;
          return {
            id: c.c, code: c.c, name: c.n || c.c,
            centroidLng: c.x, centroidLat: c.y,
            mapCenterX: ctr.x, mapCenterY: ctr.y,
            minX, minY, maxX, maxY, rings,
            colorSeed: (c0 * 31 + c1 * 17 + c2 * 7) % STRATEGY_PALETTE.length
          };
        });
        countries.sort((a, b) => (b.maxX - b.minX) * (b.maxY - b.minY) - (a.maxX - a.minX) * (a.maxY - a.minY));

        provinces = msg.provinces.map(p => {
          const { rings, minX, minY, maxX, maxY } = projectRings(p.r);
          const ctr = lngLatToMap(p.x, p.y);
          return {
            id: p.i, code: p.c, name: p.n || ('Provincia ' + p.i),
            countryName: p.a, type: p.t,
            centroidLng: p.x, centroidLat: p.y,
            mapCenterX: ctr.x, mapCenterY: ctr.y,
            minX, minY, maxX, maxY, rings
          };
        });
        provinces.sort((a, b) => (b.maxX - b.minX) * (b.maxY - b.minY) - (a.maxX - a.minX) * (a.maxY - a.minY));
        scheduleRender();
      } else if (msg.type === 'SYNC_STATE') {
        state.showProvinces = msg.showProvinces;
        state.showLabels = msg.showLabels;
        state.selectedProvinceId = msg.selectedProvinceId;
        state.selectedCountryCode = msg.selectedCountryCode;
        state.provinceFactions = msg.provinceFactions || {};
        if (typeof msg.zoomLevel === 'number' && Math.abs(camera.zoom - msg.zoomLevel) > 0.05) {
          camera.zoom = msg.zoomLevel;
        }
        scheduleRender();
      } else if (msg.type === 'RESET_CAMERA') {
        camera = { x: MAP_WIDTH * 0.48, y: MAP_HEIGHT * 0.44, zoom: 1.15 };
        postToRN({ type: 'ZOOM', zoom: 1.15 });
        scheduleRender();
      }
    } catch (err) {}
  }

  document.addEventListener('message', (e) => handleMessage(e.data));
  window.addEventListener('message', (e) => handleMessage(e.data));

  resize();
  postToRN({ type: 'READY' });
})();
</script>
</body>
</html>`;
