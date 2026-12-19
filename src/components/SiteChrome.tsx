import { Link, router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { Mascot } from './Mascot';
import { fontStyle, T } from './ui';

/**
 * The website's own header and footer, shared by the browser's landing page and its public pages
 * (privacy, terms, support). The app's screens use the menu bar in WebTopNav instead.
 */

/** Widest the website's content grows. */
export const PAGE_MAX = 1120;

/** Back to the start: the app for someone who has set it up, the landing page for anyone else. */
export function useGoHome() {
  const { onboarded } = useAuth();
  return () => router.replace(onboarded ? '/' : '/welcome');
}

/** A text link in the header, underlined on hover like a website's. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useApp();
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} accessibilityRole="link" hitSlop={6}>
      <T variant="body" color={colors.text} jp={false} style={{ fontWeight: '700', fontSize: 15, textDecorationLine: hovered ? 'underline' : 'none' }}>
        {label}
      </T>
    </Pressable>
  );
}

/** The white bar across the top: Kaeru on the left (back to the start), `children` on the right. */
export function SiteHeader({ children, homeLink = true }: { children?: ReactNode; homeLink?: boolean }) {
  const { colors } = useApp();
  const goHome = useGoHome();
  const brand = (
    <View style={styles.brand}>
      <Mascot size={36} />
      <T variant="title" jp={false} style={{ fontSize: 21, lineHeight: 26 }}>
        Kaeru
      </T>
    </View>
  );
  return (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.headerInner}>
        {homeLink ? (
          <Pressable onPress={goHome} accessibilityRole="link" accessibilityLabel="Kaeru home">
            {brand}
          </Pressable>
        ) : (
          brand
        )}
        <View style={{ flex: 1 }} />
        {children}
      </View>
    </View>
  );
}

const FOOTER_LINKS = [
  { href: '/legal/privacy', label: 'Privacy Policy' },
  { href: '/legal/terms', label: 'Terms of Use' },
  { href: '/support', label: 'Support' },
] as const;

/** The footer: what Kaeru is, and the links every page of the website carries. */
export function SiteFooter() {
  const { colors } = useApp();
  return (
    <View style={[styles.footer, { borderTopColor: colors.border }]}>
      <View style={styles.footerInner}>
        <View style={styles.brand}>
          <Mascot size={24} />
          <T variant="small" color={colors.textMuted} jp={false} style={{ fontWeight: '700' }}>
            Kaeru, Japanese grammar for the JLPT
          </T>
        </View>
        <View style={{ flex: 1 }} />
        {FOOTER_LINKS.map((l) => (
          <Link key={l.href} href={l.href} style={[{ color: colors.textMuted, fontSize: 14 }, fontStyle({ fontWeight: '700' }, false)]}>
            {l.label}
          </Link>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 64, borderBottomWidth: 1, alignItems: 'center', paddingHorizontal: spacing.xl },
  headerInner: { flex: 1, width: '100%', maxWidth: PAGE_MAX, flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footer: { borderTopWidth: 1, paddingVertical: spacing.xl, paddingHorizontal: spacing.xl, alignItems: 'center' },
  footerInner: { width: '100%', maxWidth: PAGE_MAX, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.lg },
});
