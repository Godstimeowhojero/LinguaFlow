import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { askAITeacher, type AITeacherContext, type AITeacherTurn } from '@/lib/api/aiTeacher';

export type AITeacherMessage = AITeacherTurn;

/**
 * Client-side conversation state for the AI Teacher. Keeps AI request/response
 * orchestration out of screen components — screens just render `messages` and
 * call `ask`/`reset`.
 */
export function useAITeacher(params: {
  languageId: string;
  accentId?: string;
  context?: AITeacherContext;
}) {
  const [messages, setMessages] = useState<AITeacherMessage[]>([]);
  // Mirror of `messages` so `ask` can build history from the latest turns
  // without depending on a possibly-stale render closure.
  const messagesRef = useRef<AITeacherMessage[]>([]);

  function commit(next: AITeacherMessage[]) {
    messagesRef.current = next;
    setMessages(next);
  }

  const mutation = useMutation({
    // history is captured at call time (see `ask`) so it always reflects the
    // latest turns even if messages are sent in quick succession — reading the
    // `messages` closure here would drop turns during rapid re-renders.
    mutationFn: ({ history, message }: { history: AITeacherMessage[]; message: string }) =>
      askAITeacher({
        languageId: params.languageId,
        accentId: params.accentId,
        context: params.context,
        history,
        message,
      }),
    onSuccess: (data) => {
      commit([...messagesRef.current, { role: 'assistant', content: data.reply }]);
    },
    onError: (err) => {
      // Keep technical detail in logs only; the UI shows a friendly message.
      console.warn('useAITeacher: request failed', err);
    },
  });

  function ask(message: string) {
    const trimmed = message.trim();
    if (!trimmed || mutation.isPending) return;
    const history = messagesRef.current;
    commit([...history, { role: 'user', content: trimmed }]);
    mutation.mutate({ history, message: trimmed });
  }

  function reset() {
    commit([]);
    mutation.reset();
  }

  return {
    messages,
    ask,
    isPending: mutation.isPending,
    // Generic, friendly message — never surface raw error internals in the UI.
    error: mutation.isError
      ? "I couldn't reach your AI Teacher just now. Please check your connection and try again."
      : null,
    reset,
  };
}
