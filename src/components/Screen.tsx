import React from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Wall } from './Mihrab';

/** Every screen stands against the same patterned wall. The bottom inset belongs to the Sill. */
export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const C = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: C.wall }]}>
      <Wall width={width} height={height} />
      <View style={[styles.body, { paddingTop: insets.top }, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
