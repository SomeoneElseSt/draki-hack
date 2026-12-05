import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../components/LogSymptomButton';
import { DailyVitals, Symptom, latestVitals, listSymptoms, symptomTitle } from '../../lib/api';
import { addDays, dayKey } from '../../lib/dates';
import { BodyMap } from '../symptoms/BodyMap';
import { colors, fonts, TAB_BAR_CLEARANCE } from '../../theme';

const USER_NAME = 'Stiven';
const WEEK_LENGTH = 7;
const MAP_SIZE = 96;
const SECONDS_PER_HOUR = 3600;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function sleepLabel(seconds: number | null): string {
  if (seconds === null) return 'No data';
  return `${Math.floor(seconds / SECONDS_PER_HOUR)}h ${Math.round((seconds % SECONDS_PER_HOUR) / 60)}m`;
}

// Darker pink for busier days; an empty day keeps only an outline.
function dayStyle(count: number) {
  if (count === 0) return styles.dayEmpty;
  if (count === 1) return styles.dayLight;
  if (count === 2) return styles.dayMedium;
  return styles.dayHeavy;
}

function bodyText(symptom: Symptom): string {
  return [symptom.structured?.bodyArea, symptom.structured?.symptom, symptom.text].filter(Boolean).join(' ');
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [vitals, setVitals] = useState<DailyVitals | null>(null);

  useFocusEffect(
    useCallback(() => {
      listSymptoms().then((result) => result.ok && setSymptoms(result.data));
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

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.greeting}>{greeting(now)}, {USER_NAME}</Text>
        <Text style={styles.date}>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>

        <View style={styles.today}>
          <View style={styles.map}>
            <BodyMap texts={today.map(bodyText)} size={MAP_SIZE} />
          </View>
          <View style={styles.todayText}>
            <Text style={styles.todayCount}>
              {today.length === 0 ? 'Nothing logged today' : `${today.length} ${today.length === 1 ? 'symptom' : 'symptoms'} today`}
            </Text>
            {today.slice(0, 3).map((symptom) => (
              <Text key={symptom.id} style={styles.todayItem} numberOfLines={1}>
                {symptomTitle(symptom).charAt(0).toUpperCase() + symptomTitle(symptom).slice(1)}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>This week</Text>
          <View style={styles.week}>
            {week.map((day) => {
              const key = dayKey(day);
              return (
                <Pressable
                  key={key}
                  style={styles.weekDay}
                  onPress={() => {
                    Haptics.selectionAsync();
                    router.push({ pathname: '/symptoms', params: { day: key } });
                  }}
                >
                  <Text style={[styles.weekLetter, key === todayKey && styles.weekLetterToday]}>{WEEKDAY_LETTERS[day.getDay()]}</Text>
                  <View style={[styles.dayDot, dayStyle(countByDay.get(key) ?? 0)]} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {vitals ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Body</Text>
            <View style={styles.stats}>
              <View>
                <Text style={styles.statValue}>{vitals.steps?.toLocaleString('en-US') ?? 'No data'}</Text>
                <Text style={styles.statLabel}>Steps</Text>
              </View>
              <View>
                <Text style={styles.statValue}>{vitals.restingHeartRate ?? 'No data'}</Text>
                <Text style={styles.statLabel}>Resting HR</Text>
              </View>
              <View>
                <Text style={styles.statValue}>{sleepLabel(vitals.sleepSeconds)}</Text>
                <Text style={styles.statLabel}>Sleep</Text>
              </View>
            </View>
          </View>
        ) : null}

      </ScrollView>

      <View style={[styles.fab, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}>
        <LogSymptomButton onPress={() => router.push('/log')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 200 },
  greeting: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text },
  date: { fontSize: 16, color: colors.textMuted, marginTop: 4 },
  today: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 28 },
  map: { width: MAP_SIZE + 12, height: MAP_SIZE + 24, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  todayText: { flex: 1, gap: 4 },
  todayCount: { fontSize: 24, lineHeight: 28, fontFamily: fonts.displayBold, color: colors.text, marginBottom: 2 },
  todayItem: { fontSize: 15, color: colors.textMuted },
  section: { marginTop: 36, gap: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  weekLetter: { fontSize: 13, color: colors.textMuted },
  weekLetterToday: { color: colors.text, fontWeight: '700' },
  dayDot: { width: 30, height: 30, borderRadius: 15 },
  dayEmpty: { borderWidth: 1, borderColor: colors.border },
  dayLight: { backgroundColor: colors.accentSoft },
  dayMedium: { backgroundColor: colors.accent },
  dayHeavy: { backgroundColor: colors.accentStrong },
  stats: { flexDirection: 'row', gap: 32 },
  statValue: { fontSize: 24, fontFamily: fonts.displayBold, color: colors.text },
  statLabel: { fontSize: 13, color: colors.textMuted },
  fab: { position: 'absolute', right: 20 },
});
