import type { TabTriggerSlotProps } from 'expo-router/ui';
import React, { type Ref, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { F } from '../theme/tokens';

/**
 * Navigation as the sill of the niche: a single engraved line along the
 * bottom of the screen. The active section is marked by a finial diamond
 * sitting on the line, like the one crowning the mihrab.
 */
export function SillBar({ children, style, ...rest }: ViewProps) {
  const C = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      {...rest}
      style={[
        styles.bar,
        { backgroundColor: C.wall, borderTopColor: C.gold, paddingBottom: Math.max(insets.bottom, 10) },
        style,
      ]}
    >
      <View style={[styles.innerRule, { backgroundColor: C.gold }]} />
      {children}
    </View>
  );
}

type ButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { ar: string; label: string; ref?: Ref<React.ComponentRef<typeof Pressable>> };

export function SillButton({ ar, label, isFocused, ...props }: ButtonProps) {
  const C = useTheme();
  const focus = useState(() => new Animated.Value(isFocused ? 1 : 0))[0];

  useEffect(() => {
    Animated.spring(focus, { toValue: isFocused ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 8 }).start();
  }, [isFocused, focus]);

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={label}
      style={styles.button}
    >
      <Animated.View
        style={[
          styles.finial,
          {
            backgroundColor: C.goldBright,
            opacity: focus,
            transform: [{ rotate: '45deg' }, { scale: focus.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }],
          },
        ]}
      />
      <Text style={[styles.ar, { color: isFocused ? C.gold : C.ash }]} allowFontScaling={false}>
        {ar}
      </Text>
      <Text style={[styles.label, { color: isFocused ? C.bone : C.ash }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    paddingTop: 6,
  },
  innerRule: { position: 'absolute', top: 3, left: 0, right: 0, height: StyleSheet.hairlineWidth, opacity: 0.35 },
  button: { flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 2, minHeight: 52 },
  finial: { position: 'absolute', top: -11, width: 9, height: 9 },
  ar: { fontFamily: F.arabic, fontSize: 14, lineHeight: 22 },
  label: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 2.4 },
});
