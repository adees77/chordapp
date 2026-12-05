import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Instrument } from '@/music';
import { colors, fonts, space } from '@/theme';

/** Guitar / Ukulele: an app-wide choice, the song screen follows it too. */
export function InstrumentSwitch({ value, onChange }: { value: Instrument; onChange: (v: Instrument) => void }) {
  return (
    <View style={styles.instrument} accessibilityRole="tablist">
      {(['guitar', 'ukulele'] as const).map((it) => (
        <Pressable
          key={it}
          onPress={() => onChange(it)}
          style={[styles.instrumentBtn, value === it && styles.instrumentOn]}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === it }}
        >
          <Text style={[styles.instrumentText, value === it && styles.instrumentTextOn]}>{it === 'guitar' ? 'Guitar' : 'Ukulele'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  instrument: { flexDirection: 'row', padding: 3, borderRadius: 18, backgroundColor: colors.surface },
  instrumentBtn: { height: 30, paddingHorizontal: space(3), borderRadius: 15, justifyContent: 'center' },
  instrumentOn: { backgroundColor: colors.surfaceRaised },
  instrumentText: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  instrumentTextOn: { color: colors.text, fontFamily: fonts.bold },
});
