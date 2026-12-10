import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PLIES, PROBLEMS } from '@/lib/problems';
import { useTheme } from '@/lib/theme';

export default function Home() {
  const t = useTheme();
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.lead, { color: t.sub }]}>手数を選んでください</Text>
      {PLIES.map((ply) => (
        <Link key={ply} href={{ pathname: '/solve/[ply]', params: { ply: String(ply) } }} asChild>
          <Pressable
            testID={`ply-${ply}`}
            style={({ pressed }) => [styles.card, { backgroundColor: t.card, borderColor: t.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.title, { color: t.text }]}>{ply}手詰め</Text>
            <View style={styles.right}>
              <Text style={{ color: t.sub }}>{PROBLEMS[ply].length}問</Text>
              <Text style={[styles.chevron, { color: t.sub }]}>›</Text>
            </View>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  lead: { fontSize: 14, marginBottom: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  title: { fontSize: 20, fontWeight: '600' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chevron: { fontSize: 24 },
});
