import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';
import { BLACK, HAND_TYPES, Position } from '@tsume/engine';
import { Theme } from '@/lib/theme';
import { Piece } from './Piece';

interface Props {
  pos: Position;
  theme: Theme;
  pieceSize: number;
  selected?: number;
  onPress?: (type: number) => void;
}

/** The attacker's pieces in hand. Tapping one selects it for a drop. */
export function Hand({ pos, theme, pieceSize, selected = 0, onPress }: Props) {
  const types = HAND_TYPES.filter((t) => pos.handCount(BLACK, t) > 0);
  return (
    <View style={[styles.row, { borderColor: theme.border, backgroundColor: theme.card }]}>
      <Text style={[styles.label, { color: theme.sub }]}>持ち駒</Text>
      {types.length === 0 && <Text style={{ color: theme.sub }}>なし</Text>}
      {types.map((t) => {
        const n = pos.handCount(BLACK, t);
        return (
          <Pressable
            key={t}
            testID={`hand-${t}`}
            onPress={() => onPress?.(t)}
            style={[styles.item, selected === t && { backgroundColor: theme.selected }]}
          >
            <Svg width={pieceSize} height={pieceSize}>
              <Piece type={t} cx={pieceSize / 2} cy={pieceSize / 2} size={pieceSize} theme={theme} />
            </Svg>
            {n > 1 && <Text style={[styles.count, { color: theme.text }]}>{n}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 56,
  },
  label: { fontSize: 13, marginRight: 4 },
  item: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, padding: 2 },
  count: { fontSize: 15, fontWeight: '600', marginLeft: 2 },
});
