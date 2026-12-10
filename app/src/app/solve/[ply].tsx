import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BLACK, Move, isPromotion, moveTo, pieceColor } from '@tsume/engine';
import { Board } from '@/components/Board';
import { Hand } from '@/components/Hand';
import { Selection, defenderReply, judge, movesFor, positionAfter, solution } from '@/lib/game';
import { PROBLEMS, Ply } from '@/lib/problems';
import { Theme, useTheme } from '@/lib/theme';

type Status = 'playing' | 'solved' | 'answer';

export default function Solve() {
  const { ply: plyParam } = useLocalSearchParams<{ ply: string }>();
  const ply = Number(plyParam) as Ply;
  const list = PROBLEMS[ply] ?? [];
  const t = useTheme();
  const { width } = useWindowDimensions();
  const boardWidth = Math.min(width - 24, 480);

  const [index, setIndex] = useState(0);
  const [played, setPlayed] = useState<Move[]>([]);
  const [wrong, setWrong] = useState<{ move: Move; label: string } | null>(null);
  const [status, setStatus] = useState<Status>('playing');
  const [selection, setSelection] = useState<Selection>(null);
  const [promotion, setPromotion] = useState<Move[] | null>(null);
  const [answerStep, setAnswerStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const problem = list[index];
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const shownMoves = useMemo(() => {
    if (!problem) return [];
    if (status === 'answer') return solution(problem).slice(0, answerStep);
    return wrong ? [...played, wrong.move] : played;
  }, [problem, status, answerStep, played, wrong]);
  const pos = useMemo(() => (problem ? positionAfter(problem, shownMoves) : null), [problem, shownMoves]);
  const targets = useMemo(
    () => (pos && status === 'playing' && !wrong ? movesFor(pos, selection) : new Map<number, Move[]>()),
    [pos, selection, status, wrong],
  );

  if (!problem || !pos) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={{ color: t.sub }}>この手数の問題はまだありません。</Text>
      </View>
    );
  }

  const reset = (i: number) => {
    if (timer.current) clearTimeout(timer.current);
    setIndex((i + list.length) % list.length);
    setPlayed([]);
    setWrong(null);
    setStatus('playing');
    setSelection(null);
    setPromotion(null);
    setAnswerStep(0);
    setBusy(false);
  };

  const play = (m: Move) => {
    setSelection(null);
    setPromotion(null);
    const v = judge(problem, played, m);
    if (v.kind === 'wrong') {
      setWrong({ move: v.move, label: v.label });
      return;
    }
    setPlayed(v.played);
    if (v.solved) {
      setStatus('solved');
      return;
    }
    setBusy(true);
    timer.current = setTimeout(() => {
      setPlayed(defenderReply(problem, v.played));
      setBusy(false);
    }, 450);
  };

  const canPlay = status === 'playing' && !wrong && !busy;

  const onSquare = (s: number) => {
    if (!canPlay) return;
    const options = targets.get(s);
    if (options) {
      if (options.length > 1) setPromotion(options);
      else play(options[0]);
      return;
    }
    const p = pos.board[s];
    if (p && pieceColor(p) === BLACK && !(selection?.kind === 'square' && selection.sq === s)) {
      setSelection({ kind: 'square', sq: s });
    } else {
      setSelection(null);
    }
  };

  const onHand = (type: number) => {
    if (!canPlay) return;
    setSelection(selection?.kind === 'hand' && selection.type === type ? null : { kind: 'hand', type });
  };

  const lastMove = shownMoves.length ? moveTo(shownMoves[shownMoves.length - 1]) : -1;
  const sol = problem.kif;
  const progress = status === 'answer' ? sol.slice(0, answerStep) : sol.slice(0, played.length);

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: `${ply}手詰め  ${index + 1} / ${list.length}` }} />
      <Board
        pos={pos}
        width={boardWidth}
        theme={t}
        selected={selection?.kind === 'square' ? selection.sq : -1}
        targets={new Set(targets.keys())}
        lastMove={lastMove}
        onPress={onSquare}
      />
      <View style={{ width: boardWidth }}>
        <Hand
          pos={pos}
          theme={t}
          pieceSize={36}
          selected={selection?.kind === 'hand' ? selection.type : 0}
          onPress={onHand}
        />
      </View>

      <View style={[styles.panel, { width: boardWidth }]}>
        <Text style={[styles.moves, { color: t.text }]} testID="moves">
          {progress.length ? progress.join(' ') : wrong ? '' : '攻め方の手番です'}
        </Text>

        {wrong && (
          <View style={styles.row}>
            <Text style={[styles.verdict, { color: t.danger }]}>不正解：{wrong.label}</Text>
            <Button theme={t} label="やり直す" onPress={() => setWrong(null)} testID="retry" />
          </View>
        )}
        {status === 'solved' && <Text style={[styles.verdict, { color: t.success }]} testID="solved">正解！</Text>}

        {status === 'answer' && (
          <View style={styles.row}>
            <Button theme={t} label="◀" onPress={() => setAnswerStep(Math.max(0, answerStep - 1))} />
            <Text style={{ color: t.sub }}>
              {answerStep} / {sol.length}
            </Text>
            <Button theme={t} label="▶" onPress={() => setAnswerStep(Math.min(sol.length, answerStep + 1))} testID="answer-next" />
          </View>
        )}

        <View style={styles.row}>
          <Button theme={t} label="前の問題" onPress={() => reset(index - 1)} />
          {status === 'playing' && (
            <Button
              theme={t}
              label="答えを見る"
              onPress={() => {
                setStatus('answer');
                setAnswerStep(0);
                setWrong(null);
                setSelection(null);
              }}
              testID="show-answer"
            />
          )}
          <Button theme={t} label="次の問題" primary={status !== 'playing'} onPress={() => reset(index + 1)} testID="next" />
        </View>
      </View>

      {promotion && (
        <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
          <View style={[styles.dialog, { backgroundColor: t.card }]}>
            <Text style={[styles.dialogTitle, { color: t.text }]}>成りますか？</Text>
            <View style={styles.row}>
              <Button theme={t} label="成る" primary onPress={() => play(promotion.find(isPromotion)!)} testID="promote" />
              <Button theme={t} label="成らない" onPress={() => play(promotion.find((m) => !isPromotion(m))!)} testID="no-promote" />
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function Button(props: { theme: Theme; label: string; onPress: () => void; primary?: boolean; testID?: string }) {
  const { theme: t, primary } = props;
  return (
    <Pressable
      testID={props.testID}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? t.accent : t.card, borderColor: primary ? t.accent : t.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={{ color: primary ? t.onAccent : t.text, fontWeight: '600' }}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 12, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  panel: { gap: 12 },
  moves: { fontSize: 16, lineHeight: 24, minHeight: 24 },
  verdict: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  button: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  dialog: { borderRadius: 14, padding: 20, gap: 16, alignItems: 'center' },
  dialogTitle: { fontSize: 18, fontWeight: '600' },
});
