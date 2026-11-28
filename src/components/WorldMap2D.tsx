import React, { useRef, useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  ProcessedEntity,
  projectRings,
  lngLatToMap,
  findEntityAt,
  RawCountry,
  RawProvince,
} from '../geo/projection';
import { MAP_WEBVIEW_HTML } from './mapWebViewHtml';

interface WorldMap2DProps {
  countriesData: RawCountry[];
  provincesData: RawProvince[];
  selectedProvince: ProcessedEntity | null;
  selectedCountry: ProcessedEntity | null;
  onSelectProvince: (prov: ProcessedEntity | null, country: ProcessedEntity | null) => void;
  showProvinces: boolean;
  showLabels: boolean;
  provinceFactions: Record<string, 'player' | 'enemy' | 'ally' | 'neutral'>;
  zoomLevel: number;
  onZoomChange?: (zoom: number) => void;
  cameraTrigger?: number;
}

interface OceanLabel {
  name: string;
  lng: number;
  lat: number;
  minZoom?: number;
}

const OCEAN_LABELS: OceanLabel[] = [
  { name: 'OCÉANO PACÍFICO', lng: -145, lat: 8 },
  { name: 'OCÉANO ATLÁNTICO', lng: -36, lat: 24 },
  { name: 'ATLÁNTICO SUR', lng: -20, lat: -28 },
  { name: 'OCÉANO ÍNDICO', lng: 76, lat: -18 },
  { name: 'OCÉANO ÁRTICO', lng: 10, lat: 76 },
  { name: 'MAR MEDITERRÁNEO', lng: 18, lat: 35.5, minZoom: 1.4 },
  { name: 'MAR CARIBE', lng: -75, lat: 15.5, minZoom: 1.5 },
  { name: 'MAR DE ARABIA', lng: 64, lat: 14, minZoom: 1.6 },
  { name: 'MAR DE CHINA', lng: 115, lat: 14, minZoom: 1.6 },
  { name: 'MAR ROJO', lng: 38.5, lat: 20, minZoom: 2.2 },
];

// Warm grand-strategy / President Simulator illustrated terrain palette
const STRATEGY_PALETTE = [
  '#c9b98b', // Warm parchment sand
  '#a9bc8c', // Sage meadow
  '#d2b482', // Golden ochre
  '#9ab389', // Olive highland
  '#c8a97e', // Terracotta sand
  '#b4c292', // Light pasture
  '#c2b280', // Khaki plains
  '#9eb595', // Soft forest
];

function getCountryTerrainColor(country: ProcessedEntity): string {
  const lat = country.centroidLat;
  const lng = country.centroidLng;
  const seed = country.colorSeed ?? 0;

  // High-latitude snow / tundra
  if (lat > 62) {
    return seed % 2 === 0 ? '#cfd9d5' : '#c4d2ce';
  }
  // Sahara, Arabia, Central Asia, Australian Outback deserts
  const isSaharaArabia = lat >= 13 && lat <= 33 && lng >= -18 && lng <= 60;
  const isOutback = lat >= -32 && lat <= -17 && lng >= 115 && lng <= 145;
  if (isSaharaArabia || isOutback) {
    const desertShades = ['#e3cc98', '#dcc288', '#e6d3a3', '#d6b97c'];
    return desertShades[seed % desertShades.length];
  }
  // Equatorial lush zones
  if (lat >= -12 && lat <= 12) {
    const lushShades = ['#8fae7a', '#9bb884', '#85a673', '#a3bd89'];
    return lushShades[seed % lushShades.length];
  }

  return STRATEGY_PALETTE[seed % STRATEGY_PALETTE.length];
}

function createTerrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  // Subtle parchment/topographic grain
  for (let i = 0; i < 420; i++) {
    const x = (i * 37) % 96;
    const y = (i * 53 + (i % 7) * 11) % 96;
    const light = i % 2 === 0;
    tctx.fillStyle = light ? 'rgba(255, 250, 235, 0.09)' : 'rgba(65, 50, 30, 0.08)';
    tctx.fillRect(x, y, 2, 2);
  }
  return ctx.createPattern(tile, 'repeat');
}

function traceRings(ctx: CanvasRenderingContext2D, rings: Float32Array[]) {
  ctx.beginPath();
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const n = ring.length;
    if (n < 4) continue;
    ctx.moveTo(ring[0], ring[1]);
    for (let j = 2; j < n; j += 2) {
      ctx.lineTo(ring[j], ring[j + 1]);
    }
    ctx.closePath();
  }
}

export const WorldMap2D: React.FC<WorldMap2DProps> = ({
  countriesData,
  provincesData,
  selectedProvince,
  selectedCountry,
  onSelectProvince,
  showProvinces,
  showLabels,
  provinceFactions,
  zoomLevel,
  onZoomChange,
  cameraTrigger = 0,
}) => {
  const containerRef = useRef<View>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const webViewRef = useRef<WebView | null>(null);
  const [isWebViewReady, setIsWebViewReady] = useState(false);
  const terrainPatternRef = useRef<CanvasPattern | null>(null);
  const viewportSizeRef = useRef({ width: 0, height: 0, dpr: 1 });

  // Processed in-memory vectors
  const countriesRef = useRef<ProcessedEntity[]>([]);
  const provincesRef = useRef<ProcessedEntity[]>([]);
  const oceanPointsRef = useRef<{ name: string; x: number; y: number; minZoom: number }[]>([]);

  // Camera state (Map space: 0..MAP_WIDTH, 0..MAP_HEIGHT)
  const cameraRef = useRef({
    x: MAP_WIDTH * 0.48,
    y: MAP_HEIGHT * 0.44,
    zoom: zoomLevel || 1.15,
  });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const touchPinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });

  const [isDataReady, setIsDataReady] = useState(false);

  // Initialize and project geometry once
  useEffect(() => {
    if (!countriesData || countriesData.length === 0) return;

    // Project ocean labels
    oceanPointsRef.current = OCEAN_LABELS.map((o) => {
      const pt = lngLatToMap(o.lng, o.lat);
      return { name: o.name, x: pt.x, y: pt.y, minZoom: o.minZoom ?? 0.8 };
    });

    // Project countries (using true centroid for accurate label placement)
    const processedCountries: ProcessedEntity[] = countriesData.map((c) => {
      const { rings, minX, minY, maxX, maxY } = projectRings(c.r);
      const centroid = lngLatToMap(c.x, c.y);
      const code0 = c.c.charCodeAt(0) || 65;
      const code1 = c.c.charCodeAt(1) || 66;
      const code2 = c.c.charCodeAt(2) || 67;
      return {
        id: c.c,
        code: c.c,
        name: c.n || c.c,
        centroidLng: c.x,
        centroidLat: c.y,
        mapCenterX: centroid.x,
        mapCenterY: centroid.y,
        minX,
        minY,
        maxX,
        maxY,
        rings,
        colorSeed: (code0 * 31 + code1 * 17 + code2 * 7) % STRATEGY_PALETTE.length,
      };
    });

    // Sort larger countries first so their labels win collision checks
    processedCountries.sort(
      (a, b) => (b.maxX - b.minX) * (b.maxY - b.minY) - (a.maxX - a.minX) * (a.maxY - a.minY)
    );
    countriesRef.current = processedCountries;

    // Project provinces (using true centroid)
    const processedProvs: ProcessedEntity[] = provincesData.map((p) => {
      const { rings, minX, minY, maxX, maxY } = projectRings(p.r);
      const centroid = lngLatToMap(p.x, p.y);
      return {
        id: p.i,
        code: p.c,
        name: p.n || `Provincia ${p.i}`,
        countryName: p.a,
        type: p.t,
        centroidLng: p.x,
        centroidLat: p.y,
        mapCenterX: centroid.x,
        mapCenterY: centroid.y,
        minX,
        minY,
        maxX,
        maxY,
        rings,
      };
    });

    // Sort larger provinces first for cleaner label priority when zoomed in
    processedProvs.sort(
      (a, b) => (b.maxX - b.minX) * (b.maxY - b.minY) - (a.maxX - a.minX) * (a.maxY - a.minY)
    );
    provincesRef.current = processedProvs;
    setIsDataReady(true);
  }, [countriesData, provincesData]);

  // Main high-performance render loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { width, height, dpr } = viewportSizeRef.current;
    if (width === 0 || height === 0) return;

    if (!terrainPatternRef.current) {
      terrainPatternRef.current = createTerrainPattern(ctx);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { x: camX, y: camY, zoom } = cameraRef.current;
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * zoom;

    // Viewport bounds in map space
    const viewMinX = camX - width / (2 * scale);
    const viewMaxX = camX + width / (2 * scale);
    const viewMinY = camY - height / (2 * scale);
    const viewMaxY = camY + height / (2 * scale);

    // 1. Rich Strategy-Game Ocean Background
    const oceanGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.85
    );
    oceanGrad.addColorStop(0, '#2a6596');
    oceanGrad.addColorStop(0.55, '#1d4f7a');
    oceanGrad.addColorStop(1, '#123557');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Subtle Nautical Graticule Grid
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= MAP_WIDTH; gx += MAP_WIDTH / 12) {
      const sx = width / 2 + (gx - camX) * scale;
      if (sx >= 0 && sx <= width) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
        ctx.stroke();
      }
    }
    for (let gy = 0; gy <= MAP_HEIGHT; gy += MAP_HEIGHT / 8) {
      const sy = height / 2 + (gy - camY) * scale;
      if (sy >= 0 && sy <= height) {
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2B. Ocean & Sea Names (behind landmasses, MA 3 style)
    if (showLabels) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const oceanFontSize = Math.max(9, Math.min(16, Math.round(9 + zoom * 1.4)));
      ctx.font = `italic 600 ${oceanFontSize}px Georgia, 'Times New Roman', serif`;
      ctx.fillStyle = 'rgba(205, 234, 255, 0.36)';

      const oceans = oceanPointsRef.current;
      for (let i = 0; i < oceans.length; i++) {
        const o = oceans[i];
        if (zoom < o.minZoom) continue;
        const sx = width / 2 + (o.x - camX) * scale;
        const sy = height / 2 + (o.y - camY) * scale;
        if (sx < -60 || sx > width + 60 || sy < -20 || sy > height + 20) continue;
        ctx.fillText(o.name, sx, sy);
      }
      ctx.restore();
    }

    // 3. Transform to map space for drawing vector paths
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    const countries = countriesRef.current;
    const provinces = provincesRef.current;

    // Collect visible countries once for multi-pass rendering
    const visibleCountries: ProcessedEntity[] = [];
    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      if (c.maxX >= viewMinX && c.minX <= viewMaxX && c.maxY >= viewMinY && c.minY <= viewMaxY) {
        visibleCountries.push(c);
      }
    }

    // 3A. Shallow-water Coastal Glow + Landmass Drop Shadow
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 6.5 / scale;
    for (let i = 0; i < visibleCountries.length; i++) {
      traceRings(ctx, visibleCountries[i].rings);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    const shadowOffset = 2.6 / scale;
    ctx.translate(shadowOffset, shadowOffset * 1.25);
    ctx.fillStyle = 'rgba(7, 23, 42, 0.42)';
    for (let i = 0; i < visibleCountries.length; i++) {
      traceRings(ctx, visibleCountries[i].rings);
      ctx.fill();
    }
    ctx.restore();

    // 3B. Crisp White Coastline Outer Rim (Signature MA 3 Game Look)
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2.6 / scale;
    for (let i = 0; i < visibleCountries.length; i++) {
      traceRings(ctx, visibleCountries[i].rings);
      ctx.stroke();
    }
    ctx.restore();

    // 3C. Draw Countries Fill (Warm Illustrated Terrain Palette)
    for (let i = 0; i < visibleCountries.length; i++) {
      const c = visibleCountries[i];
      traceRings(ctx, c.rings);

      const isSelectedCountry = selectedCountry && selectedCountry.code === c.code;
      ctx.fillStyle = getCountryTerrainColor(c);
      ctx.fill();

      // Overlay subtle parchment/terrain grain
      if (terrainPatternRef.current) {
        ctx.fillStyle = terrainPatternRef.current;
        ctx.fill();
      }

      if (isSelectedCountry) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
      }
    }

    // 3D. Draw Provinces (Factions + Zoom-in Borders)
    if (showProvinces && provinces.length > 0) {
      const drawBorders = zoom >= 1.5;
      const borderAlpha = Math.min(0.55, Math.max(0.18, (zoom - 1.3) * 0.22));
      ctx.lineWidth = 0.7 / scale;
      ctx.lineJoin = 'round';

      for (let i = 0; i < provinces.length; i++) {
        const p = provinces[i];
        if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) {
          continue;
        }

        const faction = provinceFactions[p.id];
        const isSelected = selectedProvince && selectedProvince.id === p.id;
        const isInSelectedCountry = selectedCountry && selectedCountry.code === p.code;

        if (faction || isSelected) {
          traceRings(ctx, p.rings);
          if (isSelected) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.58)';
          } else if (faction === 'player') {
            ctx.fillStyle = 'rgba(37, 99, 235, 0.50)';
          } else if (faction === 'enemy') {
            ctx.fillStyle = 'rgba(220, 38, 38, 0.50)';
          } else if (faction === 'ally') {
            ctx.fillStyle = 'rgba(22, 163, 74, 0.48)';
          } else {
            ctx.fillStyle = 'rgba(100, 116, 139, 0.30)';
          }
          ctx.fill();
        }

        if (drawBorders || isSelected || isInSelectedCountry || faction) {
          traceRings(ctx, p.rings);
          if (isSelected) {
            ctx.save();
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.4 / scale;
            ctx.stroke();
            ctx.restore();
          } else if (faction === 'player') {
            ctx.save();
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
            ctx.lineWidth = 1.15 / scale;
            ctx.stroke();
            ctx.restore();
          } else if (faction === 'enemy') {
            ctx.save();
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
            ctx.lineWidth = 1.15 / scale;
            ctx.stroke();
            ctx.restore();
          } else if (faction === 'ally') {
            ctx.save();
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.9)';
            ctx.lineWidth = 1.15 / scale;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.strokeStyle = isInSelectedCountry
              ? 'rgba(51, 41, 28, 0.48)'
              : `rgba(72, 58, 38, ${borderAlpha.toFixed(2)})`;
            ctx.stroke();
          }
        }
      }
    }

    // 3E. Draw Country Borders on Top (Crisp Cartographic Borders)
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.35 / scale;
    ctx.strokeStyle = 'rgba(66, 52, 34, 0.72)';
    for (let i = 0; i < visibleCountries.length; i++) {
      const c = visibleCountries[i];
      traceRings(ctx, c.rings);
      const isSelectedCountry = selectedCountry && selectedCountry.code === c.code;
      if (isSelectedCountry) {
        ctx.save();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.8 / scale;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.stroke();
      }
    }

    ctx.restore(); // Exit map space

    // 4. SCREEN-SPACE CRISP GAME LABELS (Countries at world view -> Provinces on zoom)
    if (showLabels) {
      const placedRects: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const overlapsAny = (x1: number, y1: number, x2: number, y2: number) => {
        for (let k = 0; k < placedRects.length; k++) {
          const r = placedRects[k];
          if (!(x2 < r.x1 || x1 > r.x2 || y2 < r.y1 || y1 > r.y2)) {
            return true;
          }
        }
        return false;
      };

      const showingProvincesLabels = showProvinces && zoom >= 2.2;

      // 4A. Province Labels (Priority when zoomed in!)
      if (showingProvincesLabels || selectedProvince) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const provFontSize = Math.max(10, Math.min(14, Math.round(8.5 + zoom * 1.15)));
        ctx.font = `700 ${provFontSize}px 'Segoe UI', Roboto, sans-serif`;

        for (let i = 0; i < provinces.length; i++) {
          const p = provinces[i];
          const isSelected = selectedProvince && selectedProvince.id === p.id;
          const isInSelectedCountry = selectedCountry && selectedCountry.code === p.code;

          if (!isSelected) {
            if (!showingProvincesLabels && !isInSelectedCountry) continue;
            if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) {
              continue;
            }
            const boxWidthPx = (p.maxX - p.minX) * scale;
            const minBox = isInSelectedCountry ? 18 : 26;
            if (boxWidthPx < minBox && zoom < 5.0) continue;
          }

          const sx = width / 2 + (p.mapCenterX - camX) * scale;
          const sy = height / 2 + (p.mapCenterY - camY) * scale;
          if (sx < 14 || sx > width - 14 || sy < 14 || sy > height - 14) continue;

          const label = p.name;
          const textMetrics = ctx.measureText(label);
          const halfTw = textMetrics.width / 2;
          const halfTh = provFontSize * 0.55;

          const rx1 = sx - halfTw - 4;
          const ry1 = sy - halfTh - 2;
          const rx2 = sx + halfTw + 4;
          const ry2 = sy + halfTh + 2;

          if (!isSelected && overlapsAny(rx1, ry1, rx2, ry2)) continue;
          placedRects.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });

          ctx.lineJoin = 'round';
          ctx.lineWidth = isSelected ? 4 : 3.2;
          ctx.strokeStyle = isSelected ? 'rgba(30, 20, 5, 0.95)' : 'rgba(24, 20, 14, 0.85)';
          ctx.strokeText(label, sx, sy);

          ctx.fillStyle = isSelected ? '#fde047' : '#f8fafc';
          ctx.fillText(label, sx, sy);
        }
      }

      // 4B. Country Labels (Bold MA 3 style, fades to subtle header when deep-zoomed into provinces)
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      const countryAlpha = showingProvincesLabels
        ? Math.max(0.32, 1 - (zoom - 2.2) * 0.35)
        : 1.0;
      ctx.globalAlpha = countryAlpha;

      for (let i = 0; i < visibleCountries.length; i++) {
        const c = visibleCountries[i];
        const boxWidthPx = (c.maxX - c.minX) * scale;
        if (boxWidthPx < 22 && zoom < 2.5) continue;

        const sx = width / 2 + (c.mapCenterX - camX) * scale;
        const sy = height / 2 + (c.mapCenterY - camY) * scale;
        if (sx < 24 || sx > width - 24 || sy < 20 || sy > height - 20) continue;

        // Proportional game-style sizing based on country screen size
        const dynamicSize = Math.round(Math.min(20, Math.max(10, boxWidthPx * 0.14 + zoom * 1.4)));
        ctx.font = `900 ${dynamicSize}px 'Segoe UI', Roboto, Arial, sans-serif`;

        const label = c.name.toUpperCase();
        const textMetrics = ctx.measureText(label);
        const halfTw = textMetrics.width / 2;
        const halfTh = dynamicSize * 0.58;

        const rx1 = sx - halfTw - 5;
        const ry1 = sy - halfTh - 3;
        const rx2 = sx + halfTw + 5;
        const ry2 = sy + halfTh + 3;

        if (!showingProvincesLabels && overlapsAny(rx1, ry1, rx2, ry2)) continue;
        if (!showingProvincesLabels) {
          placedRects.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });
        }

        // Bold dark outline (MA 3 President Simulator style)
        ctx.lineWidth = Math.max(3.2, dynamicSize * 0.24);
        ctx.strokeStyle = 'rgba(22, 18, 12, 0.92)';
        ctx.strokeText(label, sx, sy);

        // Crisp white fill
        ctx.fillStyle = selectedCountry?.code === c.code ? '#fef08a' : '#ffffff';
        ctx.fillText(label, sx, sy);
      }
      ctx.restore();
    }
  }, [
    showProvinces,
    showLabels,
    selectedProvince,
    selectedCountry,
    provinceFactions,
  ]);

  // Sync zoom level from parent props (e.g. + / - buttons)
  useEffect(() => {
    if (zoomLevel && Math.abs(cameraRef.current.zoom - zoomLevel) > 0.05) {
      cameraRef.current.zoom = zoomLevel;
      render();
    }
  }, [zoomLevel, render]);

  // Reset camera trigger
  useEffect(() => {
    if (cameraTrigger > 0) {
      cameraRef.current = {
        x: MAP_WIDTH * 0.48,
        y: MAP_HEIGHT * 0.44,
        zoom: 1.15,
      };
      if (onZoomChange) onZoomChange(1.15);
      render();
    }
  }, [cameraTrigger, onZoomChange, render]);

  // Handle Resize (HiDPI crisp rendering)
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      viewportSizeRef.current = { width: rect.width, height: rect.height, dpr };
      render();
    };

    if (Platform.OS === 'web') {
      window.addEventListener('resize', handleResize);
      handleResize();
      return () => window.removeEventListener('resize', handleResize);
    }
  }, [render, isDataReady]);

  // Helper: zoom centered on a screen point
  const zoomAtPoint = useCallback(
    (screenX: number, screenY: number, newZoomRaw: number) => {
      const { width, height } = viewportSizeRef.current;
      if (width === 0 || height === 0) return;

      const oldZoom = cameraRef.current.zoom;
      const newZoom = Math.max(0.9, Math.min(18.0, newZoomRaw));
      const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;

      const oldScale = baseScale * oldZoom;
      const newScale = baseScale * newZoom;

      const focalMapX = cameraRef.current.x + (screenX - width / 2) / oldScale;
      const focalMapY = cameraRef.current.y + (screenY - height / 2) / oldScale;

      cameraRef.current.x = Math.max(0, Math.min(MAP_WIDTH, focalMapX - (screenX - width / 2) / newScale));
      cameraRef.current.y = Math.max(0, Math.min(MAP_HEIGHT, focalMapY - (screenY - height / 2) / newScale));
      cameraRef.current.zoom = newZoom;

      if (onZoomChange) onZoomChange(newZoom);
      render();
    },
    [onZoomChange, render]
  );

  // Touch and Mouse Interaction Handlers
  const handlePointerDown = (clientX: number, clientY: number) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: clientX, y: clientY };
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!isDraggingRef.current) return;
    const { width, height } = viewportSizeRef.current;
    if (width === 0 || height === 0) return;

    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    dragStartRef.current = { x: clientX, y: clientY };

    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * cameraRef.current.zoom;

    cameraRef.current.x = Math.max(0, Math.min(MAP_WIDTH, cameraRef.current.x - dx / scale));
    cameraRef.current.y = Math.max(0, Math.min(MAP_HEIGHT, cameraRef.current.y - dy / scale));
    render();
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    touchPinchRef.current = null;
  };

  const handleClick = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const clickX = clientX - rect.left;
      const clickY = clientY - rect.top;

      const now = Date.now();
      const dt = now - lastTapRef.current.time;
      const dist = Math.hypot(clickX - lastTapRef.current.x, clickY - lastTapRef.current.y);
      lastTapRef.current = { time: now, x: clickX, y: clickY };

      // Double-tap zooms into the tapped region to reveal provinces
      if (dt < 300 && dist < 28) {
        zoomAtPoint(clickX, clickY, cameraRef.current.zoom * 1.9);
        return;
      }

      const { width, height } = viewportSizeRef.current;
      const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
      const scale = baseScale * cameraRef.current.zoom;

      const mapX = cameraRef.current.x + (clickX - width / 2) / scale;
      const mapY = cameraRef.current.y + (clickY - height / 2) / scale;

      let foundProv: ProcessedEntity | null = null;
      if (showProvinces || cameraRef.current.zoom >= 1.5) {
        foundProv = findEntityAt(mapX, mapY, provincesRef.current);
      }

      const foundCountry = findEntityAt(mapX, mapY, countriesRef.current);
      onSelectProvince(foundProv, foundCountry);
      render();
    },
    [onSelectProvince, render, showProvinces, zoomAtPoint]
  );

  // Mount canvas and register listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let clickStartPos = { x: 0, y: 0 };
    let clickStartTime = 0;

    const onMouseDown = (e: MouseEvent) => {
      clickStartPos = { x: e.clientX, y: e.clientY };
      clickStartTime = Date.now();
      handlePointerDown(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      handlePointerMove(e.clientX, e.clientY);
    };

    const onMouseUp = (e: MouseEvent) => {
      handlePointerUp();
      const dist = Math.hypot(e.clientX - clickStartPos.x, e.clientY - clickStartPos.y);
      if (dist < 5 && Date.now() - clickStartTime < 350) {
        handleClick(e.clientX, e.clientY);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const zoomFactor = e.deltaY < 0 ? 1.18 : 0.85;
      zoomAtPoint(e.clientX - rect.left, e.clientY - rect.top, cameraRef.current.zoom * zoomFactor);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        clickStartPos = { x: t.clientX, y: t.clientY };
        clickStartTime = Date.now();
        handlePointerDown(t.clientX, t.clientY);
      } else if (e.touches.length === 2) {
        isDraggingRef.current = false;
        const rect = canvas.getBoundingClientRect();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        touchPinchRef.current = {
          dist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
          midX: (t0.clientX + t1.clientX) / 2 - rect.left,
          midY: (t0.clientY + t1.clientY) / 2 - rect.top,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      } else if (e.touches.length === 2 && touchPinchRef.current !== null) {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const currentDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
        const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
        const factor = currentDist / Math.max(1, touchPinchRef.current.dist);
        touchPinchRef.current = { dist: currentDist, midX, midY };
        zoomAtPoint(midX, midY, cameraRef.current.zoom * factor);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      handlePointerUp();
      if (e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        const dist = Math.hypot(t.clientX - clickStartPos.x, t.clientY - clickStartPos.y);
        if (dist < 10 && Date.now() - clickStartTime < 350) {
          handleClick(t.clientX, t.clientY);
        }
      }
    };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });

    render();

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }, [render, handleClick, zoomAtPoint]);

  // Native Mobile (Android/iOS) WebView Bridge
  useEffect(() => {
    if (Platform.OS === 'web' || !isWebViewReady || !webViewRef.current) return;
    if (!countriesData.length) return;
    webViewRef.current.postMessage(
      JSON.stringify({
        type: 'INIT_DATA',
        countries: countriesData,
        provinces: provincesData,
      })
    );
  }, [isWebViewReady, countriesData, provincesData]);

  useEffect(() => {
    if (Platform.OS === 'web' || !isWebViewReady || !webViewRef.current) return;
    webViewRef.current.postMessage(
      JSON.stringify({
        type: 'SYNC_STATE',
        showProvinces,
        showLabels,
        selectedProvinceId: selectedProvince?.id ?? null,
        selectedCountryCode: selectedCountry?.code ?? null,
        provinceFactions,
        zoomLevel,
      })
    );
  }, [
    isWebViewReady,
    showProvinces,
    showLabels,
    selectedProvince,
    selectedCountry,
    provinceFactions,
    zoomLevel,
  ]);

  useEffect(() => {
    if (Platform.OS === 'web' || !isWebViewReady || !webViewRef.current || cameraTrigger <= 0) return;
    webViewRef.current.postMessage(JSON.stringify({ type: 'RESET_CAMERA' }));
  }, [cameraTrigger, isWebViewReady]);

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === 'READY') {
          setIsWebViewReady(true);
        } else if (msg.type === 'ZOOM' && typeof msg.zoom === 'number') {
          if (onZoomChange) onZoomChange(msg.zoom);
        } else if (msg.type === 'SELECT') {
          const foundProv = msg.provinceId
            ? provincesRef.current.find((p) => p.id === msg.provinceId) ?? null
            : null;
          const foundCountry = msg.countryCode
            ? countriesRef.current.find((c) => c.code === msg.countryCode) ?? null
            : null;
          onSelectProvince(foundProv, foundCountry);
        }
      } catch (err) {
        console.warn('WebView message parse error:', err);
      }
    },
    [onSelectProvince, onZoomChange]
  );

  if (Platform.OS !== 'web') {
    return (
      <View ref={containerRef} style={styles.container}>
        <WebView
          ref={webViewRef}
          source={{ html: MAP_WEBVIEW_HTML }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          androidLayerType="hardware"
          onMessage={handleWebViewMessage}
        />
      </View>
    );
  }

  return (
    <View ref={containerRef} style={styles.container}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
          cursor: isDraggingRef.current ? 'grabbing' : 'grab',
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#123557',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#123557',
  },
});
