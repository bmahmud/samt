import { Amiri_400Regular, Amiri_700Bold } from '@expo-google-fonts/amiri';
import { DMMono_400Regular, DMMono_500Medium } from '@expo-google-fonts/dm-mono';
import { Marcellus_400Regular } from '@expo-google-fonts/marcellus';
import { useFonts } from 'expo-font';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SillBar, SillButton } from '../components/Sill';
import { useAlertScheduler } from '../lib/alerts';
import { LocationProvider } from '../state/location';
import { SettingsProvider } from '../state/settings';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { NIGHT } from '../theme/tokens';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Marcellus_400Regular,
    Amiri_400Regular,
    Amiri_700Bold,
    DMMono_400Regular,
    DMMono_500Medium,
  });

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: NIGHT.wall }} />;

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <LocationProvider>
          <ThemeProvider>
            <Shell />
          </ThemeProvider>
        </LocationProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const C = useTheme();
  useAlertScheduler();
  return (
    <View style={[styles.root, { backgroundColor: C.wall }]}>
      <StatusBar style={C.statusBar} />
      <Tabs style={styles.root}>
        <TabSlot />
        <TabList asChild>
          <SillBar>
            <TabTrigger name="times" href="/" asChild>
              <SillButton ar="مواقيت" label="TIMES" />
            </TabTrigger>
            <TabTrigger name="almanac" href="/almanac" asChild>
              <SillButton ar="التقويم" label="ALMANAC" />
            </TabTrigger>
            <TabTrigger name="qibla" href="/qibla" asChild>
              <SillButton ar="القبلة" label="QIBLA" />
            </TabTrigger>
            <TabTrigger name="settings" href="/settings" asChild>
              <SillButton ar="الضبط" label="SETTINGS" />
            </TabTrigger>
          </SillBar>
        </TabList>
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
