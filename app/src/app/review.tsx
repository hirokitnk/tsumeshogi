import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Solver } from '@/components/Solver';
import { PROBLEM_BY_ID } from '@/lib/problems';
import { dueReviews } from '@/lib/progress';
import { useProgress } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Problems due for review, taken as a snapshot when the screen opens. */
export default function Review() {
  const t = useTheme();
  const { progress, record } = useProgress();
  const [queue] = useState(() => dueReviews(progress, Date.now()).filter((id) => PROBLEM_BY_ID.has(id)));
  const [pos, setPos] = useState(0);
  const problem = PROBLEM_BY_ID.get(queue[pos]);

  if (!problem) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Stack.Screen options={{ title: '復習' }} />
        <Text style={[styles.done, { color: t.text }]}>今日の復習は終わりです</Text>
        <Button theme={t} label="ホームへ" primary onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: `復習  ${pos + 1} / ${queue.length}（${problem.ply}手）` }} />
      <Solver key={problem.id} problem={problem} onFinish={(r) => record(problem.id, r)} onNext={() => setPos(pos + 1)} />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  done: { fontSize: 18, fontWeight: '600' },
});
