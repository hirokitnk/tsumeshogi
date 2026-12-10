import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BLACK, Move, isPromotion, moveTo, pieceColor } from '@tsume/engine';
import { Board } from '@/components/Board';
import { Hand } from '@/components/Hand';
import { Problem, Selection, defenderReply, judge, movesFor, positionAfter, solution } from '@/lib/game';
import { Result } from '@/lib/progress';
import { Theme, useTheme } from '@/lib/theme';

type Status = 'playing' | 'solved' | 'answer';

interface Props {
  problem: Problem;
  /** Called once per problem: when it is solved or the answer is shown. */
  onFinish: (result: Result) => void;
  onNext: () => void;
}

/** One problem: board, hand, judging, answer replay. Reset by changing `key`. */
export function Solver({ problem, onFinish, onNext }: Props) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const boardWidth = Math.min(width - 24, 480);

  const [played, setPlayed] = useState<Move[]>([]);
  const [wrong, setWrong] = useState<{ move: Move; label: string } | null>(null);
  const [status, setStatus] = useState<Status>('playing');
  const [selection, setSelection] = useState<Selection>(null);
  const [promotion, setPromotion] = useState<Move[] | null>(null);
  const [answerStep, setAnswerStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(Date.now());
  const missed = useRef(false);
  const finished = useRef(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const finish = (clean: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const ms = Date.now() - started.current;
    setElapsed(ms);
    onFinish({ clean, ms });
  };

  const shownMoves = useMemo(() => {
    if (status === 'answer') return solution(problem).slice(0, answerStep);
    return wrong ? [...played, wrong.move] : played;
  }, [problem, status, answerStep, played, wrong]);
  const pos = useMemo(() => positionAfter(problem, shownMoves), [problem, shownMoves]);
  const targets = useMemo(
    () => (status === 'playing' && !wrong ? movesFor(pos, selection) : new Map<number, Move[]>()),
    [pos, selection, status, wrong],
  );

  const play = (m: Move) => {
    setSelection(null);
    setPromotion(null);
    const v = judge(problem, played, m);
    if (v.kind === 'wrong') {
      missed.current = true;
      setWrong({ move: v.move, label: v.label });
      return;
    }
    setPlayed(v.played);
    if (v.solved) {
      setStatus('solved');
      finish(!missed.current);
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

  const showAnswer = () => {
    setStatus('answer');
    setAnswerStep(0);
    setWrong(null);
    setSelection(null);
    finish(false);
  };

  const lastMove = shownMoves.length ? moveTo(shownMoves[shownMoves.length - 1]) : -1;
  const sol = problem.kif;
  const progress = status === 'answer' ? sol.slice(0, answerStep) : sol.slice(0, played.length);

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.container}>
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
        <Hand pos={pos} theme={t} pieceSize={36} selected={selection?.kind === 'hand' ? selection.type : 0} onPress={onHand} />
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
        {status === 'solved' && (
          <Text style={[styles.verdict, { color: t.success }]} testID="solved">
            正解！{elapsed !== null ? `  ${(elapsed / 1000).toFixed(1)}秒` : ''}
            {missed.current ? '（復習に追加）' : ''}
          </Text>
        )}

        {status === 'answer' && (
          <>
            <Text style={{ color: t.sub }}>復習に追加しました</Text>
            <View style={styles.row}>
              <Button theme={t} label="◀" onPress={() => setAnswerStep(Math.max(0, answerStep - 1))} />
              <Text style={{ color: t.sub }}>
                {answerStep} / {sol.length}
              </Text>
              <Button theme={t} label="▶" onPress={() => setAnswerStep(Math.min(sol.length, answerStep + 1))} testID="answer-next" />
            </View>
          </>
        )}

        <View style={styles.row}>
          {status === 'playing' && <Button theme={t} label="答えを見る" onPress={showAnswer} testID="show-answer" />}
          <Button theme={t} label={status === 'playing' ? 'スキップ' : '次の問題'} primary={status !== 'playing'} onPress={onNext} testID="next" />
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

export function Button(props: { theme: Theme; label: string; onPress: () => void; primary?: boolean; testID?: string }) {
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
  panel: { gap: 12 },
  moves: { fontSize: 16, lineHeight: 24, minHeight: 24 },
  verdict: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  button: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  dialog: { borderRadius: 14, padding: 20, gap: 16, alignItems: 'center' },
  dialogTitle: { fontSize: 18, fontWeight: '600' },
});
