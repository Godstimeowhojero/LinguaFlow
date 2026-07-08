import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent } from '@/components/CenteredContent';
import { TutorCompanion } from '@/components/TutorCompanion';
import { ErrorNote } from '@/components/ui';
import { useAITeacher } from '@/hooks/useAITeacher';
import type { AITeacherContext } from '@/lib/api/aiTeacher';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

const QUICK_PROMPTS_DEFAULT = ['Give me another example', 'Explain the grammar here'];
const QUICK_PROMPT_WITH_FEEDBACK = 'Explain my feedback in more detail';

/**
 * Modal Q&A panel for the AI Teacher — explains vocabulary/grammar, answers
 * questions, and encourages, grounded in the current lesson's `context`.
 */
export function AITeacherPanel({
  visible,
  onClose,
  languageId,
  accentId,
  context,
}: {
  visible: boolean;
  onClose: () => void;
  languageId: string;
  accentId?: string;
  context?: AITeacherContext;
}) {
  const { messages, ask, isPending, error } = useAITeacher({ languageId, accentId, context });
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const quickPrompts = context?.corrections?.length
    ? [QUICK_PROMPT_WITH_FEEDBACK, ...QUICK_PROMPTS_DEFAULT]
    : QUICK_PROMPTS_DEFAULT;

  function send(message: string) {
    ask(message);
    setInput('');
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  const isWeb = Platform.OS === 'web';

  const panelBody = (
    <>
      <View style={styles.header}>
        <TutorCompanion state={isPending ? 'listening' : 'idle'} size={44} />
        <Text style={styles.title}>AI Teacher</Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close AI Teacher">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          <CenteredContent style={styles.messagesColumn}>
            {messages.length === 0 && (
              <Text style={styles.intro}>
                Hi! I'm your AI Teacher 🎓 Ask me about vocabulary, grammar, or anything from this
                lesson.
              </Text>
            )}
            {messages.map((m, i) => (
              <View
                key={i}
                style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}
              >
                <Text style={m.role === 'user' ? styles.userText : styles.aiText}>{m.content}</Text>
              </View>
            ))}
            {isPending && (
              <View style={[styles.bubble, styles.aiBubble]}>
                <Text style={styles.typing}>· · ·</Text>
              </View>
            )}
            {error && <ErrorNote message={error} />}
          </CenteredContent>
        </ScrollView>

        {messages.length === 0 && (
          <CenteredContent style={styles.quickRow}>
            {quickPrompts.map((p) => (
              <Pressable key={p} style={styles.chip} onPress={() => send(p)}>
                <Text style={styles.chipText}>{p}</Text>
              </Pressable>
            ))}
          </CenteredContent>
        )}

        <CenteredContent style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Ask a question…"
            placeholderTextColor={colors.textFaint}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => input.trim() && send(input)}
            returnKeyType="send"
          />
          <Pressable
            onPress={() => input.trim() && send(input)}
            disabled={!input.trim() || isPending}
            style={[styles.sendBtn, (!input.trim() || isPending) && styles.sendBtnDisabled]}
          >
            <Text style={styles.sendIcon}>↑</Text>
          </Pressable>
        </CenteredContent>
      </KeyboardAvoidingView>
    </>
  );

  return (
    <Modal
      visible={visible}
      animationType={isWeb ? 'fade' : 'slide'}
      transparent={isWeb}
      onRequestClose={onClose}
      presentationStyle={isWeb ? 'overFullScreen' : 'pageSheet'}
    >
      {isWeb ? (
        // Web: a full-screen sheet reads wrong on a wide viewport. Render the
        // panel as a centered, capped-width card floating over a dimmed
        // backdrop (click outside to close). Native keeps its pageSheet.
        <View style={styles.webBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel="Close AI Teacher"
          />
          <View style={styles.webCard}>{panelBody}</View>
        </View>
      ) : (
        <SafeAreaView style={styles.safe}>{panelBody}</SafeAreaView>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  // Web-only: dim backdrop that centers the floating panel card.
  webBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  webCard: {
    width: '100%',
    maxWidth: 480,
    height: '90%',
    maxHeight: 680,
    backgroundColor: colors.page,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { flex: 1, fontSize: fontSize.lg, fontWeight: '800', color: colors.text },
  close: { fontSize: fontSize.lg, color: colors.textMuted, padding: spacing.xs },
  messages: { padding: spacing.lg },
  messagesColumn: { gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center', padding: spacing.lg },
  bubble: { maxWidth: '85%', padding: spacing.md, borderRadius: radius.lg },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  userText: { color: colors.white, fontSize: fontSize.md },
  aiText: { color: colors.text, fontSize: fontSize.md },
  typing: { color: colors.textFaint, fontSize: fontSize.lg, letterSpacing: 2 },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surfaceAlt,
  },
  chipText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 44,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendIcon: { color: colors.white, fontSize: 22, fontWeight: '800' },
});
