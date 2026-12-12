import { Pressable, StyleSheet, View } from 'react-native';
import { Group, Page, Row, Toggle } from '@/components/SettingsRows';
import { T } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import type { ThemePreference } from '@/state/settings';

export default function DisplaySettings() {
  const { settings, updateSettings, colors } = useApp();
  return (
    <Page>
      <Group>
        <Row label="Theme">
          <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="radiogroup">
            {(['system', 'light', 'dark'] as ThemePreference[]).map((t) => {
              const active = settings.theme === t;
              const name = t === 'system' ? 'Auto' : t === 'light' ? 'Light' : 'Dark';
              return (
                <Pressable
                  key={t}
                  onPress={() => updateSettings({ theme: t })}
                  accessibilityRole="radio"
                  accessibilityLabel={name}
                  accessibilityState={{ selected: active, checked: active }}
                  style={[styles.segment, active && [styles.segmentOn, { backgroundColor: colors.surface }]]}
                >
                  <T variant="small" color={active ? colors.accentInk : colors.textMuted} style={{ fontSize: 14, lineHeight: 20, fontWeight: active ? '800' : '700' }}>
                    {name}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </Row>
        <Row label="Furigana">
          <Toggle value={settings.furigana} onValueChange={(v) => updateSettings({ furigana: v })} label="Furigana" />
        </Row>
        <Row label="Sound effects">
          <Toggle value={settings.soundEffects} onValueChange={(v) => updateSettings({ soundEffects: v })} label="Sound effects" />
        </Row>
        <Row label="Type romaji as kana">
          <Toggle value={settings.romajiInput} onValueChange={(v) => updateSettings({ romajiInput: v })} label="Type romaji as kana" />
        </Row>
      </Group>
    </Page>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segment: { minHeight: 44, paddingHorizontal: 14, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { shadowColor: '#1B1F33', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});
