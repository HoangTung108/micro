import { StyleSheet, useColorScheme } from 'react-native';

const darkColors = {
  base: '#000',
  group: '#1C1C1E',
  track: '#303034',
  selected: '#5A5A60',
  background: '#1C1C1E',
  glass: '#34343A45',
  rim: '#FFFFFF50',
  active: '#00000045',
  panel: '#2C2C2E',
  text: '#FFF',
  muted: '#A1A1AA',
  divider: '#38383B',
  blue: '#52ACFF',
  chart: '#F26932',
  orange: '#FF703D',
  green: '#6BDB83',
  violet: '#BD86FF',
  pink: '#FF617B',
  mint: '#55D4C5',
};
const lightColors: typeof darkColors = {
  base: '#FFF',
  group: '#F2F2F7',
  track: '#E4E4EA',
  selected: '#FFF',
  background: '#F2F2F7',
  glass: '#FFFFFF75',
  rim: '#00000020',
  active: '#77AEFF30',
  panel: '#FFFFFF',
  text: '#17171A',
  muted: '#60606B',
  divider: '#D3D3DA',
  blue: '#005FC9',
  chart: '#F26932',
  orange: '#BE4210',
  green: '#15743E',
  violet: '#8341B8',
  pink: '#C82C50',
  mint: '#007A73',
};
function createTheme(color: typeof darkColors, dark: boolean) {
  const ui = StyleSheet.create({
    circle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.group,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: color.divider,
    },
    selected: {
      backgroundColor: color.selected,
      shadowOffset: { width: 0, height: 1 },
      shadowRadius: 3,
      shadowOpacity: 0.12,
      elevation: 1,
    },
    field: {
      backgroundColor: color.background,
      borderRadius: 14,
      minHeight: 46,
      padding: 12,
      color: color.text,
      fontSize: 17,
    },
    primary: {
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: 26,
      backgroundColor: color.blue,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    primaryText: { color: color.base, fontWeight: '600', fontSize: 17 },
    caption: { color: color.muted, fontWeight: '600', fontSize: 13, letterSpacing: 0.25 },
    metric: { fontSize: 34, fontWeight: '600', fontVariant: ['tabular-nums'], color: color.text },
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
    section: { marginTop: 8, gap: 13 },
  });

  return {
    color,
    ui,
    dark,
    signal: ['#35C96F', '#FFDA24', '#FF4747'],
    // Start and end of the bar for each danger level.
    ramp: [
      ['#7BE3A0', '#22B45C'],
      ['#FFE36B', '#F5AE00'],
      ['#FF8A6B', '#E5203A'],
    ] as [string, string][],
    // Each sensor keeps its own colour; danger always overrides it.
    sensor: {
      temperature: { ink: dark ? '#FF9A62' : '#B8450B', fill: ['#FFB45E', '#F0562B'] as [string, string] },
      humidity: { ink: dark ? '#62C6FF' : '#0A67B0', fill: ['#62D4F7', '#2478E8'] as [string, string] },
      gas: { ink: dark ? '#C6A0FF' : '#7139BD', fill: ['#C79BFF', '#7A45E0'] as [string, string] },
    },
    palette: dark ? ['#42DF83', '#FFDB36', '#FF8080'] : ['#10743D', '#886500', '#BE192B'],
  };
}
const night = createTheme(darkColors, true);
const day = createTheme(lightColors, false);
export function useTheme() {
  return useColorScheme() === 'dark' ? night : day;
}
