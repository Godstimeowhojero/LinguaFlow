import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputKeyPressEventData,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenteredContent, CONTENT_MAX_WIDTH } from '@/components/CenteredContent';
import { ProfileButton } from '@/components/ProfileButton';
import { TutorCompanion, type CompanionState } from '@/components/TutorCompanion';
import { ErrorNote, text as textStyles } from '@/components/ui';
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech';
import { getProfile } from '@/lib/api/profiles';
import { sendTutorMessage, type TutorTurn } from '@/lib/api/tutor';
import { useAuth } from '@/lib/auth';
import { getAccent, getPack } from '@/lib/languages/registry';
import { queryKeys } from '@/lib/queryKeys';
import { colors, fontSize, radius, spacing } from '@/lib/theme';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  suggestion?: string;
}

interface Scenario {
  key: string | null;
  title: string;
  intro: string;
}

export default function Chat() {
  const { userId } = useAuth();
  const scrollRef = useRef<ScrollView>(null);

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? 'anon'),
    queryFn: () => getProfile(userId!),
    enabled: !!userId,
  });
  const profile = profileQuery.data;
  const languageId = profile?.target_language_id ?? 'en';
  const accentId = profile?.target_accent_id ?? 'en-US';
  const pack = getPack(languageId);
  const accent = getAccent(languageId, accentId);
  const teacher = useTeacherSpeech({ languageId, accentId });

  // Scenarios come from the active language pack (data-driven), plus free chat.
  const scenarios: Scenario[] = [
    { key: null, title: '💬 Free chat', intro: `Say hi to your ${accent?.name ?? ''} coach!` },
    ...(pack?.lessons ?? [])
      .filter((l) => l.category === 'scenario')
      .map((l) => ({
        key: l.scenarioKey,
        title: l.title,
        intro: l.exercises[0]?.promptText ?? `Let's role-play: ${l.title}.`,
      })),
  ];

  const [scenario, setScenario] = useState<Scenario>(scenarios[0]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [muted, setMuted] = useState(false);

  const send = useMutation({
    mutationFn: (message: string) => {
      const history: TutorTurn[] = messages.map((m) => ({ role: m.role, content: m.content }));
      return sendTutorMessage({ languageId, accentId, scenarioKey: scenario.key, history, message });
    },
    onSuccess: (reply) => {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: reply.reply, suggestion: reply.suggestion },
      ]);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
      if (!muted) {
        // Dynamic, one-off reply — never worth caching server-side (see
        // useTeacherSpeech's cache option), so skip the Storage round trip.
        teacher.speak(reply.reply, { cache: false });
      }
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('sendTutorMessage failed', err);
    },
  });

  const companionState: CompanionState = teacher.isSpeaking ? 'talking' : 'idle';

  useEffect(() => teacher.stop, [teacher.stop]);

  function onSend() {
    const t = input.trim();
    if (!t || send.isPending) return;
    setMessages((prev) => [...prev, { role: 'user', content: t }]);
    setInput('');
    send.mutate(t);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  // On web a multiline TextInput inserts a newline on Enter and never fires
  // onSubmitEditing, so wire Enter-to-send manually: Enter sends, Shift+Enter
  // inserts a newline. Native keeps its onSubmitEditing/return-key behavior.
  function onKeyPress(e: NativeSyntheticEvent<TextInputKeyPressEventData>) {
    if (Platform.OS !== 'web') return;
    const ev = e.nativeEvent as TextInputKeyPressEventData & { shiftKey?: boolean };
    if (ev.key === 'Enter' && !ev.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }

  function pickScenario(s: Scenario) {
    teacher.stop();
    setScenario(s);
    setMessages([]);
    send.reset();
  }

  function toggleMute() {
    setMuted((m) => {
      const next = !m;
      if (next) teacher.stop();
      return next;
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CenteredContent>
        <View style={styles.header}>
          <TutorCompanion state={companionState} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={textStyles.h1}>AI Tutor</Text>
            <Text style={textStyles.muted}>
              {pack ? `${pack.flag} ${pack.name}` : ''}
              {accent ? ` · ${accent.name}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={toggleMute}
            accessibilityLabel={muted ? 'Unmute tutor voice' : 'Mute tutor voice'}
            style={styles.muteBtn}
          >
            <Text style={styles.muteIcon}>{muted ? '🔇' : '🔊'}</Text>
          </Pressable>
          <ProfileButton />
        </View>
      </CenteredContent>

      {/* Full-width bottom divider (nav-strip look) with the chips centered
          inside the same capped-width column as the header and messages. */}
      <View style={styles.scenarioBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.scenarioScroll}
          contentContainerStyle={styles.scenarioRow}
        >
          {scenarios.map((s) => (
            <Pressable
              key={s.key ?? 'free'}
              onPress={() => pickScenario(s)}
              style={[styles.chip, scenario.key === s.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, scenario.key === s.key && styles.chipTextActive]}>
                {s.title}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          <CenteredContent style={styles.messagesColumn}>
          <View style={styles.introBubble}>
            <Text style={styles.introText}>🎭 {scenario.intro}</Text>
          </View>

          {messages.map((m, i) => (
            <View key={i} style={{ gap: 4 }}>
              <View style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}>
                <Text style={m.role === 'user' ? styles.userText : styles.aiText}>{m.content}</Text>
              </View>
              {m.suggestion ? (
                <View style={styles.suggestion}>
                  <Text style={styles.suggestionLabel}>More native-like:</Text>
                  <Text style={styles.suggestionText}>{m.suggestion}</Text>
                </View>
              ) : null}
            </View>
          ))}

          {send.isPending ? (
            <View style={[styles.bubble, styles.aiBubble]}>
              <Text style={styles.typing}>· · ·</Text>
            </View>
          ) : null}

          {send.isError ? (
            <ErrorNote message="Couldn't reach your tutor. Check your connection and try again." />
          ) : null}
          </CenteredContent>
        </ScrollView>

        <CenteredContent style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Type your reply…"
            placeholderTextColor={colors.textFaint}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={onSend}
            onKeyPress={onKeyPress}
            returnKeyType="send"
            multiline
          />
          <Pressable
            onPress={onSend}
            disabled={!input.trim() || send.isPending}
            style={[styles.sendBtn, (!input.trim() || send.isPending) && styles.sendBtnDisabled]}
          >
            <Text style={styles.sendIcon}>↑</Text>
          </Pressable>
        </CenteredContent>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  muteBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muteIcon: { fontSize: 18 },
  scenarioBar: { borderBottomWidth: 1, borderBottomColor: colors.border },
  scenarioScroll: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  scenarioRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
  chipTextActive: { color: colors.white },
  messages: { padding: spacing.lg },
  messagesColumn: { gap: spacing.md },
  introBubble: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    alignSelf: 'center',
  },
  introText: { color: colors.warning, fontSize: fontSize.sm, textAlign: 'center' },
  bubble: { maxWidth: '82%', padding: spacing.md, borderRadius: radius.lg },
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
  suggestion: {
    alignSelf: 'flex-start',
    maxWidth: '82%',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  suggestionLabel: { color: colors.primary, fontSize: fontSize.xs, fontWeight: '800' },
  suggestionText: { color: colors.primaryDark, fontSize: fontSize.sm, fontStyle: 'italic' },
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
    maxHeight: 120,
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
