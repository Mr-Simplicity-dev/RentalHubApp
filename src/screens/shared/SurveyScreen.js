import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import Input from '../../components/common/Input';
import {
  PremiumButton,
  PremiumCard,
  PremiumCenter,
  PremiumHero,
  PremiumScreen,
  StatusPill,
} from '../../components/common/PremiumLayout';
import { surveyService } from '../../services/surveyService';
import { surveyAnswersDraft } from '../../services/surveyDraftStorage';
import { surveyGateRequired } from '../../services/gateState.cjs';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import AppText from '../../components/common/AppText';

const SurveyScreen = ({ navigation, route }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const [phase, setPhase] = useState('loading'); // loading | info | question | partADone | finished | error
  const [status, setStatus] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [responseId, setResponseId] = useState(null);
  const [screenedOut, setScreenedOut] = useState(false);
  const [surveyNotice,setSurveyNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const startTimeRef = useRef(Date.now());
  const saveTimerRef = useRef(null);
  const dirtyRef = useRef(false);
  const latestSaveRef = useRef({ id: null, answers: null });
  const saveQueueRef = useRef(Promise.resolve());
  const submittingRef = useRef(false);
  // Compulsory-gate lock: while the server still requires this gate the
  // screen cannot be left (header back, Android back, swipe, or a
  // background/restart restore landing here). allowLeaveRef is set only
  // after the server confirms the gate step is complete.
  const allowLeaveRef = useRef(false);
  const gateActiveRef = useRef(Boolean(route?.params?.gate));
  useEffect(() => {
    if (status) {
      gateActiveRef.current = surveyGateRequired(status);
      // Voluntary continuation (Part A done, no chunk gate) keeps its
      // back button; only the compulsory gate locks the screen.
      navigation.setOptions({
        headerBackVisible: !gateActiveRef.current,
        gestureEnabled: !gateActiveRef.current,
      });
    }
  }, [status, navigation]);
  useEffect(() => {
    if (gateActiveRef.current) {
      navigation.setOptions({ headerBackVisible: false, gestureEnabled: false });
    }
    const unsubscribe = navigation.addListener('beforeRemove', (event) => {
      if (gateActiveRef.current && !allowLeaveRef.current) {
        event.preventDefault();
      }
    });
    return unsubscribe;
  }, [navigation]);
  const saveAnswers = (id, snapshot) => {
    const next = saveQueueRef.current.catch(() => {}).then(async () => {
      const result = await surveyService.save({ response_id: id, answers: snapshot, consent_flags: {} });
      // Server has these answers now; the on-device offline draft is only
      // cleared when it holds nothing newer than this snapshot.
      if (latestSaveRef.current.id === id && latestSaveRef.current.answers === snapshot) {
        dirtyRef.current = false;
        void surveyAnswersDraft.clear(id);
      }
      return result;
    });
    saveQueueRef.current = next;
    return next;
  };

  const current = queue[index] || null;
  const answerValue = current ? answers[current.key] : undefined;
  const answered = Array.isArray(answerValue) ? answerValue.length >= (current?.minPicks || 1) : answerValue !== undefined && answerValue !== null && String(answerValue).trim() !== '';
  const progressPct = queue.length ? Math.round(((index + (answered ? 1 : 0)) / queue.length) * 100) : 0;

  const currentOptionList = useMemo(() => {
    if (!current) return [];
    if (current.options && current.options.length) return current.options;
    if (current.type === 'rank' && Array.isArray(current.rankSource)) {
      return current.rankSource.map(key=>({v:key,label:key+'. '+(questions.find(q=>q.key===key)?.prompt||key)}));
    }
    return [];
  }, [current, questions, interfaceLanguage]);

  // Flush a pending autosave on unmount instead of dropping the last answer
  // typed/tapped within the debounce window.
  useEffect(() => () => {
    clearTimeout(saveTimerRef.current);
    if (dirtyRef.current && latestSaveRef.current.id) {
      // Keep the answers on-device first: if this flush fails offline they
      // are restored on the next open instead of being lost.
      void surveyAnswersDraft.save(latestSaveRef.current.id, latestSaveRef.current.answers);
      void saveAnswers(latestSaveRef.current.id, latestSaveRef.current.answers).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!responseId || Object.keys(answers).length === 0) return;
    latestSaveRef.current = { id: responseId, answers };
    if (!dirtyRef.current) return; // freshly loaded snapshot: nothing to save
    void surveyAnswersDraft.save(responseId, answers);
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveAnswers(responseId, answers)
        .then(() => { dirtyRef.current = false; })
        .catch(() => {
          Toast.show({ type: 'error', text1: ui('Could not save'), text2: ui('Please check your answers and try again.') });
        });
    }, 1200);
  }, [answers, responseId]);

  const run = async (stage) => {
    setPhase('loading');
    try {
      const statusRes = await surveyService.myStatus();
      const st = statusRes?.data || {};
      setStatus(st);
      if (st.completed || st.exempt) {
        allowLeaveRef.current = true;
        setPhase('info');
        return;
      }
      const defRes = await surveyService.getDefinition({ type: st.survey_type || route?.params?.surveyType || 'tenant', lang: ['en','ha','yo','ig'].includes(interfaceLanguage)?interfaceLanguage:'en' });
      const defQuestions = defRes?.data?.questions || [];
      setQuestions(defQuestions);
      setSurveyNotice(defRes?.data?.notice || '');
      const startRes = await surveyService.start();
      const response = startRes?.data?.response;
      if (!response || !response.id) {
        throw new Error('Could not start the survey');
      }
      const serverAnswers = response.answers || {};
      // Restore answers saved on this device while offline; they are newer
      // than the server copy and are re-saved below.
      const localDraft = await surveyAnswersDraft.get(response.id);
      const savedAnswers = localDraft ? { ...serverAnswers, ...localDraft } : serverAnswers;
      setResponseId(response.id);
      setAnswers(savedAnswers);
      startTimeRef.current = Date.now();

      const partADone = st.part_a_done || Boolean(response.part_a_completed_at);
      dirtyRef.current = false;
      // A resumed screened-out answer must end the survey again, not force
      // the remaining questions.
      setScreenedOut(defQuestions.some(q => q.endsOn
        && savedAnswers[q.key] !== undefined
        && String(savedAnswers[q.key]) === String(q.endsOn)));
      let remaining;
      if (st.chunk?.gate) {
        // Compulsory chunk: exactly the next unanswered questions, in the
        // server's order, never more than five in one gate.
        const byKey = new Map(defQuestions.map(q => [q.key, q]));
        const ordered = (st.chunk.next_keys || []).map(key => byKey.get(key)).filter(Boolean);
        remaining = buildRemaining(ordered, savedAnswers, 'chunk').slice(0, 5);
        if (!remaining.length) {
          remaining = buildRemaining(defQuestions, savedAnswers, partADone ? 'full' : 'gate').slice(0, 5);
        }
      } else {
        remaining = buildRemaining(defQuestions, savedAnswers, partADone ? 'full' : 'gate');
      }

      if (stage === 'gate' && partADone) {
        allowLeaveRef.current = true;
        setPhase('info');
        return;
      }

      if (remaining.length === 0) {
        if (!partADone) {
          // No gate questions remain to answer; leaving is allowed and
          // the dashboard/GateGuard re-checks the server status.
          allowLeaveRef.current = true;
          setPhase('info');
        } else {
          finishSurvey(response.id, savedAnswers);
        }
        return;
      }

      setQueue(remaining);
      setIndex(0);
      setPhase('question');
      if (localDraft && Object.keys(localDraft).length) {
        dirtyRef.current = true;
        latestSaveRef.current = { id: response.id, answers: savedAnswers };
        void saveAnswers(response.id, savedAnswers).catch(() => {});
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Could not load the survey.'));
      setPhase('error');
    }
  };

  const buildRemaining = (defQuestions, savedAnswers, mode) => {
    const pool =
      mode === 'gate'
        ? defQuestions.filter((q) => q.part === 'A')
        : defQuestions;
    return pool.filter((q) => {
      const existing = savedAnswers[q.key];
      if (Array.isArray(existing)) return existing.length === 0;
      // Whitespace-only text is not an answer; 0 / false are answers.
      return existing === undefined || existing === null
        || (typeof existing === 'string' && existing.trim() === '');
    });
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = async () => {
    if (!responseId) return;
    clearTimeout(saveTimerRef.current);
    await saveAnswers(responseId, answers);
    dirtyRef.current = false;
  };

  const setValue = (key, value) => {
    dirtyRef.current = true;
    setAnswers((prev) => ({ ...prev, [key]: value }));
    const q = questions.find((item) => item.key === key);
    if (
      q &&
      q.analysis === 'consent' &&
      q.endsOn
    ) {
      setScreenedOut(questions.some(question=>question.endsOn&&String(question.key===key?value:answers[question.key])===String(question.endsOn)));
    }
  };

  const toggleOption = (optionV) => {
    if (!current) return;
    const list = Array.isArray(answerValue) ? answerValue : [];
    const next = list.includes(optionV)
      ? list.filter((v) => v !== optionV)
      : [...list, optionV];
    if (current.maxPicks && next.length > current.maxPicks) {
      Toast.show({ type: 'info', text1: ui("Pick up to {value0} options", {value0: (current.maxPicks)}) });
      return;
    }
    setValue(current.key, next);
  };

  const next = async () => {
    if (!current || submittingRef.current) return;
    if (current.required !== false && !answered) {
      Toast.show({ type: 'info', text1: ui("Please answer this question to continue.") });
      return;
    }
    if (!screenedOut && index < queue.length - 1) {
      setIndex((i) => i + 1);
      return;
    }
    // Finish only after the latest answer has been saved successfully.
    submittingRef.current = true;
    setBusy(true);
    try {
      await persist();
      if (status?.chunk?.gate && !screenedOut) { void surveyAnswersDraft.clear(responseId); allowLeaveRef.current = true; navigation.goBack(); return; }
      if (status && !status.part_a_done) {
        // completing the part A gate
        const completeRes = await surveyService.completePartA(responseId);
        if (completeRes && completeRes.success === false) throw new Error(completeRes.message);
        if (screenedOut) {
          await surveyService.complete(responseId, elapsedSeconds());
        }
        setStatus((prev) => ({ ...prev, part_a_done: true }));
        allowLeaveRef.current = true;
        setPhase(screenedOut?'finished':'partADone');
      } else {
        await surveyService.complete(responseId, elapsedSeconds());
        allowLeaveRef.current = true;
        setPhase('finished');
      }
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: ui("Could not save"),
        text2: getErrorMessage(err, 'Please check your answers and try again.'),
      });
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const elapsedSeconds = () =>
    Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

  const continueToFull = async () => {
    const remaining = buildRemaining(questions, answers, 'full');
    if (remaining.length === 0) {
      await finishSurvey(responseId, answers);
      return;
    }
    setQueue(remaining);
    setIndex(0);
    setPhase('question');
  };

  const finishSurvey = async (rid, savedAnswers) => {
    try {
      clearTimeout(saveTimerRef.current);
      await saveAnswers(rid, savedAnswers);
      await surveyService.complete(rid, elapsedSeconds());
      void surveyAnswersDraft.clear(rid);
      allowLeaveRef.current = true;
      setPhase('finished');
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Could not save the survey. Your answers are still on this screen. Please retry.'));
      setPhase('error');
    }
  };

  if (phase === 'loading') {
    return <PremiumCenter loading title={ui("Preparing survey")} />;
  }

  if (phase === 'error') {
    return (
      <PremiumCenter
        icon="alert-circle-outline"
        title={ui("Could not load the survey")}
        message={errorMessage}
        actionLabel={ui("Try again")}
        onAction={() => run()}
      />
    );
  }

  if (phase === 'info') {
    return (
      <PremiumCenter
        icon="checkmark-circle-outline"
        title={status?.completed ? ui("Survey completed") : ui('Nothing to complete')}
        message={
          status?.completed
            ? ui('Thank you for completing the Amana RentalHub NG survey.')
            : status?.exempt
              ? ui('Your account is not required to complete the survey.')
              : ui('There is no active survey for you right now.')
        }
        actionLabel={ui("Back to My Hub")}
        onAction={() => navigation.goBack()}
      />
    );
  }

  if (phase === 'partADone') {
    return (
      <PremiumCenter
        icon="checkmark-done-outline"
        title={ui("Part A complete")}
        message={
          screenedOut
            ? 'Based on your answers, you do not need to continue the survey. Thank you!'
            : 'Thanks! You can continue the rest of the survey now or later from My Hub.'
        }
        actionLabel={screenedOut ? ui("Back to My Hub") : ui("Continue survey")}
        onAction={() => (screenedOut ? navigation.goBack() : continueToFull())}
      />
    );
  }

  if (phase === 'finished') {
    return (
      <PremiumCenter
        icon="ribbon-outline"
        title={ui("Survey completed")}
        message={ui("Thank you for your time — your responses have been saved.")}
        actionLabel={ui("Back to My Hub")}
        onAction={() => navigation.goBack()}
      />
    );
  }

  return (
    <PremiumScreen>
      <PremiumHero
        eyebrow={ui("Market research")}
        title={status?.part_a_done ? ui("Continue survey") : ui("Survey")}
        subtitle={ui("Your answers help Amana RentalHub NG improve how renters and landlords are served.")}
        icon="clipboard-outline"
      />

      <View style={styles.progressRow}>
        <StatusPill label={ui("{value0} of {value1}", {value0: (index + 1), value1: (queue.length)})} color={colors.blue} />
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <PremiumCard>
          <AppText style={styles.sectionLabel}>
            {current?.section ? ui("{value0} · ", {value0: (current.section)}) : ''}{ui("Question ")}{index + 1}
          </AppText>
          {surveyNotice ? <AppText>{surveyNotice}</AppText> : null}
          <AppText style={styles.prompt}>{current?.prompt || current?.key}</AppText>

          {current?.type === 'text' ? (
            <Input
              value={typeof answerValue === 'string' ? answerValue : ''}
              onChangeText={(text) => setValue(current.key, text)}
              placeholder={ui("Type your answer…")}
              multiline
              numberOfLines={4}
              containerStyle={styles.fieldGap}
            />
          ) : (
            <View style={styles.options}>
              {currentOptionList.map((opt) => {
                if (current.type === 'likert') {
                  const selected = String(answerValue) === String(opt.v);
                  return (
                    <TouchableOpacity
                      key={opt.v}
                      activeOpacity={0.85}
                      onPress={() => setValue(current.key, Number(opt.v))}
                      style={[styles.likertButton, selected && styles.likertSelected]}
                    >
                      <AppText style={[styles.likertValue, selected && styles.likertValueSelected]}>
                        {opt.v}
                      </AppText>
                      <AppText style={styles.likertLabel}>
                        {current.labels && current.labels[opt.v]
                          ? current.labels[opt.v]
                          : opt.label || ''}
                      </AppText>
                    </TouchableOpacity>
                  );
                }

                const isArrayType = current.type === 'multi' || current.type === 'rank';
                const selected = isArrayType
                  ? (Array.isArray(answerValue) ? answerValue : []).includes(opt.v)
                  : String(answerValue) === String(opt.v);
                return (
                  <TouchableOpacity
                    key={opt.v}
                    activeOpacity={0.85}
                    onPress={() => (isArrayType ? toggleOption(opt.v) : setValue(current.key, opt.v))}
                    style={[styles.optionButton, selected && styles.optionSelected]}
                  >
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      {selected ? <View style={styles.radioDot} /> : null}
                    </View>
                    <AppText style={[styles.optionText, selected && styles.optionTextSelected]}>
                      {opt.label || opt.v}
                    </AppText>
                  </TouchableOpacity>
                );
              })}

              {current?.type === 'multi' && current?.maxPicks ? (
                <AppText style={styles.hint}>{ui("Pick up to ")}{current.maxPicks}.</AppText>
              ) : null}
            </View>
          )}

          {screenedOut && current?.analysis === 'consent' ? (
            <AppText style={styles.screenedOut}>{ui("Based on your answer, this survey ends here after this section.")}</AppText>
          ) : null}

          <PremiumButton
            title={index === queue.length - 1 ? (status?.chunk?.gate ? ui('Continue survey') : status?.part_a_done ? ui('Finish survey') : ui('Complete part A')) : ui("Next")}
            onPress={next}
            loading={busy}
            disabled={busy || (current?.required !== false && !answered)}
            icon="arrow-forward-outline"
            style={styles.nextBtn}
          />
        </PremiumCard>
      </ScrollView>
    </PremiumScreen>
  );
};

const styles = StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.blue,
  },
  scroll: {
    paddingBottom: 24,
  },
  sectionLabel: {
    color: colors.muted,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  prompt: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
    marginTop: 8,
    marginBottom: 14,
  },
  fieldGap: {
    marginTop: 4,
  },
  options: {
    gap: 10,
  },
  optionButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  optionSelected: {
    backgroundColor: colors.surfaceBlue,
    borderColor: colors.blue,
  },
  radio: {
    alignItems: 'center',
    borderColor: colors.muted,
    borderRadius: 9,
    borderWidth: 1.5,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  radioSelected: {
    borderColor: colors.blue,
  },
  radioDot: {
    backgroundColor: colors.blue,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  optionText: {
    color: colors.text,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  optionTextSelected: {
    color: colors.ink,
    fontFamily: typography.medium,
  },
  likertButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  likertSelected: {
    backgroundColor: colors.surfaceBlue,
    borderColor: colors.blue,
  },
  likertValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  likertValueSelected: {
    color: colors.blue,
  },
  likertLabel: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
    textAlign: 'center',
  },
  hint: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 4,
  },
  screenedOut: {
    color: colors.warning || '#B46B00',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
  },
  nextBtn: {
    marginTop: 18,
  },
});

export default SurveyScreen;
