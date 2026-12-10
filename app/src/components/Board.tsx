import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { Position, WHITE, pieceColor, pieceType } from '@tsume/engine';
import { Theme } from '@/lib/theme';
import { Piece } from './Piece';

interface Props {
  pos: Position;
  width: number;
  theme: Theme;
  selected?: number;
  targets?: ReadonlySet<number>;
  lastMove?: number;
  onPress?: (sq: number) => void;
}

const LABEL = 16; // room for the file numbers above and rank numbers on the right
const FILES = ['９', '８', '７', '６', '５', '４', '３', '２', '１'];
const RANKS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function Board({ pos, width, theme, selected = -1, targets, lastMove = -1, onPress }: Props) {
  const grid = width - LABEL;
  const cell = grid / 9;
  const x0 = 0;
  const y0 = LABEL;
  const cellRect = (s: number) => ({ x: x0 + (s % 9) * cell, y: y0 + Math.floor(s / 9) * cell });

  const highlights: { s: number; color: string }[] = [];
  if (lastMove >= 0) highlights.push({ s: lastMove, color: theme.last });
  if (selected >= 0) highlights.push({ s: selected, color: theme.selected });
  targets?.forEach((s) => highlights.push({ s, color: theme.target }));

  return (
    <View style={{ width, height: grid + LABEL }}>
      <Svg width={width} height={grid + LABEL}>
        {FILES.map((f, i) => (
          <SvgText key={f} x={x0 + (i + 0.5) * cell} y={LABEL - 4} fontSize={11} textAnchor="middle" fill={theme.sub}>
            {f}
          </SvgText>
        ))}
        {RANKS.map((r, i) => (
          <SvgText key={r} x={grid + LABEL / 2} y={y0 + (i + 0.5) * cell + 4} fontSize={11} textAnchor="middle" fill={theme.sub}>
            {r}
          </SvgText>
        ))}
        <Rect x={x0} y={y0} width={grid} height={grid} fill={theme.board} />
        {highlights.map(({ s, color }, i) => {
          const { x, y } = cellRect(s);
          return <Rect key={`h${i}`} x={x} y={y} width={cell} height={cell} fill={color} />;
        })}
        {Array.from({ length: 10 }, (_, i) => (
          <Line key={`v${i}`} x1={x0 + i * cell} y1={y0} x2={x0 + i * cell} y2={y0 + grid} stroke={theme.line} strokeWidth={i % 9 === 0 ? 2 : 0.8} />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <Line key={`h${i}`} x1={x0} y1={y0 + i * cell} x2={x0 + grid} y2={y0 + i * cell} stroke={theme.line} strokeWidth={i % 9 === 0 ? 2 : 0.8} />
        ))}
        {[3, 6].flatMap((a) => [3, 6].map((b) => (
          <Circle key={`star${a}${b}`} cx={x0 + a * cell} cy={y0 + b * cell} r={2.5} fill={theme.line} />
        )))}
        {Array.from(pos.board).map((p, s) => {
          if (!p) return null;
          const { x, y } = cellRect(s);
          return (
            <Piece
              key={`p${s}`}
              type={pieceType(p)}
              cx={x + cell / 2}
              cy={y + cell / 2}
              size={cell}
              upsideDown={pieceColor(p) === WHITE}
              theme={theme}
            />
          );
        })}
      </Svg>
      {onPress && (
        <View style={[StyleSheet.absoluteFill, { top: y0, left: x0, width: grid, height: grid, flexDirection: 'row', flexWrap: 'wrap' }]}>
          {Array.from({ length: 81 }, (_, s) => (
            <Pressable
              key={s}
              testID={`sq-${s}`}
              accessibilityLabel={`${FILES[s % 9]}${RANKS[Math.floor(s / 9)]}`}
              onPress={() => onPress(s)}
              style={{ width: cell, height: cell }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
