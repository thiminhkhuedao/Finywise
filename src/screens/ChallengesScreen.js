import React from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAppState, today } from '../state';
import { evaluateChallenge } from '../logic';
import { Card, SectionTitle, Button, TipBox } from '../components/UI';
import { colors, spacing, radius } from '../theme';

// kind : comment le défi est vérifié (voir evaluateChallenge dans src/logic.js)
const CHALLENGES = [
  { id:'nospend3', kind:'nospend',  nameKey:'challenges.items.nospend3.name', descKey:'challenges.items.nospend3.desc', rewardKey:'challenges.items.nospend3.reward', days:3 },
  { id:'weekend',  kind:'nospend',  nameKey:'challenges.items.weekend.name',  descKey:'challenges.items.weekend.desc',  rewardKey:'challenges.items.weekend.reward',  days:2 },
  { id:'cook5',    kind:'time',     nameKey:'challenges.items.cook5.name',    descKey:'challenges.items.cook5.desc',    rewardKey:'challenges.items.cook5.reward',    days:5 },
  { id:'save10',   kind:'income90', nameKey:'challenges.items.save10.name',   descKey:'challenges.items.save10.desc',   rewardKey:'challenges.items.save10.reward',   days:30 },
  { id:'budget30', kind:'budget',   nameKey:'challenges.items.budget30.name', descKey:'challenges.items.budget30.desc', rewardKey:'challenges.items.budget30.reward', days:30 },
];

export default function ChallengesScreen({ navigation }) {
  const { state, dispatch } = useAppState();
  const { t } = useTranslation();

  const streak = state.streak || { current: 0 };
  const activeChallenge = state.activeChallenge
    ? CHALLENGES.find(c => c.id === state.activeChallenge)
    : null;

  // Progression calculée à partir des vraies transactions depuis le début du défi.
  const evaluation = activeChallenge && state.challengeStartDate
    ? evaluateChallenge(activeChallenge, {
        startDate: state.challengeStartDate,
        todayStr: today(),
        transactions: state.transactions,
        income: state.profile.monthlyIncome || 0,
        budgets: state.budgets,
      })
    : { daysIn: 0, progress: 0, failed: false, done: false };

  const { daysIn, progress, failed, done } = evaluation;

  const daysLeft = activeChallenge
    ? Math.max(0, activeChallenge.days - daysIn)
    : 0;

  const startChallenge = (id) => {
    dispatch({
      type: 'START_CHALLENGE',
      payload: { id, date: today() }
    });
  };

  const abandonChallenge = () => {
    Alert.alert(
  t('challenges.abandonTitle'),
  t('challenges.abandonMessage'),
  [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('challenges.abandon'),
          style: 'destructive',
          onPress: () => dispatch({ type: 'END_CHALLENGE' })
        }
      ]
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        <Text style={s.title}>{t('challenges.title')}</Text>
        <Text style={s.sub}>{t('challenges.subtitle')}</Text>

        {streak.current >= 1 ? (
          <View style={s.streakBanner}>
            <Text style={s.streakFire}></Text>
            <View>
              <Text style={s.streakLabel}>{t('challenges.streak.current')}</Text>

              <Text style={s.streakNum}>
                {streak.current}{' '}
                <Text style={s.streakUnit}>{t('challenges.streak.unit')}</Text>
              </Text>

              <Text style={s.streakTip}>{t('challenges.streak.tip')}</Text>
            </View>
          </View>
        ) : (
          <TipBox>{t('challenges.streak.firstTip')}</TipBox>
        )}

        {activeChallenge && (
          <>
            <SectionTitle>{t('challenges.activeTitle')}</SectionTitle>

            <Card style={s.activeCard}>
              <View style={s.challengeHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.challengeName}>{t(activeChallenge.nameKey)}</Text>
                  <Text style={s.challengeDesc}>{t(activeChallenge.descKey)}</Text>
                </View>

                <View style={{ alignItems: 'center' }}>
                  <Text style={s.daysLeft}>{daysLeft}</Text>
                  <Text style={s.daysLeftLabel}>{t('challenges.daysLeft')}</Text>
                </View>
              </View>

              <View style={s.progressWrap}>
                <View style={[s.progressBar, { width: `${progress}%` }]} />
              </View>

              <View style={{ flexDirection:'row', justifyContent:'space-between', marginTop:6 }}>
                <Text style={s.progressLabel}>
                  {t('challenges.dayProgress', { daysIn, total: activeChallenge.days})}
                </Text>
              </View>

              {failed ? (
                <View style={s.completeBox}>
                  <Text style={s.completeText}>{t('challenges.failed')}</Text>

                  <Button
                    label={t('challenges.startNew')}
                    variant="secondary"
                    style={{ marginTop: 10 }}
                    onPress={() => dispatch({ type:'END_CHALLENGE' })}
                  />
                </View>
              ) : done ? (
                <View style={s.completeBox}>
                  <Text style={{ fontSize: 32 }}></Text>
                  <Text style={s.completeText}>
                    {t('challenges.completed', { reward: t(activeChallenge.rewardKey) })}
                  </Text>

                  <Button
                    label={t('challenges.startNew')}
                    variant="secondary"
                    style={{ marginTop: 10 }}
                    onPress={() => dispatch({ type:'END_CHALLENGE' })}
                  />
                </View>
              ) : (
                <Button
                  label={t('challenges.abandon')}
                  variant="danger"
                  size="sm"
                  style={{ marginTop:10, alignSelf:'flex-start' }}
                  onPress={abandonChallenge}
                />
              )}
            </Card>
          </>
        )}

        <SectionTitle>
          {activeChallenge
            ? t('challenges.lockedTitle')
            : t('challenges.availableTitle')}
        </SectionTitle>

        {CHALLENGES.filter(c => c.id !== state.activeChallenge).map(c => (
          <Card key={c.id} style={s.challengeCard}>
            <View style={s.challengeHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.challengeName}>
                  {t(c.nameKey)}
                </Text>
                <Text style={s.challengeDesc}>
                  {t(c.descKey)}
                </Text>
                <Text style={s.challengeMeta}>
                  {t('challenges.meta', { days: c.days })} · {t('challenges.reward', { reward: t(c.rewardKey) })}
                </Text>
              </View>

              {!activeChallenge ? (
                <Button
                  label={t('common.start')}
                  variant="primary"
                  size="sm"
                  onPress={() => startChallenge(c.id)}
                />
              ) : (
                <Text style={{ fontSize:16 }}> {t('common.locked')}</Text>
              )}
            </View>
          </Card>
        ))}

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex:1, backgroundColor:colors.bg },
  scroll: { padding:spacing.xl, paddingBottom:40 },
  title: { fontSize:22, fontWeight:'700', color:colors.text, marginBottom:4 },
  sub: { fontSize:13, color:colors.muted, marginBottom:20, lineHeight:20 },
  streakBanner: { backgroundColor:'rgba(124,106,247,0.12)', borderWidth:1, borderColor:'rgba(124,106,247,0.25)', borderRadius:radius.md, padding:16, marginBottom:16,},
  streakLabel: { fontSize:12, color:colors.muted },
  streakNum: { fontSize:24, fontWeight:'800', color:colors.accent },
  streakUnit: { fontSize:14, fontWeight:'400', color:colors.muted },
  streakTip: { fontSize:11, color:colors.muted, marginTop:2 },
  activeCard: { borderColor:colors.accent },
  challengeCard: { marginBottom:10 },
  challengeHeader: { flexDirection:'row', alignItems:'center', gap:12 },
  challengeName: { fontSize:14, fontWeight:'600', color:colors.text },
  challengeDesc: { fontSize:12, color:colors.muted, marginTop:2 },
  challengeMeta: { fontSize:11, color:colors.accent, marginTop:4 },
  daysLeft: { fontSize:22, fontWeight:'700', color:colors.accent },
  daysLeftLabel: { fontSize:10, color:colors.muted },
  progressWrap: { backgroundColor:colors.surface2, borderRadius:100, height:10, overflow:'hidden', marginTop:12 },
  progressBar: { height:'100%', borderRadius:100, backgroundColor:colors.accent },
  progressLabel: { fontSize:11, color:colors.muted },
  completeBox: { backgroundColor:'rgba(72,187,120,0.1)', borderWidth:1, borderColor:'rgba(72,187,120,0.3)', borderRadius:10, padding:12, marginTop:12, alignItems:'center' },
  completeText: { fontSize:13, fontWeight:'600', color:colors.success, marginTop:6, textAlign:'center' },
});