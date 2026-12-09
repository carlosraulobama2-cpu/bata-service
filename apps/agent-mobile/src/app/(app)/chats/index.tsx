import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../../../components/Avatar';
import { Header } from '../../../components/Header';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorState, Skeleton } from '../../../components/States';
import { Text } from '../../../components/Text';
import { useChats } from '../../../features/queries';
import { useTheme } from '../../../theme/ThemeProvider';
import { radius, space } from '../../../theme/tokens';
import { formatRelative } from '../../../utils/format';

/** Customers who wrote from the Velynt app («¿tienes efectivo?»), newest first, with the unread ones marked. */
export default function ChatsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const q = useChats();
  const chats = q.data?.chats ?? [];

  return (
    <Screen header={<Header title={t('chats.title')} />} padded={false}>
      <FlatList
        data={chats}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.primary} />}
        ListHeaderComponent={
          <Text variant="caption" color="textMuted" style={styles.intro}>
            {t('chats.intro')}
          </Text>
        }
        ListEmptyComponent={
          q.isLoading ? (
            <View style={{ gap: space.md }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={64} />
              ))}
            </View>
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : (
            <EmptyState message={t('chats.empty')} />
          )
        }
        renderItem={({ item }) => {
          const unread = item.unread ?? 0;
          const last = item.last_message;
          return (
            <Pressable
              onPress={() => router.push(`/chats/${item.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${item.customer.name}. ${unread ? t('chats.unread', { count: unread }) : ''} ${last?.body ?? ''}`}
              style={({ pressed }) => [styles.item, { backgroundColor: unread ? colors.primarySoft : colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
              testID={`chat-${item.id}`}
            >
              <Avatar name={item.customer.name} size={40} />
              <View style={styles.texts}>
                <View style={styles.titleRow}>
                  <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                    {item.customer.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {formatRelative(item.last_message_at, t)}
                  </Text>
                </View>
                {last ? (
                  <Text variant="caption" color={unread ? 'text' : 'textMuted'} numberOfLines={2}>
                    {last.from === 'agent' ? `${t('chats.you')}: ` : ''}
                    {last.body}
                  </Text>
                ) : null}
                {item.blocked ? (
                  <Text variant="caption" color="danger">
                    {t('chats.blocked')}
                  </Text>
                ) : null}
              </View>
              {unread ? (
                <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                  <Text variant="caption" style={{ color: colors.onPrimary, fontWeight: '700' }}>
                    {unread > 9 ? '9+' : unread}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm, flexGrow: 1 },
  intro: { marginBottom: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 64 },
  texts: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }
});
