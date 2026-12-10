import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { ProgressProvider } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const t = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ProgressProvider>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, background: t.bg, card: t.bg, text: t.text } }}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShadowVisible: false, headerBackTitle: '戻る' }}>
          <Stack.Screen name="index" options={{ title: '詰将棋' }} />
          <Stack.Screen name="solve/[ply]" options={{ title: '' }} />
          <Stack.Screen name="review" options={{ title: '復習' }} />
        </Stack>
      </ThemeProvider>
    </ProgressProvider>
  );
}
