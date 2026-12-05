import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space, fonts } from '@/theme';

export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.card}>
        <Text style={styles.note}>{note}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space(5) },
  title: { color: colors.text, fontSize: 34, fontFamily: fonts.extrabold, marginTop: space(4), marginBottom: space(4) },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: space(5) },
  note: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
});
