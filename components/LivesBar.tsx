import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLives } from '../hooks/useLives';

// Accept lives and nextRefill as optional props for instant UI updates
export default function LivesBar({ lives: propLives, nextRefill: propNextRefill }: { lives?: number, nextRefill?: number | null }) {
  const insets = useSafeAreaInsets();
  const { lives: hookLives, nextRefill: hookNextRefill, giveMaxLives } = useLives();
  const lives = propLives !== undefined ? propLives : hookLives;
  const nextRefill = propNextRefill !== undefined ? propNextRefill : hookNextRefill;
  return (
    <View style={{
      position: 'absolute',
      top: insets.top + 10,
      right: 18,
      zIndex: 100,
      alignItems: 'flex-end',
      pointerEvents: 'box-none',
    }}>
      <View style={{ backgroundColor: 'rgba(30,41,59,0.85)', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>❤️ {String(lives)} / 5</Text>
        {/* Dev button to refill lives */}
        <Pressable
          onPress={giveMaxLives}
          style={{ marginLeft: 10, backgroundColor: '#22c55e', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 }}
        >
          <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}>DEV: +5</Text>
        </Pressable>
      </View>
    </View>
  );
}
