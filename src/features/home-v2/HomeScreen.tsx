import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../components/LogSymptomButton';
import { DailyVitals, Symptom, VisitSummary, latestVitals, listSymptoms, listVisits, symptomTitle } from '../../lib/api';
import { addDays, dayKey, timeLabel } from '../../lib/dates';
import { BodyMap } from '../symptoms/BodyMap';
import { colors, fonts, radius, TAB_BAR_CLEARANCE } from '../../theme';

const USER_NAME = 'Stiven';
const WEEK_LENGTH = 7;
const HERO_MAP = 110;
const ROW_MAP = 34;
const RECENT_COUNT = 3;
const SECONDS_PER_HOUR = 3600;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const GLASS = isLiquidGlassAvailable();

type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href };

const ACTIONS: Action[] = [
  { icon: 'add', label: 'Log', href: '/log' },
  { icon: 'mic', label: 'Record visit', href: { pathname: '/log', params: { mode: 'visit' } } },
  { icon: 'chatbubble-ellipses', label: 'Ask', href: '/chat' },
  { icon: 'share-outline', label: 'Export', href: '/settings/export' },
];

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function sleepLabel(seconds: number | null): string {
  if (seconds === null) return '–';
  return `${Math.floor(seconds / SECONDS_PER_HOUR)}h ${Math.round((seconds % SECONDS_PER_HOUR) / 60)}m`;
}

function bodyText(symptom: Symptom): string {
  return [symptom.structured?.bodyArea, symptom.structured?.symptom, symptom.text].filter(Boolean).join(' ');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Darker pink for busier days; an empty day keeps only an outline.
function dayStyle(count: number) {
  if (count === 0) return styles.dayEmpty;
  if (count === 1) return styles.dayLight;
  if (count === 2) return styles.dayMedium;
  return styles.dayHeavy;
}

function QuickAction({ action }: { action: Action }) {
  return (
    <Pressable
      style={styles.action}
      accessibilityLabel={action.label}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push(action.href);
      }}
    >
      <GlassView isInteractive glassEffectStyle="regular" style={[styles.actionDisc, !GLASS && styles.actionFallback]}>
        <Ionicons name={action.icon} size={22} color={colors.text} />
      </GlassView>
      <Text style={styles.actionLabel}>{action.label}</Text>
    </Pressable>
  );
}

function Card({ title, onMore, children }: { title: string; onMore?: () => void; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Pressable style={styles.cardHeader} disabled={!onMore} onPress={onMore}>
        <Text style={styles.cardTitle}>{title}</Text>
        {onMore ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
      </Pressable>
      {children}
    </View>
  );
}

function Stat({ icon, value, label }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Ionicons name={icon} size={18} color={colors.accentStrong} />
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [visits, setVisits] = useState<VisitSummary[]>([]);
  const [vitals, setVitals] = useState<DailyVitals | null>(null);

  useFocusEffect(
    useCallback(() => {
      listSymptoms().then((result) => result.ok && setSymptoms(result.data));
      listVisits().then((result) => result.ok && setVisits(result.data));
      latestVitals().then((result) => setVitals(result.ok ? result.data : null));
    }, []),
  );

  const now = new Date();
  const todayKey = dayKey(now);
  const week = useMemo(() => Array.from({ length: WEEK_LENGTH }, (_, index) => addDays(new Date(), index - WEEK_LENGTH + 1)), []);
  const countByDay = useMemo(() => {
    const counts = new Map<string, number>();
    for (const symptom of symptoms) {
      const key = dayKey(new Date(symptom.at));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [symptoms]);

  const today = symptoms.filter((symptom) => dayKey(new Date(symptom.at)) === todayKey);
  const weekTotal = week.reduce((sum, day) => sum + (countByDay.get(dayKey(day)) ?? 0), 0);
  const recent = symptoms.slice(0, RECENT_COUNT);
  const lastVisit = visits[0];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 140 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          {/* Same position and font as the Chat title so tabs line up. */}
          <View style={styles.header}>
            <Text style={styles.title}>Home</Text>
            <Text style={styles.greeting}>{greeting(now)}, {USER_NAME}</Text>
          </View>

          <View style={styles.heroBody}>
            <View style={[styles.halo, styles.haloOuter]}>
              <View style={[styles.halo, styles.haloMiddle]}>
                <View style={[styles.halo, styles.haloInner]}>
                  <BodyMap texts={today.map(bodyText)} size={HERO_MAP} />
                </View>
              </View>
            </View>
            <Text style={styles.heroStat}>
              <Text style={styles.heroStatBold}>{today.length} {today.length === 1 ? 'symptom' : 'symptoms'}</Text>
              <Text style={styles.heroStatMuted}> today</Text>
            </Text>
          </View>

          <View style={styles.actions}>
            {ACTIONS.map((action) => (
              <QuickAction key={action.label} action={action} />
            ))}
          </View>
        </View>

        <View style={styles.cards}>
          <Card title={`This week · ${weekTotal}`} onMore={() => router.push('/symptoms')}>
            <View style={styles.week}>
              {week.map((day) => {
                const key = dayKey(day);
                return (
                  <Pressable key={key} style={styles.weekDay} onPress={() => router.push({ pathname: '/symptoms', params: { day: key } })}>
                    <Text style={[styles.weekLetter, key === todayKey && styles.weekLetterToday]}>{WEEKDAY_LETTERS[day.getDay()]}</Text>
                    <View style={[styles.dayDot, dayStyle(countByDay.get(key) ?? 0)]} />
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {vitals ? (
            <View style={styles.tiles}>
              <Stat icon="footsteps" value={vitals.steps?.toLocaleString('en-US') ?? '–'} label="Steps" />
              <Stat icon="heart" value={vitals.restingHeartRate ? `${vitals.restingHeartRate}` : '–'} label="Resting HR" />
              <Stat icon="moon" value={sleepLabel(vitals.sleepSeconds)} label="Sleep" />
            </View>
          ) : null}

          {lastVisit ? (
            <Pressable style={styles.card} onPress={() => router.push(`/visit/${lastVisit.id}`)}>
              <View style={styles.row}>
                <View style={styles.rowIcon}>
                  <MaterialCommunityIcons name="stethoscope" size={20} color={colors.text} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{lastVisit.title}</Text>
                  <Text style={styles.rowMeta}>
                    Last visit · {new Date(lastVisit.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </Pressable>
          ) : null}

          {recent.length ? (
            <Card title="Recent" onMore={() => router.push('/symptoms')}>
              {recent.map((symptom, index) => (
                <Pressable
                  key={symptom.id}
                  style={[styles.row, index > 0 && styles.rowDivider]}
                  onPress={() => router.push(`/symptom/${symptom.id}`)}
                >
                  <View style={styles.rowIcon}>
                    <BodyMap text={bodyText(symptom)} size={ROW_MAP} />
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{capitalize(symptomTitle(symptom))}</Text>
                    <Text style={styles.rowMeta}>{timeLabel(symptom.at)}</Text>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.fab, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}>
        <LogSymptomButton onPress={() => router.push('/log')} />
      </View>
    </View>
  );
}

const ACTION_SIZE = 52;
const DOT = 30;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  hero: { paddingBottom: 28, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20 },
  title: { fontSize: 40, fontFamily: fonts.display, color: colors.text },
  greeting: { fontSize: 15, fontWeight: '500', color: colors.textMuted },
  heroBody: { alignItems: 'center', marginTop: 16 },
  halo: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  haloOuter: { width: 230, height: 230, backgroundColor: colors.accentSoft, opacity: 1 },
  haloMiddle: { width: 186, height: 186, backgroundColor: '#FDD3FD' },
  haloInner: { width: 146, height: 146, backgroundColor: colors.accent },
  heroStat: { fontSize: 17, marginTop: 12 },
  heroStatBold: { fontWeight: '700', color: colors.text },
  heroStatMuted: { color: colors.textMuted },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, paddingHorizontal: 20 },
  action: { alignItems: 'center', gap: 6, width: 80 },
  actionDisc: { width: ACTION_SIZE, height: ACTION_SIZE, borderRadius: ACTION_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  actionFallback: { backgroundColor: 'rgba(255,255,255,0.7)' },
  actionLabel: { fontSize: 13, fontWeight: '500', color: colors.text },
  cards: { paddingHorizontal: 16, gap: 12 },
  card: { backgroundColor: colors.background, borderRadius: 20, padding: 16, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 6 },
  weekLetter: { fontSize: 12, color: colors.textMuted },
  weekLetterToday: { color: colors.text, fontWeight: '700' },
  dayDot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  dayEmpty: { borderWidth: 1, borderColor: colors.border },
  dayLight: { backgroundColor: colors.accentSoft },
  dayMedium: { backgroundColor: colors.accent },
  dayHeavy: { backgroundColor: colors.accentStrong },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, backgroundColor: colors.background, borderRadius: 20, padding: 14, gap: 4 },
  tileValue: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 6 },
  tileLabel: { fontSize: 12, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  rowMeta: { fontSize: 13, color: colors.textMuted },
  fab: { position: 'absolute', right: 20 },
});
