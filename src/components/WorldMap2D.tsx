import React, { useRef, useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, Platform, Dimensions } from 'react-native';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  ProcessedEntity,
  projectRings,
  findEntityAt,
  RawCountry,
  RawProvince,
} from '../geo/projection';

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
  cameraTrigger?: number; // Increment to trigger reset camera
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

  // Processed in-memory vectors
  const countriesRef = useRef<ProcessedEntity[]>([]);
  const provincesRef = useRef<ProcessedEntity[]>([]);
  const provincesByCountryRef = useRef<Record<string, ProcessedEntity[]>>({});

  // Camera state (Map space: 0..MAP_WIDTH, 0..MAP_HEIGHT)
  const cameraRef = useRef({
    x: MAP_WIDTH * 0.48,
    y: MAP_HEIGHT * 0.44,
    zoom: zoomLevel || 1.15,
  });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const touchDistanceRef = useRef<number | null>(null);

  const [isDataReady, setIsDataReady] = useState(false);

  // Initialize and project geometry once
  useEffect(() => {
    if (!countriesData || countriesData.length === 0) return;

    // Project countries
    const processedCountries: ProcessedEntity[] = countriesData.map((c) => {
      const { rings, minX, minY, maxX, maxY } = projectRings(c.r);
      const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
      return {
        id: c.c,
        code: c.c,
        name: c.n || c.c,
        centroidLng: c.x,
        centroidLat: c.y,
        mapCenterX: center.x,
        mapCenterY: center.y,
        minX,
        minY,
        maxX,
        maxY,
        rings,
        colorSeed: (c.c.charCodeAt(0) * 31 + c.c.charCodeAt(1)) % 5,
      };
    });
    countriesRef.current = processedCountries;

    // Project provinces
    const byCountry: Record<string, ProcessedEntity[]> = {};
    const processedProvs: ProcessedEntity[] = provincesData.map((p) => {
      const { rings, minX, minY, maxX, maxY } = projectRings(p.r);
      const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
      const item: ProcessedEntity = {
        id: p.i,
        code: p.c,
        name: p.n || `Provincia ${p.i}`,
        countryName: p.a,
        type: p.t,
        centroidLng: p.x,
        centroidLat: p.y,
        mapCenterX: center.x,
        mapCenterY: center.y,
        minX,
        minY,
        maxX,
        maxY,
        rings,
      };

      if (!byCountry[p.c]) byCountry[p.c] = [];
      byCountry[p.c].push(item);
      return item;
    });

    provincesRef.current = processedProvs;
    provincesByCountryRef.current = byCountry;
    setIsDataReady(true);
  }, [countriesData, provincesData]);

  // Sync zoom level from parent props
  useEffect(() => {
    if (zoomLevel && Math.abs(cameraRef.current.zoom - zoomLevel) > 0.05) {
      cameraRef.current.zoom = zoomLevel;
      render();
    }
  }, [zoomLevel]);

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
  }, [cameraTrigger]);

  // Main high-performance render loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return;

    const { x: camX, y: camY, zoom } = cameraRef.current;
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * zoom;

    // Viewport bounds in map space
    const viewMinX = camX - width / (2 * scale);
    const viewMaxX = camX + width / (2 * scale);
    const viewMinY = camY - height / (2 * scale);
    const viewMaxY = camY + height / (2 * scale);

    // 1. Clear background (Tactical ocean)
    const oceanGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      50,
      width / 2,
      height / 2,
      Math.max(width, height)
    );
    oceanGrad.addColorStop(0, '#0d2847');
    oceanGrad.addColorStop(0.5, '#0a1d33');
    oceanGrad.addColorStop(1, '#05111e');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Graticules (Lat/Lon tactical lines)
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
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

    // 3. Transform to map space for drawing vector paths
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    const countries = countriesRef.current;
    const provinces = provincesRef.current;

    // Palette
    const countryFills = [
      '#1e293b',
      '#1b2d42',
      '#19354a',
      '#202e3d',
      '#1e2d38',
    ];

    // Landmass Drop Shadow (2D Relief Tactical Depth)
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    const shadowOffset = 3.5 / scale;
    ctx.save();
    ctx.translate(shadowOffset, shadowOffset * 1.3);
    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      if (c.maxX < viewMinX || c.minX > viewMaxX || c.maxY < viewMinY || c.minY > viewMaxY) {
        continue;
      }
      ctx.beginPath();
      for (let r = 0; r < c.rings.length; r++) {
        const ring = c.rings[r];
        const n = ring.length;
        if (n < 4) continue;
        ctx.moveTo(ring[0], ring[1]);
        for (let j = 2; j < n; j += 2) {
          ctx.lineTo(ring[j], ring[j + 1]);
        }
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();

    // Draw Countries Fill
    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      if (c.maxX < viewMinX || c.minX > viewMaxX || c.maxY < viewMinY || c.minY > viewMaxY) {
        continue;
      }

      ctx.beginPath();
      for (let r = 0; r < c.rings.length; r++) {
        const ring = c.rings[r];
        const n = ring.length;
        if (n < 4) continue;
        ctx.moveTo(ring[0], ring[1]);
        for (let j = 2; j < n; j += 2) {
          ctx.lineTo(ring[j], ring[j + 1]);
        }
        ctx.closePath();
      }

      const isSelectedCountry = selectedCountry && selectedCountry.code === c.code;
      if (isSelectedCountry) {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
      } else {
        ctx.fillStyle = countryFills[(c.colorSeed || 0) % countryFills.length];
      }
      ctx.fill();
    }

    // Draw Provinces (if enabled)
    const drawProvincesNow = showProvinces;
    if (drawProvincesNow && provinces.length > 0) {
      const drawBorders = zoom >= 1.6;
      ctx.lineWidth = 0.6 / scale;

      for (let i = 0; i < provinces.length; i++) {
        const p = provinces[i];
        if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) {
          continue;
        }

        const faction = provinceFactions[p.id];
        const isSelected = selectedProvince && selectedProvince.id === p.id;

        if (faction || isSelected) {
          ctx.beginPath();
          for (let r = 0; r < p.rings.length; r++) {
            const ring = p.rings[r];
            const n = ring.length;
            if (n < 4) continue;
            ctx.moveTo(ring[0], ring[1]);
            for (let j = 2; j < n; j += 2) {
              ctx.lineTo(ring[j], ring[j + 1]);
            }
            ctx.closePath();
          }

          if (isSelected) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.65)'; // Golden highlight for selected province
          } else if (faction === 'player') {
            ctx.fillStyle = 'rgba(37, 99, 235, 0.60)'; // Blue for Player
          } else if (faction === 'enemy') {
            ctx.fillStyle = 'rgba(220, 38, 38, 0.60)'; // Red for Enemy
          } else if (faction === 'ally') {
            ctx.fillStyle = 'rgba(22, 163, 74, 0.60)'; // Green for Ally
          } else {
            ctx.fillStyle = 'rgba(71, 85, 105, 0.40)';
          }
          ctx.fill();
        }

        if (drawBorders || isSelected || faction) {
          ctx.beginPath();
          for (let r = 0; r < p.rings.length; r++) {
            const ring = p.rings[r];
            const n = ring.length;
            if (n < 4) continue;
            ctx.moveTo(ring[0], ring[1]);
            for (let j = 2; j < n; j += 2) {
              ctx.lineTo(ring[j], ring[j + 1]);
            }
            ctx.closePath();
          }

          if (isSelected) {
            ctx.save();
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.4 / scale;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
            ctx.stroke();
          }
        }
      }
    }

    // Draw Country Borders on Top
    ctx.lineWidth = 1.1 / scale;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      if (c.maxX < viewMinX || c.minX > viewMaxX || c.maxY < viewMinY || c.minY > viewMaxY) {
        continue;
      }

      ctx.beginPath();
      for (let r = 0; r < c.rings.length; r++) {
        const ring = c.rings[r];
        const n = ring.length;
        if (n < 4) continue;
        ctx.moveTo(ring[0], ring[1]);
        for (let j = 2; j < n; j += 2) {
          ctx.lineTo(ring[j], ring[j + 1]);
        }
        ctx.closePath();
      }

      const isSelectedCountry = selectedCountry && selectedCountry.code === c.code;
      if (isSelectedCountry) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2 / scale;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.stroke();
      }
    }

    ctx.restore(); // Exit map space

    // 4. SCREEN-SPACE CRISP LABELS (Anti-aliased, collision-free, readable at every zoom)
    if (showLabels) {
      const placedRects: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const overlapsAny = (
        x1: number,
        y1: number,
        x2: number,
        y2: number
      ) => {
        for (let k = 0; k < placedRects.length; k++) {
          const r = placedRects[k];
          if (!(x2 < r.x1 || x1 > r.x2 || y2 < r.y1 || y1 > r.y2)) {
            return true;
          }
        }
        return false;
      };

      // 4A. Country Labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const countryFontSize = Math.max(10, Math.min(18, Math.round(9 + zoom * 2.2)));
      ctx.font = `bold ${countryFontSize}px 'Segoe UI', Roboto, sans-serif`;

      for (let i = 0; i < countries.length; i++) {
        const c = countries[i];
        if (c.maxX < viewMinX || c.minX > viewMaxX || c.maxY < viewMinY || c.minY > viewMaxY) {
          continue;
        }

        const boxWidthPx = (c.maxX - c.minX) * scale;
        if (boxWidthPx < 28 && zoom < 3) continue;

        const sx = width / 2 + (c.mapCenterX - camX) * scale;
        const sy = height / 2 + (c.mapCenterY - camY) * scale;

        if (sx < 20 || sx > width - 20 || sy < 20 || sy > height - 20) continue;

        const label = c.name.toUpperCase();
        const textMetrics = ctx.measureText(label);
        const halfTw = textMetrics.width / 2;
        const halfTh = countryFontSize * 0.6;

        const rx1 = sx - halfTw - 4;
        const ry1 = sy - halfTh - 2;
        const rx2 = sx + halfTw + 4;
        const ry2 = sy + halfTh + 2;

        if (overlapsAny(rx1, ry1, rx2, ry2)) continue;
        placedRects.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });

        // Dark Halo for maximum contrast
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(7, 20, 34, 0.92)';
        ctx.strokeText(label, sx, sy);

        // Crisp White fill
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, sx, sy);
      }

      // 4B. Province Labels (Zoom-in detail)
      if (showProvinces && (zoom >= 2.6 || selectedProvince)) {
        const provFontSize = Math.max(9, Math.min(14, Math.round(8 + zoom * 1.4)));
        ctx.font = `600 ${provFontSize}px 'Segoe UI', Roboto, sans-serif`;

        for (let i = 0; i < provinces.length; i++) {
          const p = provinces[i];
          const isSelected = selectedProvince && selectedProvince.id === p.id;

          if (!isSelected) {
            if (p.maxX < viewMinX || p.minX > viewMaxX || p.maxY < viewMinY || p.minY > viewMaxY) {
              continue;
            }
            const boxWidthPx = (p.maxX - p.minX) * scale;
            if (boxWidthPx < 32 && zoom < 4.5) continue;
          }

          const sx = width / 2 + (p.mapCenterX - camX) * scale;
          const sy = height / 2 + (p.mapCenterY - camY) * scale;

          if (sx < 12 || sx > width - 12 || sy < 12 || sy > height - 12) continue;

          const label = p.name;
          const textMetrics = ctx.measureText(label);
          const halfTw = textMetrics.width / 2;
          const halfTh = provFontSize * 0.55;

          const rx1 = sx - halfTw - 3;
          const ry1 = sy - halfTh - 2;
          const rx2 = sx + halfTw + 3;
          const ry2 = sy + halfTh + 2;

          if (!isSelected && overlapsAny(rx1, ry1, rx2, ry2)) continue;
          placedRects.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2 });

          // Halo
          ctx.lineWidth = 3;
          ctx.strokeStyle = isSelected ? 'rgba(30, 27, 75, 0.95)' : 'rgba(10, 22, 38, 0.88)';
          ctx.strokeText(label, sx, sy);

          // Fill
          ctx.fillStyle = isSelected ? '#fde047' : '#cbd5e1';
          ctx.fillText(label, sx, sy);
        }
      }
    }
  }, [
    showProvinces,
    showLabels,
    selectedProvince,
    selectedCountry,
    provinceFactions,
  ]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr, dpr);
      render();
    };

    if (Platform.OS === 'web') {
      window.addEventListener('resize', handleResize);
      handleResize();
      return () => window.removeEventListener('resize', handleResize);
    }
  }, [render, isDataReady]);

  // Touch and Mouse Interaction Handlers
  const handlePointerDown = (clientX: number, clientY: number) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: clientX, y: clientY };
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!isDraggingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    dragStartRef.current = { x: clientX, y: clientY };

    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * cameraRef.current.zoom;

    cameraRef.current.x = Math.max(0, Math.min(MAP_WIDTH, cameraRef.current.x - dx / scale));
    cameraRef.current.y = Math.max(0, Math.min(MAP_HEIGHT, cameraRef.current.y - dy / scale));
    render();
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    touchDistanceRef.current = null;
  };

  const handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const zoomFactor = e.deltaY < 0 ? 1.18 : 0.85;
    const oldZoom = cameraRef.current.zoom;
    const newZoom = Math.max(0.9, Math.min(18.0, oldZoom * zoomFactor));

    const width = rect.width;
    const height = rect.height;
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;

    // Zoom centered on cursor
    const oldScale = baseScale * oldZoom;
    const newScale = baseScale * newZoom;

    const focalMapX = cameraRef.current.x + (cursorX - width / 2) / oldScale;
    const focalMapY = cameraRef.current.y + (cursorY - height / 2) / oldScale;

    cameraRef.current.x = Math.max(0, Math.min(MAP_WIDTH, focalMapX - (cursorX - width / 2) / newScale));
    cameraRef.current.y = Math.max(0, Math.min(MAP_HEIGHT, focalMapY - (cursorY - height / 2) / newScale));
    cameraRef.current.zoom = newZoom;

    if (onZoomChange) onZoomChange(newZoom);
    render();
  };

  const handleClick = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;

    const width = rect.width;
    const height = rect.height;
    const baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.15;
    const scale = baseScale * cameraRef.current.zoom;

    const mapX = cameraRef.current.x + (clickX - width / 2) / scale;
    const mapY = cameraRef.current.y + (clickY - height / 2) / scale;

    // Check hit province first (if provinces enabled or zoomed in)
    let foundProv: ProcessedEntity | null = null;
    if (showProvinces || cameraRef.current.zoom >= 1.5) {
      foundProv = findEntityAt(mapX, mapY, provincesRef.current);
    }

    // Check hit country
    const foundCountry = findEntityAt(mapX, mapY, countriesRef.current);

    onSelectProvince(foundProv, foundCountry);
    render();
  };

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

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        clickStartPos = { x: t.clientX, y: t.clientY };
        clickStartTime = Date.now();
        handlePointerDown(t.clientX, t.clientY);
      } else if (e.touches.length === 2) {
        isDraggingRef.current = false;
        touchDistanceRef.current = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      } else if (e.touches.length === 2 && touchDistanceRef.current !== null) {
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const factor = currentDist / touchDistanceRef.current;
        touchDistanceRef.current = currentDist;
        const newZoom = Math.max(0.9, Math.min(18.0, cameraRef.current.zoom * factor));
        cameraRef.current.zoom = newZoom;
        if (onZoomChange) onZoomChange(newZoom);
        render();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      handlePointerUp();
      if (e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        const dist = Math.hypot(t.clientX - clickStartPos.x, t.clientY - clickStartPos.y);
        if (dist < 8 && Date.now() - clickStartTime < 350) {
          handleClick(t.clientX, t.clientY);
        }
      }
    };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });

    render();

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }, [render]);

  return (
    <View ref={containerRef} style={styles.container}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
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
    backgroundColor: '#071422',
    overflow: 'hidden',
  },
});
