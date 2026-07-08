import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui';
import { FeedbackCard } from '@/components/FeedbackCard';
import { ListenControls } from '@/components/ListenControls';
import { MetricBar } from '@/components/MetricBar';
import { PhonemeHeatmap } from '@/components/PhonemeHeatmap';
import { ScoreRing } from '@/components/ScoreRing';
import { colors, fontSize, spacing } from '@/lib/theme';
import type { AssessmentResult } from '@/types';

/**
 * Full display of a pronunciation-assessment result: overall score, the four
 * scoring dimensions, a native-vs-you playback comparison, a phoneme
 * breakdown, and native-like suggestions. Purely presentational — all scoring
 * happens server-side (`supabase/functions/assess-pronunciation`) or in the
 * offline mock (`lib/api/mockAssessment.ts`); this component only renders an
 * already-computed `AssessmentResult`.
 */
export function PronunciationResult({
  result,
  referenceText,
  languageId,
  accentId,
  recordedUri,
}: {
  result: AssessmentResult;
  referenceText: string;
  languageId: string;
  accentId?: string;
  recordedUri?: string | null;
}) {
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center' }}>
        <ScoreRing score={result.overall_score} />
      </View>

      <Card style={{ gap: spacing.md }}>
        <MetricBar label="Accuracy" score={result.accuracy_score} />
        <MetricBar label="Fluency" score={result.fluency_score} />
        <MetricBar label="Completeness" score={result.completeness_score} />
        <MetricBar label="Prosody" score={result.prosody_score} />
      </Card>

      <View>
        <Text style={styles.sectionTitle}>Compare: native vs. you</Text>
        <ListenControls
          text={referenceText}
          languageId={languageId}
          accentId={accentId}
          recordedUri={recordedUri}
        />
      </View>

      <View>
        <Text style={styles.sectionTitle}>Sound breakdown</Text>
        <PhonemeHeatmap
          items={result.phonemes.map((p) => ({ phoneme: p.phoneme, score: p.score }))}
        />
      </View>

      <View>
        <Text style={styles.sectionTitle}>How to sound more native</Text>
        <FeedbackCard corrections={result.corrections} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
});
