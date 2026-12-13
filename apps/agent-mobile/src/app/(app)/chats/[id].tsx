import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Send, ShieldCheck } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { endpoints } from '../../../api/endpoints';
import type { ChatConversation } from '../../../api/types';
import { Banner } from '../../../components/Banner';
import { Header } from '../../../components/Header';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Text } from '../../../components/Text';
import { errorMessage } from '../../../features/errors';
import { useChat } from '../../../features/queries';
import { useTheme } from '../../../theme/ThemeProvider';
import { radius, space } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';

const QUICK_ANSWERS = ['chats.quickYes', 'chats.quickNo', 'chats.quickLater'] as const;

async function confirm(title: string, message: string, ok: string, cancel: string): Promise<boolean> {
  if (Platform.OS === 'web') return window.confirm(message);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) }
    ])
  );
}

/** One customer's conversation: their questions, quick answers («Sí, tengo efectivo») and a box to write. */
export default function ChatScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useChat(String(id));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const data = q.data;

  // Opening it marked the messages read: the badges on the list and on the home screen go down. Keyed on the last message
  // (the server sends the latest 200, so the count stops changing in a long conversation).
  const lastMessageId = data?.messages.at(-1)?.id;
  useEffect(() => {
    if (data) void qc.invalidateQueries({ queryKey: ['chats'] });
  }, [lastMessageId, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = async (next: ChatConversation) => {
    // A refresh that left before this answer would bring back the conversation without the new message.
    await qc.cancelQueries({ queryKey: ['chat', String(id)] });
    qc.setQueryData(['chat', String(id)], next);
    void qc.invalidateQueries({ queryKey: ['chats'] });
  };

  /** `fromBox`: the message is what the agent typed (a quick answer leaves what is typed in the box). */
  const send = async (message: string, fromBox: boolean) => {
    if (!message.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await update(await endpoints.sendChat(String(id), message.trim()));
      if (fromBox) setText('');
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const toggleBlock = async () => {
    if (!data || busy) return;
    const blocking = !data.chat.blocked;
    if (blocking && !(await confirm(t('chats.block'), t('chats.blockConfirm'), t('chats.block'), t('common.cancel')))) return;
    setBusy(true);
    setError(null);
    try {
      await update(await endpoints.blockChat(String(id), blocking));
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <Header
          title={data?.chat.customer.name ?? t('chats.title')}
          trailing={
            data ? (
              <Pressable onPress={() => void toggleBlock()} disabled={busy} accessibilityRole="button" hitSlop={10} testID="chat-block">
                <Text variant="label" color={data.chat.blocked ? 'primary' : 'danger'}>
                  {data.chat.blocked ? t('chats.unblock') : t('chats.block')}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
      }
      padded={false}
    >
      {/* Screen already keeps the box above the keyboard: a second one here added the keyboard's height twice on iPhones. */}
      <View style={styles.fill}>
        <ScrollView ref={scroll} contentContainerStyle={styles.scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {q.isLoading ? (
            <View style={{ gap: space.md }}>
              <Skeleton height={56} />
              <Skeleton height={56} />
            </View>
          ) : q.error && !data ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : null}

          {data ? (
            <View style={[styles.notice, { backgroundColor: colors.surfaceAlt }]}>
              <ShieldCheck size={16} color={colors.textMuted} />
              <Text variant="caption" color="textMuted" style={styles.fill}>
                {t('chats.safety')}
              </Text>
            </View>
          ) : null}
          {data?.chat.blocked ? <Banner tone="warning">{t('chats.blocked')}</Banner> : null}

          {data?.messages.map((m) => (
            <View key={m.id} style={[styles.bubble, m.from === 'agent' ? [styles.mine, { backgroundColor: colors.primarySoft }] : [styles.theirs, { backgroundColor: colors.surfaceAlt }]]}>
              <Text variant="caption" color="textMuted">
                {m.from === 'agent' ? t('chats.you') : data.chat.customer.name} · {formatDateTime(m.created_at)}
              </Text>
              <Text variant="body">{m.body}</Text>
            </View>
          ))}

          {data ? (
            <View style={styles.quickRow}>
              {QUICK_ANSWERS.map((key) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void send(t(key), false)}
                  style={({ pressed }) => [styles.quick, { borderColor: colors.border, backgroundColor: colors.surface, opacity: busy ? 0.5 : pressed ? 0.8 : 1 }]}
                  testID={`chat-${key}`}
                >
                  <Text variant="label">{t(key)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {error ? <Banner tone="danger">{error}</Banner> : null}
        </ScrollView>

        {data ? (
          <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
            <TextInput
              testID="chat-input"
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
              value={text}
              onChangeText={setText}
              maxLength={1000}
              multiline
              placeholder={t('chats.placeholder')}
              placeholderTextColor={colors.textMuted}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chats.send')}
              testID="chat-send"
              disabled={!text.trim() || busy}
              onPress={() => void send(text, true)}
              style={[styles.send, { backgroundColor: colors.primary, opacity: !text.trim() || busy ? 0.5 : 1 }]}
            >
              {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Send size={18} color={colors.onPrimary} />}
            </Pressable>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { padding: space.lg, gap: space.sm, flexGrow: 1 },
  notice: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderRadius: radius.lg },
  bubble: { borderRadius: radius.lg, padding: space.md, maxWidth: '85%', gap: 4 },
  mine: { alignSelf: 'flex-end' },
  theirs: { alignSelf: 'flex-start' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  quick: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 100, borderWidth: 1 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, borderTopWidth: 1 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }
});
