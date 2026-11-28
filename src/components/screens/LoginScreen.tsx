import React from 'react';
import { Image, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AuthMethod } from '../../utils/saveSystem';

const SPLASH_BG = require('../../../assets/splash.jpg');
const APP_LOGO = require('../../../assets/app_icon.jpg');

interface LoginScreenProps {
  onSelectAuth: (method: AuthMethod) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSelectAuth }) => {
  return (
    <ImageBackground source={SPLASH_BG} style={styles.bg} resizeMode="cover">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.brandCol}>
            <Image source={APP_LOGO} style={styles.logo} />
            <Text style={styles.title}>ATLAS IMPERIO</Text>
            <Text style={styles.tagline}>
              Dirige la economía, diplomacia, ciencia y defensa de cualquier nación del mundo.
            </Text>
          </View>

          <View style={styles.actionsCol}>
            <Pressable
              onPress={() => onSelectAuth('google')}
              style={styles.googleBtn}
            >
              <Ionicons name="game-controller-outline" size={20} color="#ffffff" />
              <Text style={styles.googleText}>Iniciar sesión con Google Play Games</Text>
            </Pressable>

            <Pressable
              onPress={() => onSelectAuth('guest')}
              style={styles.guestBtn}
            >
              <Ionicons name="person-outline" size={20} color="#fef3c7" />
              <Text style={styles.guestText}>Jugar como invitado</Text>
            </Pressable>

            <Text style={styles.note}>
              El modo invitado guarda tu progreso localmente en el dispositivo y podrás vincularlo luego a Google Play Games.
            </Text>
          </View>
        </View>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 17, 32, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '90%',
    maxWidth: 680,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderColor: 'rgba(217, 179, 98, 0.65)',
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 20,
    gap: 20,
  },
  brandCol: {
    flex: 1,
    alignItems: 'center',
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#fbbf24',
    marginBottom: 10,
  },
  title: {
    color: '#fef3c7',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  tagline: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 17,
  },
  actionsCol: {
    flex: 1.15,
    gap: 10,
  },
  googleBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#16a34a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  googleText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  guestBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(180, 83, 9, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.65)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  guestText: {
    color: '#fef3c7',
    fontSize: 13,
    fontWeight: '800',
  },
  note: {
    color: '#94a3b8',
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 14,
  },
});
