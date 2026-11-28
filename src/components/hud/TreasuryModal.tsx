import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGameStore } from '../../store/useGameStore';
import { formatDollars } from '../../utils/formatCurrency';

/**
 * Panel "Tesorería Nacional, Sociedad y Noticias" (Fases 7, 8 y 14) estilo Modern Age 2.
 */
export const TreasuryModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isTreasuryOpen);
  const setOpen = useGameStore((s) => s.setTreasuryOpen);
  const economy = useGameStore((s) => s.economy);
  const society = useGameStore((s) => s.society);
  const newsFeed = useGameStore((s) => s.newsFeed);
  const stateHash = useGameStore((s) => s.stateHash);
  const setTaxRate = useGameStore((s) => s.setTaxRate);
  const setInterestRate = useGameStore((s) => s.setInterestRate);
  const issueBonds = useGameStore((s) => s.issueBonds);
  const requestImfBailout = useGameStore((s) => s.requestImfBailout);
  const saveGame = useGameStore((s) => s.saveGame);
  const loadGame = useGameStore((s) => s.loadGame);

  if (!isOpen) return null;

  const netDaily = economy.lastDailyRevenue - economy.lastDailyExpenses;

  return (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.card}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>TESORERÍA NACIONAL Y SOCIEDAD</Text>
            <Text style={styles.sub}>
              Calificación: {economy.creditRating} · Inflación: {economy.inflation}% · Deuda: {formatDollars(economy.debt)} · Hash: {stateHash}
            </Text>
          </View>
          <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
            <Ionicons name="close" size={18} color="#fef3c7" />
          </Pressable>
        </View>

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.columns}>
            {/* Columna izquierda: Balance fiscal + controles */}
            <View style={styles.col}>
              <Text style={styles.sectionTitle}>
                Balance Diario ({netDaily >= 0 ? `+${formatDollars(netDaily)}` : formatDollars(netDaily)})
              </Text>
              <Text style={styles.line}>
                Ingresos: +{formatDollars(economy.lastDailyRevenue)} (Renta ${economy.revenueBreakdown.incomeTax}, IVA ${economy.revenueBreakdown.vat}, Emp. ${economy.revenueBreakdown.corporate})
              </Text>
              <Text style={styles.line}>
                Gastos: -{formatDollars(economy.lastDailyExpenses)} (Defensa ${economy.expenseBreakdown.defense}, Salud ${economy.expenseBreakdown.health}, Deuda ${economy.expenseBreakdown.debtService})
              </Text>

              <View style={styles.controlRow}>
                <Text style={styles.controlLabel}>Impuestos: {economy.taxRate}%</Text>
                <View style={styles.stepBtns}>
                  <Pressable onPress={() => setTaxRate(economy.taxRate - 2)} style={styles.stepBtn}>
                    <Text style={styles.stepText}>−2%</Text>
                  </Pressable>
                  <Pressable onPress={() => setTaxRate(economy.taxRate + 2)} style={styles.stepBtn}>
                    <Text style={styles.stepText}>+2%</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.controlRow}>
                <Text style={styles.controlLabel}>Tasa Banco Central: {economy.interestRate}%</Text>
                <View style={styles.stepBtns}>
                  <Pressable onPress={() => setInterestRate(economy.interestRate - 1)} style={styles.stepBtn}>
                    <Text style={styles.stepText}>−1%</Text>
                  </Pressable>
                  <Pressable onPress={() => setInterestRate(economy.interestRate + 1)} style={styles.stepBtn}>
                    <Text style={styles.stepText}>+1%</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.debtActions}>
                <Pressable onPress={issueBonds} style={styles.goldBtn}>
                  <Text style={styles.goldBtnText}>Emitir Bonos (+$500)</Text>
                </Pressable>
                <Pressable
                  onPress={requestImfBailout}
                  disabled={economy.imfProgramActive}
                  style={[styles.goldBtn, economy.imfProgramActive && styles.disabledBtn]}
                >
                  <Text style={styles.goldBtnText}>
                    {economy.imfProgramActive ? 'FMI Activo' : 'Rescate FMI (+$1k)'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.debtActions}>
                <Pressable onPress={saveGame} style={styles.stepBtn}>
                  <Text style={styles.stepText}>💾 Guardar Partida</Text>
                </Pressable>
                <Pressable onPress={loadGame} style={styles.stepBtn}>
                  <Text style={styles.stepText}>📂 Cargar Partida</Text>
                </Pressable>
              </View>
            </View>

            {/* Columna derecha: Sociedad (Fase 8) + Noticiero Mundial (Fase 14) */}
            <View style={styles.col}>
              <Text style={styles.sectionTitle}>Indicadores de Sociedad</Text>
              <View style={styles.socGrid}>
                <View style={styles.socBox}>
                  <Text style={styles.socLabel}>Bienestar</Text>
                  <Text style={styles.socVal}>{society.welfare}%</Text>
                </View>
                <View style={styles.socBox}>
                  <Text style={styles.socLabel}>Educación</Text>
                  <Text style={styles.socVal}>{society.education}%</Text>
                </View>
                <View style={styles.socBox}>
                  <Text style={styles.socLabel}>Salud</Text>
                  <Text style={styles.socVal}>{society.health}%</Text>
                </View>
                <View style={styles.socBox}>
                  <Text style={styles.socLabel}>Desempleo</Text>
                  <Text style={styles.socVal}>{society.unemployment}%</Text>
                </View>
              </View>
              <Text style={styles.line}>
                Corrupción: {economy.corruption}% · Urbanización: {society.urbanization}%
              </Text>

              <Text style={styles.sectionTitle}>📰 Noticiero Mundial</Text>
              {newsFeed.slice(0, 3).map((item) => (
                <Text key={item.id} style={styles.line}>
                  [{item.dateLabel}] {item.headline}
                </Text>
              ))}
            </View>
          </View>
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
    padding: 18,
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
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(217, 179, 98, 0.25)',
    paddingBottom: 8,
    marginBottom: 10,
  },
  title: { color: '#fef3c7', fontSize: 15, fontWeight: '800', letterSpacing: 0.6 },
  sub: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: { flexGrow: 0 },
  columns: { flexDirection: 'row', gap: 14 },
  col: { flex: 1, gap: 8 },
  sectionTitle: { color: '#fbbf24', fontSize: 12, fontWeight: '800' },
  line: { color: '#cbd5e1', fontSize: 11, lineHeight: 16 },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.75)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  controlLabel: { color: '#f8fafc', fontSize: 12, fontWeight: '700' },
  stepBtns: { flexDirection: 'row', gap: 6 },
  stepBtn: {
    minWidth: 42,
    minHeight: 32,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  stepText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  debtActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  goldBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: '#b45309',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  disabledBtn: { opacity: 0.45 },
  goldBtnText: { color: '#fef3c7', fontSize: 11, fontWeight: '800' },
  socGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  socBox: {
    width: '47%',
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderRadius: 8,
    padding: 8,
  },
  socLabel: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  socVal: { color: '#f8fafc', fontSize: 14, fontWeight: '800', marginTop: 2 },
});
