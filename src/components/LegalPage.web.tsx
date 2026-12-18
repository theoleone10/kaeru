import { Stack } from 'expo-router';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import type { LegalDoc } from '../legal/text';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { SiteFooter, SiteHeader, useGoHome } from './SiteChrome';
import { Button, T } from './ui';

/** Widest the text column grows, so lines stay easy to read. */
const ARTICLE_MAX = 720;

/**
 * The browser's privacy, terms and support pages: a plain web page with the website's header
 * and footer, so the links in the App Store listing open a proper page rather than an app screen.
 * The apps show the same text in LegalPage.tsx.
 */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const roomy = width >= 600;
  const goHome = useGoHome();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ flexGrow: 1 }}>
      <Stack.Screen options={{ title: doc.title, headerShown: false }} />
      <SiteHeader>
        <Button label="Open Kaeru" onPress={goHome} small style={{ minWidth: 140 }} />
      </SiteHeader>
      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: roomy ? 64 : spacing.xxl, paddingBottom: 72 }}>
        <View style={{ width: '100%', maxWidth: ARTICLE_MAX, gap: spacing.xl }}>
          <View style={{ gap: spacing.sm }}>
            <View accessibilityRole="header">
              <T variant="title" jp={false} style={{ fontSize: roomy ? 44 : 34, lineHeight: roomy ? 52 : 42, letterSpacing: -0.4 }}>
                {doc.title}
              </T>
            </View>
            <T variant="small" color={colors.textMuted}>
              Last updated {doc.updated}
            </T>
          </View>
          {doc.intro ? (
            <T variant="body" color={colors.textMuted} style={{ fontSize: 18, lineHeight: 28 }}>
              {doc.intro}
            </T>
          ) : null}
          {doc.sections.map((s) => (
            <View key={s.heading} style={{ gap: spacing.sm }}>
              <View accessibilityRole="header">
                <T variant="body" style={{ fontSize: 21, lineHeight: 28, fontWeight: '800' }}>
                  {s.heading}
                </T>
              </View>
              <T variant="body" color={colors.textMuted} style={{ fontSize: 17, lineHeight: 27 }}>
                {s.body}
              </T>
            </View>
          ))}
        </View>
      </View>
      <SiteFooter />
    </ScrollView>
  );
}
