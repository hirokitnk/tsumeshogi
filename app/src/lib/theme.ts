import { useColorScheme } from 'react-native';

const light = {
  bg: '#F7F3EA',
  card: '#FFFFFF',
  text: '#1E1A14',
  sub: '#6B6256',
  border: '#DDD3C2',
  board: '#E9C98B',
  line: '#5A4426',
  piece: '#F8E7C0',
  pieceStroke: '#7A5A2E',
  pieceText: '#1A1208',
  promoted: '#C0271D',
  target: 'rgba(45, 108, 223, 0.30)',
  selected: 'rgba(255, 160, 0, 0.55)',
  last: 'rgba(255, 214, 64, 0.45)',
  accent: '#2D6CDF',
  onAccent: '#FFFFFF',
  danger: '#B8322A',
  success: '#2E8B57',
};

const dark: typeof light = {
  bg: '#14120F',
  card: '#221F1A',
  text: '#EDE6DA',
  sub: '#A49A8C',
  border: '#3A342C',
  board: '#B8925A',
  line: '#3A2A14',
  piece: '#F3E2BB',
  pieceStroke: '#6B4E24',
  pieceText: '#1A1208',
  promoted: '#C0271D',
  target: 'rgba(90, 150, 255, 0.40)',
  selected: 'rgba(255, 160, 0, 0.60)',
  last: 'rgba(255, 214, 64, 0.45)',
  accent: '#5B8DEF',
  onAccent: '#FFFFFF',
  danger: '#E5675F',
  success: '#4CB782',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
