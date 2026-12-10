import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PLIES, PROBLEMS } from '@/lib/problems';
import { dueReviews, summary } from '@/lib/progress';
import { useProgress } from '@/lib/store';
import { Theme, useTheme } from '@/lib/theme';

export default function Home() {
  const t = useTheme();
  const { progress, loaded } = useProgress();
  const due = loaded ? dueReviews(progress, Date.now()).length : 0;
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.container}>
      {due > 0 && (
        <Link href="/review" asChild>
          <Pressable testID="review" style={({ pressed }) => [styles.card, { backgroundColor: t.accent, borderColor: t.accent, opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[styles.title, { color: t.onAccent }]}>今日の復習</Text>
            <Text style={[styles.meta, { color: t.onAccent }]}>{due}問 ›</Text>
          </Pressable>
        </Link>
      )}
      {PLIES.map((ply) => {
        const ids = PROBLEMS[ply].map((p) => p.id);
        const s = summary(ids, progress);
        return (
          <Link key={ply} href={{ pathname: '/solve/[ply]', params: { ply: String(ply) } }} asChild>
            <Pressable testID={`ply-${ply}`} style={({ pressed }) => [styles.card, cardColors(t), { opacity: pressed ? 0.7 : 1 }]}>
              <View style={{ gap: 4 }}>
                <Text style={[styles.title, { color: t.text }]}>{ply}手詰め</Text>
                <Text style={[styles.meta, { color: t.sub }]}>
                  {s.done} / {ids.length}問
                  {s.done ? `　一発正解 ${Math.round((100 * s.clean) / s.done)}%` : ''}
                  {s.avgMs !== undefined ? `　平均 ${(s.avgMs / 1000).toFixed(0)}秒` : ''}
                </Text>
              </View>
              <Text style={[styles.chevron, { color: t.sub }]}>›</Text>
            </Pressable>
          </Link>
        );
      })}
    </ScrollView>
  );
}

const cardColors = (t: Theme) => ({ backgroundColor: t.card, borderColor: t.border });

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  title: { fontSize: 20, fontWeight: '600' },
  meta: { fontSize: 14 },
  chevron: { fontSize: 24 },
});
