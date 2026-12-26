import { StyleSheet, useColorScheme } from 'react-native';

const darkColors = {
  background: '#000',
  panel: '#1C1C1E',
  text: '#FFF',
  muted: '#A1A1AA',
  divider: '#38383B',
  blue: '#52ACFF',
  orange: '#FF703D',
  green: '#6BDB83',
  violet: '#BD86FF',
  pink: '#FF617B',
  mint: '#55D4C5',
};
const lightColors: typeof darkColors = {
  background: '#F3F3F8',
  panel: '#FFFFFF',
  text: '#17171A',
  muted: '#60606B',
  divider: '#D3D3DA',
  blue: '#005FC9',
  orange: '#BE4210',
  green: '#15743E',
  violet: '#8341B8',
  pink: '#C82C50',
  mint: '#007A73',
};
function createTheme(color: typeof darkColors, dark: boolean) {
  const ui = StyleSheet.create({
    title: { fontSize: 35, fontWeight: '700', letterSpacing: -1, color: color.text, marginBottom: 12 },
    heading: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5, color: color.text, marginLeft: 16 },
    body: { fontSize: 17, color: color.text, fontWeight: '500' },
    muted: { fontSize: 15, color: color.muted },
    link: { fontSize: 17, color: color.blue },
    row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    card: {
      borderRadius: 27,
      borderCurve: 'continuous',
      backgroundColor: color.panel,
      padding: 17,
      gap: 12,
    },
    section: { marginTop: 22, gap: 13 },
  });

  return {
    color,
    ui,
    dark,
    palette: dark ? ['#42DF83', '#FFDB36', '#FF5757'] : ['#10743D', '#886500', '#BE192B'],
  };
}
const night = createTheme(darkColors, true);
const day = createTheme(lightColors, false);
export function useTheme() {
  return useColorScheme() === 'dark' ? night : day;
}
