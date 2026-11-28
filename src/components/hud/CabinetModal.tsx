import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGameStore } from '../../store/useGameStore';
import { TECH_CATALOG } from '../../engine/research';
import {
  computeMilitaryPower,
  computeMilitaryUpkeep,
  MILITARY_CATALOG,
} from '../../engine/military';
import { getRelationLabel } from '../../engine/diplomacy';
import { UN_RESOLUTIONS } from '../../engine/un';
import { SPACE_MISSIONS } from '../../engine/space';
import { NATIONAL_LAWS } from '../../engine/laws';
import { SPY_OPERATIONS } from '../../engine/intelligence';
import { MISSIONS_CATALOG } from '../../engine/missions';
import type { CabinetTab } from '../../types/game';

const TABS: { id: CabinetTab; label: string }[] = [
  { id: 'research', label: '🔬 Ciencia' },
  { id: 'military', label: '🪖 Ejército' },
  { id: 'diplomacy', label: '🤝 Diplomacia/ONU' },
  { id: 'laws', label: '⚖️ Leyes' },
  { id: 'space', label: '🚀 Espacio' },
  { id: 'missions', label: '🏆 Misiones' },
];

/**
 * Panel unificado de Gabinete Presidencial (Fases 9–17) estilo Modern Age 2.
 */
export const CabinetModal: React.FC = () => {
  const fullState = useGameStore((s) => s);
  const tab = fullState.cabinetTab;
  const setTab = fullState.setCabinetTab;
  const research = fullState.research;
  const military = fullState.military;
  const diplomacy = fullState.diplomacy;
  const un = fullState.un;
  const space = fullState.space;
  const laws = fullState.laws;
  const intelligence = fullState.intelligence;
  const missions = fullState.missions;
  const countries = fullState.countries;
  const startResearch = fullState.startResearch;
  const instantFinishResearch = fullState.instantFinishResearch;
  const trainMilitaryUnit = fullState.trainMilitaryUnit;
  const improveRelations = fullState.improveRelations;
  const signTradePact = fullState.signTradePact;
  const signAlliance = fullState.signAlliance;
  const passUnResolution = fullState.passUnResolution;
  const enactLaw = fullState.enactLaw;
  const runSpyOperation = fullState.runSpyOperation;
  const claimMission = fullState.claimMission;
  const launchSpaceMission = fullState.launchSpaceMission;

  if (!tab) return null;

  const totalPower = computeMilitaryPower(military, research.completedIds);
  const totalUpkeep = computeMilitaryUpkeep(military);

  return (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => setTab(null)} style={styles.closeBtn}>
            <Ionicons name="close" size={18} color="#fef3c7" />
          </Pressable>
        </View>

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          {tab === 'research' && (
            <View style={styles.list}>
              {TECH_CATALOG.map((tech) => {
                const done = research.completedIds.includes(tech.id);
                const active = research.activeTechId === tech.id;
                return (
                  <View key={tech.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{tech.name}</Text>
                      <Text style={styles.itemSub}>
                        {tech.bonusLabel} · {tech.daysRequired} días · ${tech.cost}
                      </Text>
                    </View>
                    {active ? (
                      <Pressable onPress={instantFinishResearch} style={styles.diamondBtn}>
                        <Text style={styles.actionText}>
                          ⚡ {research.progressDays}/{tech.daysRequired}d (15 💎)
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        disabled={done || Boolean(research.activeTechId)}
                        onPress={() => startResearch(tech.id)}
                        style={[styles.actionBtn, done && styles.doneBtn]}
                      >
                        <Text style={styles.actionText}>
                          {done ? 'Completada' : 'Investigar'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'military' && (
            <View style={styles.list}>
              <Text style={styles.summary}>
                Poder Militar Total: {totalPower} ⚔️ · Mantenimiento diario: ${totalUpkeep}
              </Text>
              {MILITARY_CATALOG.map((unit) => (
                <View key={unit.id} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemTitle}>
                      {unit.name} (x{military.units[unit.id] ?? 0})
                    </Text>
                    <Text style={styles.itemSub}>
                      Poder: {unit.power} · Costo: ${unit.cost} · Mant.: ${unit.dailyUpkeep}/día
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => trainMilitaryUnit(unit.id)}
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionText}>Reclutar</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {tab === 'diplomacy' && (
            <View style={styles.list}>
              <Text style={styles.summary}>
                🕊️ Reputación ONU: {un.reputation}/100
              </Text>
              {UN_RESOLUTIONS.map((res) => {
                const passed = un.passedResolutions.includes(res.id);
                return (
                  <View key={res.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{res.title}</Text>
                      <Text style={styles.itemSub}>
                        {res.description} · {res.costPP} PP
                      </Text>
                    </View>
                    <Pressable
                      disabled={passed}
                      onPress={() => passUnResolution(res.id)}
                      style={[styles.actionBtn, passed && styles.doneBtn]}
                    >
                      <Text style={styles.actionText}>
                        {passed ? 'Aprobada' : 'Impulsar'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}

              {Object.values(diplomacy.relations).map((rel) => {
                const target = countries[rel.countryId];
                if (!target) return null;
                return (
                  <View key={rel.countryId} style={styles.dipCard}>
                    <Text style={styles.itemTitle}>
                      {target.name} — {getRelationLabel(rel.score)} ({rel.score > 0 ? `+${rel.score}` : rel.score})
                    </Text>
                    <Text style={styles.itemSub}>
                      Comercio: {rel.tradePact ? 'Activo ✅' : 'No'} · Alianza: {rel.alliance ? 'Activa ✅' : 'No'}
                    </Text>
                    <View style={styles.dipBtns}>
                      <Pressable
                        onPress={() => improveRelations(rel.countryId)}
                        style={styles.actionBtn}
                      >
                        <Text style={styles.actionText}>Mejorar (+15, 10 PP)</Text>
                      </Pressable>
                      <Pressable
                        disabled={rel.tradePact}
                        onPress={() => signTradePact(rel.countryId)}
                        style={[styles.actionBtn, rel.tradePact && styles.doneBtn]}
                      >
                        <Text style={styles.actionText}>
                          {rel.tradePact ? 'Comercio OK' : 'Pacto Comercial'}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={rel.alliance}
                        onPress={() => signAlliance(rel.countryId)}
                        style={[styles.actionBtn, rel.alliance && styles.doneBtn]}
                      >
                        <Text style={styles.actionText}>
                          {rel.alliance ? 'Aliado' : 'Alianza Militar'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'laws' && (
            <View style={styles.list}>
              <Text style={styles.summary}>
                ⚖️ Parlamento: {laws.enactedIds.length}/{NATIONAL_LAWS.length} leyes promulgadas
              </Text>
              {NATIONAL_LAWS.map((law) => {
                const enacted = laws.enactedIds.includes(law.id);
                return (
                  <View key={law.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{law.title}</Text>
                      <Text style={styles.itemSub}>
                        {law.description} · {law.costPP} PP
                      </Text>
                    </View>
                    <Pressable
                      disabled={enacted}
                      onPress={() => enactLaw(law.id)}
                      style={[styles.actionBtn, enacted && styles.doneBtn]}
                    >
                      <Text style={styles.actionText}>
                        {enacted ? 'Vigente' : 'Promulgar'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'space' && (
            <View style={styles.list}>
              <Text style={styles.summary}>
                🚀 Carrera Espacial: {space.completedMissionIds.length}/{SPACE_MISSIONS.length} misiones
                {space.victoryAchieved ? ' · 🏆 ¡VICTORIA ESPACIAL!' : ''}
              </Text>
              {SPACE_MISSIONS.map((m) => {
                const done = space.completedMissionIds.includes(m.id);
                return (
                  <View key={m.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{m.title}</Text>
                      <Text style={styles.itemSub}>
                        {m.description} (+{m.diamondReward} 💎)
                      </Text>
                    </View>
                    {done ? (
                      <View style={[styles.actionBtn, styles.doneBtn]}>
                        <Text style={styles.actionText}>Completada</Text>
                      </View>
                    ) : (
                      <View style={styles.dipBtns}>
                        <Pressable
                          onPress={() => launchSpaceMission(m.id, false)}
                          style={styles.actionBtn}
                        >
                          <Text style={styles.actionText}>${m.costDollars}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => launchSpaceMission(m.id, true)}
                          style={styles.diamondBtn}
                        >
                          <Text style={styles.actionText}>⚡ {m.instantDiamonds} 💎</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'missions' && (
            <View style={styles.list}>
              <Text style={styles.summary}>
                🏆 Misiones Nacionales ({missions.claimedIds.length}/{MISSIONS_CATALOG.length} reclamadas)
              </Text>
              {MISSIONS_CATALOG.map((m) => {
                const claimed = missions.claimedIds.includes(m.id);
                const ready = !claimed && m.isCompleted(fullState);
                return (
                  <View key={m.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{m.title}</Text>
                      <Text style={styles.itemSub}>
                        {m.description} · +${m.rewardDollars} y +{m.rewardDiamonds} 💎
                      </Text>
                    </View>
                    <Pressable
                      disabled={!ready}
                      onPress={() => claimMission(m.id)}
                      style={[
                        styles.actionBtn,
                        claimed && styles.doneBtn,
                        ready && styles.diamondBtn,
                      ]}
                    >
                      <Text style={styles.actionText}>
                        {claimed ? 'Reclamada' : ready ? 'Reclamar' : 'En curso'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}

              <Text style={styles.summary}>
                🕵️ Agencia de Inteligencia ({intelligence.operationsCount} ops)
              </Text>
              {SPY_OPERATIONS.map((op) => (
                <View key={op.id} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemTitle}>{op.title}</Text>
                    <Text style={styles.itemSub}>
                      {op.description} · ${op.costDollars} y {op.costPP} PP
                    </Text>
                  </View>
                  <Pressable onPress={() => runSpyOperation(op.id)} style={styles.actionBtn}>
                    <Text style={styles.actionText}>Ejecutar</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '88%',
    maxWidth: 680,
    maxHeight: '86%',
    backgroundColor: '#131926',
    borderColor: 'rgba(217, 179, 98, 0.6)',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  tabs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tabBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: '#b45309' },
  tabText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#fef3c7' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: { flexGrow: 0 },
  list: { gap: 8 },
  summary: { color: '#fbbf24', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  itemInfo: { flex: 1 },
  itemTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '800' },
  itemSub: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  actionBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneBtn: { backgroundColor: '#15803d', opacity: 0.75 },
  activeBtn: { backgroundColor: '#d97706' },
  diamondBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#0284c7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  dipCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  dipBtns: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
