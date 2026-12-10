import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Solver } from '@/components/Solver';
import { PROBLEMS, Ply } from '@/lib/problems';
import { nextUnsolved } from '@/lib/progress';
import { useProgress } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Problems of one mate length, unfinished ones first, in order. */
export default function SolvePly() {
  const { ply: plyParam } = useLocalSearchParams<{ ply: string }>();
  const ply = Number(plyParam) as Ply;
  const list = PROBLEMS[ply] ?? [];
  const t = useTheme();
  const { progress, record } = useProgress();
  // Pick the starting problem once; afterwards move on explicitly.
  const [index, setIndex] = useState(() => Math.max(0, nextUnsolved(list, progress)));
  const problem = list[index];

  if (!problem) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={{ color: t.sub }}>この手数の問題はまだありません。</Text>
      </View>
    );
  }

  const onNext = () => {
    const i = nextUnsolved(list, progress, index);
    setIndex(i >= 0 ? i : (index + 1) % list.length);
  };

  return (
    <>
      <Stack.Screen options={{ title: `${ply}手詰め  No.${index + 1}` }} />
      <Solver key={problem.id} problem={problem} onFinish={(r) => record(problem.id, r)} onNext={onNext} />
    </>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
