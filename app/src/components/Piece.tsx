import { G, Polygon, Text as SvgText } from 'react-native-svg';
import { Theme } from '@/lib/theme';

// One character per piece type (promoted pieces use their usual single glyph).
const GLYPH: Record<number, string> = {
  1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '角', 6: '飛', 7: '金', 8: '玉',
  9: 'と', 10: '杏', 11: '圭', 12: '全', 13: '馬', 14: '龍',
};

interface Props {
  type: number;
  /** Center of the cell. */
  cx: number;
  cy: number;
  size: number;
  upsideDown?: boolean;
  theme: Theme;
}

/** A pentagon-shaped shogi piece with its kanji, drawn in SVG. */
export function Piece({ type, cx, cy, size, upsideDown, theme }: Props) {
  const w = size * 0.82;
  const h = size * 0.9;
  const top = cy - h / 2;
  const bottom = cy + h / 2;
  const points = [
    [cx, top],
    [cx + w * 0.38, top + h * 0.2],
    [cx + w / 2, bottom],
    [cx - w / 2, bottom],
    [cx - w * 0.38, top + h * 0.2],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
  const fontSize = size * 0.52;
  return (
    <G transform={upsideDown ? `rotate(180 ${cx} ${cy})` : undefined}>
      <Polygon points={points} fill={theme.piece} stroke={theme.pieceStroke} strokeWidth={1} />
      <SvgText
        x={cx}
        y={cy + fontSize * 0.42}
        fontSize={fontSize}
        fontWeight="600"
        textAnchor="middle"
        fill={type > 8 ? theme.promoted : theme.pieceText}
      >
        {GLYPH[type]}
      </SvgText>
    </G>
  );
}
