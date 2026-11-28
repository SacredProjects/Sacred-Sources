import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

export const s = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  h1: { fontSize: 22, fontWeight: '700' },
  h2: { fontSize: 17, fontWeight: '700' },
  quiet: { color: '#5d6762', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e0d8', gap: 8 },
  input: { borderWidth: 1, borderColor: '#d6d3c9', borderRadius: 8, padding: 10, fontSize: 16, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  bad: { color: '#9b2c2c' },
});

export function Button({ title, onPress, kind = 'primary', disabled, style }: { title: string; onPress: () => void; kind?: 'primary' | 'secondary'; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[{ backgroundColor: kind === 'primary' ? '#2f6b4f' : '#eceae4', padding: 12, borderRadius: 8, opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Text style={{ color: kind === 'primary' ? '#fff' : '#1d2320', fontWeight: '600', textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}
