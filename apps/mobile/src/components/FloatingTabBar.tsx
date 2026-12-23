import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Home, ReceiptText, ShieldCheck, User } from 'lucide-react-native';
import { BOTTOM_TAB_HEIGHT, Colors, Radii, Spacing, Typography } from '../theme/tokens';

const TABS = [
  { href: '/home', label: 'Home', Icon: Home },
  { href: '/activity', label: 'Activity', Icon: ReceiptText },
  { href: '/safety', label: 'Safety', Icon: ShieldCheck },
  { href: '/profile', label: 'Profile', Icon: User },
] as const;

/**
 * Floating 72dp Obsidian Glass bottom navigation shown ONLY on root screens (09, 40, 49, 60).
 * Hidden during onboarding, scanning, payment entry, review, and handoff.
 */
export function FloatingTabBar() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.bar}>
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Pressable
              key={href}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              onPress={() => {
                if (!active) router.replace(href);
              }}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Icon size={20} color={active ? Colors.primary : Colors.textMuted} />
              <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.md,
  },
  bar: {
    flexDirection: 'row',
    height: BOTTOM_TAB_HEIGHT,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    padding: Spacing.xxs,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tab: {
    flex: 1,
    height: '100%',
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabActive: {
    backgroundColor: Colors.lowSurface,
  },
  label: { ...Typography.caption, color: Colors.textMuted, fontSize: 11 },
  labelActive: { color: Colors.primary, fontWeight: '600' },
});
