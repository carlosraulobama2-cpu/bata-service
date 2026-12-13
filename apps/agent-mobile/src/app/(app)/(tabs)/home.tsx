import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowDownToLine, ArrowUpFromLine, BarChart3, Bell, HandCoins, Info, ListOrdered, MessageCircle, Repeat, UserPlus, Users, Wallet, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../api/client';
import { endpoints } from '../../../api/endpoints';
import { ActionTile } from '../../../components/ActionTile';
import { Avatar } from '../../../components/Avatar';
import { useSettings } from '../../../state/settings';
import { Banner } from '../../../components/Banner';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorState, Skeleton } from '../../../components/States';
import { Text } from '../../../components/Text';
import { TransactionRow } from '../../../components/TransactionRow';
import { errorMessage } from '../../../features/errors';
import { usePushPermission } from '../../../features/push';
import { useOnboarding, verificationState } from '../../../features/verification';
import { useChats, useMe, useToday, useUnreadCount } from '../../../features/queries';
import { useTheme } from '../../../theme/ThemeProvider';
import { radius, space, tintBg, tints } from '../../../theme/tokens';
import { formatTime, money } from '../../../utils/format';

/** Same threshold as the server's default low-float notice (agent_low_float_alert_minor). */
const LOW_FLOAT = 100_000;

export default function Dashboard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const me = useMe();
  const today = useToday(me.data?.agent?.status === 'active');
  const unread = useUnreadCount().data?.unread_count ?? 0;
  const chats = useChats(me.data?.agent?.status === 'active');
  const unreadChats = chats.data?.unread_total ?? 0;
  const push = usePushPermission();
  const [infoOpen, setInfoOpen] = useState(false);

  const refreshing = me.isRefetching || today.isRefetching || chats.isRefetching;
  // The messages too: pulling down did not bring a customer's new message to the badge.
  const refresh = () => Promise.all([me.refetch(), ...(me.data?.agent?.status === 'active' ? [today.refetch(), chats.refetch()] : [])]);
  const offline = [me.error, today.error].some((e) => e instanceof ApiError && e.isNetwork);

  const agent = me.data?.agent;
  const user = me.data?.user;
  const hasPin = !!user?.has_pin;
  const canOperate = agent?.status === 'active' && hasPin;
  const firstName = user?.name.split(' ')[0] ?? '';
  const hideBalance = useSettings((st) => st.hideBalance);
  const [revealed, setRevealed] = useState(false);
  const hidden = hideBalance && !revealed;
  const cashNow = me.data?.cash ? (me.data.cash.expected ?? me.data.cash.declared) : null;
  const active = agent?.status === 'active';
  const quick = [
    { tint: tints.indigo, label: t('dashboard.actionTransfer'), Icon: Repeat, onPress: () => router.push('/transfer'), disabled: !canOperate || offline },
    { tint: tints.blue, label: t('dashboard.actionMovements'), Icon: ListOrdered, onPress: () => router.push('/movements'), disabled: !active },
    { tint: tints.amber, label: t('dashboard.actionRequestFloat'), Icon: HandCoins, onPress: () => router.push('/float-request'), disabled: !active || offline },
    { tint: tints.teal, label: t('dashboard.actionCustomers'), Icon: Users, onPress: () => router.push('/customers'), disabled: !active },
    { tint: tints.pink, label: t('openCustomer.action'), Icon: UserPlus, onPress: () => router.push('/customers/open'), disabled: !active || offline },
    { tint: tints.purple, label: t('dashboard.actionStats'), Icon: BarChart3, onPress: () => router.push('/stats'), disabled: !active },
    { tint: tints.green, label: t('dashboard.actionCash'), Icon: Wallet, onPress: () => router.push('/cash'), disabled: !active },
    { tint: tints.orange, label: t('dashboard.actionChats'), Icon: MessageCircle, onPress: () => router.push('/chats'), disabled: !active, badge: unreadChats }
  ];

  return (
    <Screen scroll edges={['top']} refreshing={refreshing} onRefresh={refresh} padded={false}>
      {/* Hero: who I am + what I can operate with */}
      <LinearGradient colors={[colors.hero, colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <Text variant="overline" style={{ color: colors.heroMuted }} numberOfLines={1}>
              {agent ? `${t('common.appName')} · ${agent.code}` : t('common.appName')}
            </Text>
            {user ? (
              <Text variant="headline" style={{ color: colors.heroText }} numberOfLines={1}>
                {t('dashboard.hello', { name: firstName })}
              </Text>
            ) : (
              <Skeleton width={180} height={22} style={{ opacity: 0.3 }} />
            )}
          </View>
          {user ? (
            <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel={t('settings.title')} hitSlop={8}>
              <Avatar name={user.name} version={user.avatar_version} size={40} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={t('notifications.bellLabel', { count: unread })}
            hitSlop={8}
            style={styles.bell}
            testID="home-bell"
          >
            <Bell size={24} color={colors.heroText} />
            {unread > 0 ? (
              <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.hero }]}>
                <Text variant="caption" style={styles.badgeText}>
                  {unread > 9 ? '9+' : unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <Pressable style={styles.balanceLabel} onPress={() => setInfoOpen(true)} accessibilityRole="button" accessibilityLabel={t('dashboard.balancesInfoTitle')}>
          <Text variant="label" style={{ color: colors.heroMuted }}>
            {t('dashboard.floatLabel')}
          </Text>
          <Info size={16} color={colors.heroMuted} />
        </Pressable>
        {me.data ? (
          <Pressable onPress={() => setRevealed(!revealed)} accessibilityRole="button" accessibilityLabel={hidden ? t('dashboard.showBalance') : money(me.data.float)}>
            <Text variant="display" numeric style={{ color: colors.heroText }} adjustsFontSizeToFit numberOfLines={1} accessibilityLiveRegion="polite">
              {hidden ? t('dashboard.hidden') : money(me.data.float)}
            </Text>
          </Pressable>
        ) : me.isLoading ? (
          <Skeleton width={220} height={40} style={{ opacity: 0.3 }} />
        ) : (
          <Text variant="display" style={{ color: colors.heroMuted }}>
            —
          </Text>
        )}
        <Text variant="caption" style={{ color: colors.heroMuted }}>
          {agent?.max_float ? t('dashboard.limitOf', { max: money(agent.max_float), level: t(`levels.${agent.level}`) }) : t('dashboard.floatCaption')}
          {me.data ? `  ·  ${t('common.updatedAt', { time: formatTime(me.data.as_of) })}` : ''}
        </Text>
        {agent?.status === 'active' ? (
          <View style={styles.heroStats}>
            <Pressable style={styles.heroStat} onPress={() => router.push('/cash')} accessibilityRole="button">
              <Text variant="caption" style={{ color: colors.heroMuted }}>
                {t('dashboard.cashLabel')}
              </Text>
              <Text variant="bodyStrong" numeric style={{ color: colors.heroText }}>
                {hidden ? t('dashboard.hidden') : cashNow !== null ? money(cashNow) : t('dashboard.cashUnknown')}
              </Text>
            </Pressable>
            <View style={styles.heroStat}>
              <Text variant="caption" style={{ color: colors.heroMuted }}>
                {t('dashboard.incomeToday')}
              </Text>
              <Text variant="bodyStrong" numeric style={{ color: colors.heroText }}>
                {hidden ? t('dashboard.hidden') : today.data ? money(today.data.totals.cash_in.volume) : '—'}
              </Text>
            </View>
            <View style={styles.heroStat}>
              <Text variant="caption" style={{ color: colors.heroMuted }}>
                {t('dashboard.withdrawalsToday')}
              </Text>
              <Text variant="bodyStrong" numeric style={{ color: colors.heroText }}>
                {hidden ? t('dashboard.hidden') : today.data ? money(today.data.totals.cash_out.volume) : '—'}
              </Text>
            </View>
          </View>
        ) : null}
      </LinearGradient>

      <View style={styles.body}>
        {/* Primary actions: always visible, big, two taps from any operation */}
        <View style={styles.actions}>
          <View style={styles.actionRow}>
            <ActionTile label={t('dashboard.actionDeposit')} Icon={ArrowDownToLine} onPress={() => router.push('/cash-in')} disabled={!canOperate || offline} emphasis />
            <ActionTile label={t('dashboard.actionWithdraw')} Icon={ArrowUpFromLine} onPress={() => router.push('/cash-out')} disabled={!canOperate || offline} emphasis />
          </View>
          <View style={styles.quickGrid}>
            {quick.map((q) => (
              <QuickAction key={q.label} label={q.label} Icon={q.Icon} onPress={q.onPress} disabled={q.disabled} tint={q.tint} badge={'badge' in q ? q.badge : 0} />
            ))}
          </View>
        </View>

        {offline ? <Banner tone="offline">{t('common.offline')}</Banner> : null}
        {/* «Sin efectivo»: one tap and customers see this agent in red, so nobody walks here for a withdrawal it cannot pay. */}
        {active && agent ? <NoCashCard noCash={agent.no_cash} since={agent.no_cash_since} disabled={offline} /> : null}
        {active && unreadChats > 0 ? (
          <Banner tone="info" onPress={() => router.push('/chats')} action={t('chats.open')}>
            {t('chats.banner', { count: unreadChats })}
          </Banner>
        ) : null}
        <AgentStateBanner />
        {agent?.status === 'active' && user && !hasPin ? (
          <Banner tone="warning" onPress={() => router.push('/security/pin')} action={t('pinChange.createAction')}>
            {t('dashboard.pinMissing')}
          </Banner>
        ) : null}
        {push.status === 'undetermined' && canOperate ? (
          <Banner tone="info" onPress={() => void push.enable()} action={t('notifications.enableAction')}>
            {t('notifications.enableBanner')}
          </Banner>
        ) : null}
        {canOperate && me.data && me.data.float < LOW_FLOAT ? <Banner tone="warning">{t('dashboard.lowFloat')}</Banner> : null}

        {/* Today at a glance: numbers, not charts. Only once the agent can operate. */}
        {agent?.status === 'active' ? (
          <>
            <Card>
              <Text variant="overline" color="textMuted" style={styles.cardTitle}>
                {t('dashboard.today')}
              </Text>
              {today.data ? (
                <View style={styles.grid}>
                  <Stat label={t('dashboard.cashIn')} value={hidden ? t('dashboard.hidden') : money(today.data.totals.cash_in.volume)} />
                  <Stat label={t('dashboard.cashOut')} value={hidden ? t('dashboard.hidden') : money(today.data.totals.cash_out.volume)} />
                  <Stat label={t('dashboard.netCash')} value={hidden ? t('dashboard.hidden') : money(today.data.totals.cash_in.volume - today.data.totals.cash_out.volume)} />
                  <Stat label={t('dashboard.commissions')} value={hidden ? t('dashboard.hidden') : money(today.data.totals.commission)} accent />
                </View>
              ) : today.error && !offline ? (
                <ErrorState error={today.error} onRetry={() => today.refetch()} />
              ) : (
                <View style={styles.grid}>
                  {[0, 1, 2, 3].map((i) => (
                    <View key={i} style={styles.stat}>
                      <Skeleton width={70} height={12} />
                      <Skeleton width={110} height={20} />
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card padded={false}>
              <View style={styles.sectionHeader}>
                <Text variant="overline" color="textMuted">
                  {t('dashboard.recent')}
                </Text>
                <Pressable onPress={() => router.push('/operations')} hitSlop={12} accessibilityRole="link">
                  <Text variant="label" color="primary">
                    {t('common.seeAll')}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.list}>
                {today.data?.data.length === 0 ? <EmptyState message={t('dashboard.noOperations')} /> : null}
                {today.data?.data.map((tx) => <TransactionRow key={tx.id} tx={tx} onPress={() => router.push(`/transaction/${tx.id}`)} />)}
                {!today.data && today.isLoading
                  ? [0, 1, 2].map((i) => (
                      <View key={i} style={styles.skeletonRow}>
                        <Skeleton width={40} height={40} style={{ borderRadius: 20 }} />
                        <View style={{ flex: 1, gap: 6 }}>
                          <Skeleton width="50%" />
                          <Skeleton width="30%" height={12} />
                        </View>
                      </View>
                    ))
                  : null}
              </View>
            </Card>
          </>
        ) : null}
      </View>

      <Modal visible={infoOpen} transparent animationType="fade" onRequestClose={() => setInfoOpen(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <Card floating style={styles.modalCard}>
            <Text variant="headline">{t('dashboard.balancesInfoTitle')}</Text>
            <Text variant="body">{t('dashboard.balancesInfoFloat')}</Text>
            <Text variant="body">{t('dashboard.balancesInfoCommissions')}</Text>
            <Text variant="body">{t('dashboard.balancesInfoCash')}</Text>
            <Button label={t('common.done')} onPress={() => setInfoOpen(false)} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

/** A pending application: what the reinforced verification still needs, and whose turn it is. */
function VerificationBanner({ code }: { code: string }) {
  const { t } = useTranslation();
  const state = verificationState(useOnboarding().data);
  const open = () => router.push('/verification');
  if (!state) return <Banner tone="info">{t('apply.pending', { code })}</Banner>;
  if (state.rejected) {
    return (
      <Banner tone="warning" onPress={open} action={t('verification.open')}>
        {t('verification.bannerRejected')}
      </Banner>
    );
  }
  if (state.missing > 0) {
    return (
      <Banner tone="info" onPress={open} action={t('verification.open')}>
        {t('verification.banner', { missing: state.missing })}
      </Banner>
    );
  }
  return (
    <Banner tone="info" onPress={open} action={t('verification.open')}>
      {t('verification.bannerReview')}
    </Banner>
  );
}

/** Why the agent cannot operate yet (no application, under review, rejected, suspended). */
function AgentStateBanner() {
  const { t } = useTranslation();
  const me = useMe();
  if (!me.data) return null;
  const agent = me.data.agent;
  if (!agent) {
    return (
      <Banner tone="info" onPress={() => router.push('/apply')} action={t('apply.action')}>
        {t('apply.notAnAgent')}
      </Banner>
    );
  }
  if (agent.status === 'pending') return <VerificationBanner code={agent.code} />;
  if (agent.status === 'rejected') {
    return (
      <Banner tone="warning" onPress={() => router.push('/apply')} action={t('apply.again')}>
        {agent.status_note ? `${t('apply.rejected')} ${agent.status_note}` : t('apply.rejected')}
      </Banner>
    );
  }
  if (agent.status === 'suspended') {
    return (
      <Banner tone="danger" onPress={() => router.push('/help')} action={t('support.contact')}>
        {t('errors.agent_not_active')}
      </Banner>
    );
  }
  return null;
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="headline" numeric color={accent ? 'success' : 'text'} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

/** «Efectivo para retiros»: the agent marks that it has no cash; customers see it in red until it is turned off or the day ends. */
function NoCashCard({ noCash, since, disabled }: { noCash: boolean; since: string | null; disabled?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = async () => {
    if (!noCash) {
      const sure =
        Platform.OS === 'web'
          ? window.confirm(t('noCash.confirm'))
          : await new Promise<boolean>((resolve) =>
              Alert.alert(t('noCash.markEmpty'), t('noCash.confirm'), [
                { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
                { text: t('noCash.markEmpty'), onPress: () => resolve(true) }
              ])
            );
      if (!sure) return;
    }
    setBusy(true);
    setError(null);
    try {
      await endpoints.setNoCash(!noCash);
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={noCash ? { backgroundColor: colors.dangerSoft, borderColor: colors.danger, borderWidth: 1 } : undefined}>
      <View style={styles.noCash}>
        <Text variant="overline" color={noCash ? 'danger' : 'textMuted'}>
          {t('noCash.title')}
        </Text>
        <Text variant="body" color={noCash ? 'danger' : 'text'}>
          {noCash ? (since ? t('noCash.on', { time: formatTime(since) }) : t('noCash.onNow')) : t('noCash.haveCash')}
        </Text>
        {noCash ? (
          <Text variant="caption" color="textMuted">
            {t('noCash.hint')}
          </Text>
        ) : null}
        <Button
          label={noCash ? t('noCash.markFull') : t('noCash.markEmpty')}
          variant={noCash ? 'primary' : 'danger'}
          onPress={() => void toggle()}
          loading={busy}
          disabled={disabled}
          testID="home-no-cash"
        />
        {error ? <Banner tone="danger">{error}</Banner> : null}
      </View>
    </Card>
  );
}

function QuickAction({ label, Icon, onPress, disabled, tint, badge = 0 }: { label: string; Icon: LucideIcon; onPress: () => void; disabled?: boolean; tint: string; badge?: number }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quick, { backgroundColor: colors.surfaceAlt, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      <View style={[styles.quickIcon, { backgroundColor: tintBg(tint) }]}>
        <Icon size={21} color={tint} strokeWidth={1.8} />
        {badge > 0 ? (
          <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.surfaceAlt }]}>
            <Text variant="caption" style={styles.badgeText}>
              {badge > 9 ? '9+' : badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="label" align="center" numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heroStats: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  heroStat: { flex: 1, gap: 2, padding: space.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.12)' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  quick: { width: '31.5%', minHeight: 96, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.sm },
  quickIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  hero: {
    marginHorizontal: space.lg, marginTop: space.md, paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xl, gap: space.xs, borderRadius: radius.card,
    shadowColor: '#4A2040', shadowOpacity: 0.28, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: space.sm },
  badge: { position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  badgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 12, fontWeight: '700' },
  balanceLabel: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', minHeight: 32 },
  body: { paddingHorizontal: space.lg, marginTop: space.xl, gap: space.lg, paddingBottom: space.xxl },
  actions: { gap: space.sm },
  actionRow: { flexDirection: 'row', gap: space.sm },
  cardTitle: { marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  stat: { width: '50%', gap: 4, paddingRight: space.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xs },
  list: { paddingHorizontal: space.sm, paddingBottom: space.sm },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: space.xl },
  modalCard: { gap: space.md },
  noCash: { gap: space.sm }
});
