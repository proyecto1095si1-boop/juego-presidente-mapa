import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { ProcessedEntity } from '../geo/projection';

interface GameHudProps {
  selectedProvince: ProcessedEntity | null;
  selectedCountry: ProcessedEntity | null;
  onCloseInspector: () => void;
  showProvinces: boolean;
  onToggleProvinces: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  onResetCamera: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoomLevel: number;
  activeFaction: 'player' | 'enemy' | 'ally' | 'neutral';
  onSelectFaction: (f: 'player' | 'enemy' | 'ally' | 'neutral') => void;
  onConquer: (provId: string, faction: 'player' | 'enemy' | 'ally' | 'neutral') => void;
  stats: {
    playerProvinces: number;
    playerCountries: number;
    totalProvinces: number;
  };
}

export const GameHud: React.FC<GameHudProps> = ({
  selectedProvince,
  selectedCountry,
  onCloseInspector,
  showProvinces,
  onToggleProvinces,
  showLabels,
  onToggleLabels,
  onResetCamera,
  onZoomIn,
  onZoomOut,
  zoomLevel,
  activeFaction,
  onSelectFaction,
  onConquer,
  stats,
}) => {
  return (
    <View style={styles.hudOverlay} pointerEvents="box-none">
      {/* 1. TOP BAR HUD (LANDSCAPE HEADER) */}
      <View style={styles.topBar} pointerEvents="box-none">
        {/* Left: Player / Campaign Status */}
        <View style={styles.glassPanel}>
          <View style={styles.statRow}>
            <View style={styles.avatarBadge}>
              <Text style={{ fontSize: 13 }}>🎖️</Text>
            </View>
            <View>
              <Text style={styles.statTitle}>REPÚBLICA SOBERANA</Text>
              <View style={styles.statsCounters}>
                <Text style={styles.statText}>
                  Provincias:{' '}
                  <Text style={styles.statHighlight}>{stats.playerProvinces}</Text>
                </Text>
                <Text style={styles.statDivider}>•</Text>
                <Text style={styles.statText}>
                  Países 100%:{' '}
                  <Text style={styles.statHighlight}>{stats.playerCountries}</Text>
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Right: Map View Toggles & Camera */}
        <View style={styles.glassPanel}>
          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={[styles.btnToggle, showLabels && styles.btnToggleActive]}
              onPress={onToggleLabels}
            >
              <Text style={[styles.btnToggleText, showLabels && styles.btnToggleTextActive]}>
                🏷️ Nombres {showLabels ? 'ON' : 'OFF'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnToggle, showProvinces && styles.btnToggleActive]}
              onPress={onToggleProvinces}
            >
              <Text style={[styles.btnToggleText, showProvinces && styles.btnToggleTextActive]}>
                🗺️ Provincias {showProvinces ? 'ON' : 'OFF'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnAction} onPress={onResetCamera}>
              <Text style={styles.btnActionText}>🌍 Centrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. FLOATING RIGHT ZOOM CONTROLS */}
      <View style={styles.floatingControls} pointerEvents="box-none">
        <TouchableOpacity style={styles.zoomBtn} onPress={onZoomIn}>
          <Text style={styles.zoomBtnText}>+</Text>
        </TouchableOpacity>
        <View style={styles.zoomBadge}>
          <Text style={styles.zoomBadgeText}>{zoomLevel.toFixed(1)}x</Text>
        </View>
        <TouchableOpacity style={styles.zoomBtn} onPress={onZoomOut}>
          <Text style={styles.zoomBtnText}>−</Text>
        </TouchableOpacity>
      </View>

      {/* 3. BOTTOM ROW: INSPECTOR (LEFT) & FACTION SELECTOR (RIGHT) */}
      <View style={styles.bottomRow} pointerEvents="box-none">
        {/* Left: Territory Tactical Inspector */}
        {(selectedProvince || selectedCountry) && (
          <View style={[styles.glassPanel, styles.inspectorPanel]} pointerEvents="auto">
            <View style={styles.inspectorHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inspectorTitle} numberOfLines={1}>
                  {selectedProvince ? selectedProvince.name : selectedCountry?.name}
                </Text>
                <Text style={styles.inspectorSubtitle}>
                  {selectedProvince
                    ? `${selectedProvince.countryName || selectedProvince.code} • ${
                        selectedProvince.type || 'Provincia'
                      }`
                    : `País Soberano • Código ${selectedCountry?.code}`}
                </Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onCloseInspector}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inspectorDetails}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>COORDENADAS</Text>
                <Text style={styles.detailValue}>
                  {selectedProvince
                    ? `${selectedProvince.centroidLat.toFixed(2)}°, ${selectedProvince.centroidLng.toFixed(2)}°`
                    : `${selectedCountry?.centroidLat.toFixed(2)}°, ${selectedCountry?.centroidLng.toFixed(2)}°`}
                </Text>
              </View>

              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>TIPO</Text>
                <Text style={styles.detailValue}>
                  {selectedProvince?.type || 'Estado / Región'}
                </Text>
              </View>
            </View>

            {selectedProvince && (
              <TouchableOpacity
                style={styles.conquerButton}
                onPress={() => onConquer(selectedProvince.id, activeFaction)}
              >
                <Text style={styles.conquerButtonText}>
                  ⚔️ Reclamar para{' '}
                  {activeFaction === 'player'
                    ? 'tu Nación (Azul)'
                    : activeFaction === 'enemy'
                    ? 'el Rival (Rojo)'
                    : activeFaction === 'ally'
                    ? 'el Aliado (Verde)'
                    : 'Zona Neutral'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Right: Faction Color Selector */}
        <View style={[styles.glassPanel, styles.factionSelectorPanel]} pointerEvents="auto">
          <Text style={styles.factionPanelTitle}>ASIGNAR CONTROL:</Text>
          <View style={styles.factionButtons}>
            <TouchableOpacity
              style={[
                styles.factionBtn,
                activeFaction === 'player' && styles.factionBtnActivePlayer,
              ]}
              onPress={() => onSelectFaction('player')}
            >
              <View style={[styles.colorDot, { backgroundColor: '#2563eb' }]} />
              <Text style={styles.factionBtnText}>Tú</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.factionBtn,
                activeFaction === 'enemy' && styles.factionBtnActiveEnemy,
              ]}
              onPress={() => onSelectFaction('enemy')}
            >
              <View style={[styles.colorDot, { backgroundColor: '#dc2626' }]} />
              <Text style={styles.factionBtnText}>Rojo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.factionBtn,
                activeFaction === 'ally' && styles.factionBtnActiveAlly,
              ]}
              onPress={() => onSelectFaction('ally')}
            >
              <View style={[styles.colorDot, { backgroundColor: '#16a34a' }]} />
              <Text style={styles.factionBtnText}>Verde</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.factionBtn,
                activeFaction === 'neutral' && styles.factionBtnActiveNeutral,
              ]}
              onPress={() => onSelectFaction('neutral')}
            >
              <View style={[styles.colorDot, { backgroundColor: '#64748b' }]} />
              <Text style={styles.factionBtnText}>Gris</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  hudOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    padding: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  glassPanel: {
    backgroundColor: 'rgba(10, 22, 38, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#94a3b8',
  },
  statsCounters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  statText: {
    fontSize: 12,
    color: '#cbd5e1',
  },
  statHighlight: {
    color: '#38bdf8',
    fontWeight: 'bold',
  },
  statDivider: {
    color: '#64748b',
    fontSize: 10,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  btnToggleActive: {
    backgroundColor: 'rgba(2, 132, 199, 0.75)',
    borderColor: '#38bdf8',
  },
  btnToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  btnToggleTextActive: {
    color: '#ffffff',
  },
  btnAction: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  btnActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e2e8f0',
  },
  floatingControls: {
    position: 'absolute',
    right: 14,
    top: '38%',
    alignItems: 'center',
    gap: 4,
  },
  zoomBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#e2e8f0',
  },
  zoomBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
  },
  zoomBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  inspectorPanel: {
    width: 320,
    maxWidth: '45%',
  },
  inspectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  inspectorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  inspectorSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  closeBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
  },
  closeBtnText: {
    fontSize: 12,
    color: '#cbd5e1',
  },
  inspectorDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 6,
    padding: 6,
    marginBottom: 8,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 11,
    color: '#e2e8f0',
    fontWeight: '600',
    marginTop: 1,
  },
  conquerButton: {
    backgroundColor: '#2563eb',
    borderWidth: 1,
    borderColor: '#60a5fa',
    borderRadius: 6,
    paddingVertical: 7,
    alignItems: 'center',
  },
  conquerButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  factionSelectorPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  factionPanelTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
  },
  factionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  factionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  factionBtnActivePlayer: {
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(37, 99, 235, 0.4)',
  },
  factionBtnActiveEnemy: {
    borderColor: '#ef4444',
    backgroundColor: 'rgba(220, 38, 38, 0.4)',
  },
  factionBtnActiveAlly: {
    borderColor: '#22c55e',
    backgroundColor: 'rgba(22, 163, 74, 0.4)',
  },
  factionBtnActiveNeutral: {
    borderColor: '#94a3b8',
    backgroundColor: 'rgba(100, 116, 139, 0.4)',
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  factionBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e2e8f0',
  },
});
