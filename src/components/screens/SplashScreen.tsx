import React from 'react';
import { ActivityIndicator, Image, ImageBackground, StyleSheet, Text, View } from 'react-native';

const SPLASH_BG = require('../../../assets/splash.jpg');
const APP_LOGO = require('../../../assets/app_icon.jpg');

export const SplashScreen: React.FC = () => {
  return (
    <ImageBackground source={SPLASH_BG} style={styles.bg} resizeMode="cover">
      <View style={styles.overlay}>
        <Image source={APP_LOGO} style={styles.logo} />
        <Text style={styles.title}>ATLAS IMPERIO</Text>
        <Text style={styles.subtitle}>SIMULADOR DE ESTRATEGIA GLOBAL</Text>
        <ActivityIndicator size="small" color="#fbbf24" style={styles.spinner} />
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
    backgroundColor: 'rgba(7, 17, 32, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#fbbf24',
    marginBottom: 12,
  },
  title: {
    color: '#fef3c7',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 3,
  },
  subtitle: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 4,
  },
  spinner: {
    marginTop: 18,
  },
});
