import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGameStore } from '../../store/useGameStore';

/**
 * Modal de Eventos Económicos y Alertas de Elecciones/Crisis (Fases 6 y 7).
 */
export const EventModal: React.FC = () => {
  const activeEvent = useGameStore((s) => s.activeEvent);
  const activeAlert = useGameStore((s) => s.activeAlert);
  const resolveEventOption = useGameStore((s) => s.resolveEventOption);
  const dismissAlert = useGameStore((s) => s.dismissAlert);

  if (!activeEvent && !activeAlert) return null;

  return (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.card}>
        {activeEvent ? (
          <>
            <Text style={styles.badge}>EVENTO ECONÓMICO</Text>
            <Text style={styles.title}>{activeEvent.title}</Text>
            <Text style={styles.desc}>{activeEvent.description}</Text>
            <View style={styles.options}>
              {activeEvent.options.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => resolveEventOption(opt.id)}
                  style={styles.optBtn}
                >
                  <Text style={styles.optText}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : activeAlert ? (
          <>
            <Text style={styles.badge}>DESPACHO PRESIDENCIAL</Text>
            <Text style={styles.title}>{activeAlert.title}</Text>
            <Text style={styles.desc}>{activeAlert.body}</Text>
            <Pressable onPress={dismissAlert} style={styles.optBtn}>
              <Text style={styles.optText}>Entendido</Text>
            </Pressable>
          </>
        ) : null}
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
    backgroundColor: 'rgba(6, 12, 24, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '80%',
    maxWidth: 440,
    backgroundColor: '#131926',
    borderColor: 'rgba(217, 179, 98, 0.65)',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  badge: { color: '#fbbf24', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { color: '#ffffff', fontSize: 17, fontWeight: '800' },
  desc: { color: '#cbd5e1', fontSize: 13, lineHeight: 18 },
  options: { gap: 8, marginTop: 4 },
  optBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderColor: 'rgba(217, 179, 98, 0.4)',
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  optText: { color: '#fef3c7', fontSize: 13, fontWeight: '700' },
});
