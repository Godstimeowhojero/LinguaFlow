import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { colors } from '@/lib/theme';

/**
 * Renders a sentence as individually tappable words — tap a word and the
 * teacher pronounces it. Tokenizes on whitespace, so languages written
 * without spaces (ja) render as one tappable phrase, which still plays.
 * Punctuation stays visible but is stripped from the spoken text.
 */
export function TappableText({
  text,
  onWordPress,
  textStyle,
}: {
  text: string;
  onWordPress: (word: string) => void;
  textStyle?: StyleProp<TextStyle>;
}) {
  const tokens = text.split(/\s+/).filter(Boolean);
  return (
    <View style={styles.row} accessibilityHint="Tap any word to hear it pronounced">
      {tokens.map((token, i) => {
        const spoken = strippable(token);
        return (
          <Pressable
            key={`${token}-${i}`}
            onPress={spoken ? () => onWordPress(spoken) : undefined}
            disabled={!spoken}
            hitSlop={4}
          >
            {({ pressed }) => (
              <Text style={[textStyle, pressed && styles.pressed]}>{token}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Trim leading/trailing punctuation; keep in-word apostrophes/hyphens
 * ("don't", "well-known"). An explicit character class rather than \p{L}
 * so behavior is identical across Hermes and browsers. */
function strippable(token: string): string {
  return token.replace(/^[\s.,!?;:"'«»„“”‘’¿¡()[\]{}…—–-]+|[\s.,!?;:"'«»„“”‘’¿¡()[\]{}…—–-]+$/g, '');
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 7, rowGap: 2 },
  pressed: { color: colors.primary, textDecorationLine: 'underline' },
});
