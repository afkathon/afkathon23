import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as interviewApi from '../api/interviewApi';
import { useInterviewStore } from './interviewStore';
import type { AnalyzeResponse, FollowUpResponse } from '../types/interview';

const SAMPLE_A: AnalyzeResponse = {
  request_id: 'req_a',
  session_snapshot_id: 'snap_candidate_a',
  is_sample: true,
  has_jd: true,
  candidate_name: '강민재',
  target_role: 'IT 서비스 기획자 (PM)',
  questions: [
    {
      id: 'a_q1',
      question: '결제 전환율 14% 개선은 어떤 기준으로 계산했나요?',
      jd_requirement: 'A/B 테스트 설계 경험',
      source_quote: '실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.',
      quote_verified: true,
      verification_point: '대조군 설정 여부를 확인해야 합니다.',
    },
    {
      id: 'a_q2',
      question: 'MVP 스코프 조정 시 개발자와 어떤 기준으로 합의했나요?',
      jd_requirement: '유관 부서 커뮤니케이션',
      source_quote: 'MVP 스코프에서 뺄 수 있는 기능을 빠르게 합의했습니다.',
      quote_verified: true,
      verification_point: '실제 제외된 기능 예시 확인 필요.',
    },
  ],
  timings_ms: { parse_ms: 10, llm_ms: 20, verify_ms: 2 },
};

const SAMPLE_B: AnalyzeResponse = {
  request_id: 'req_b',
  session_snapshot_id: 'snap_candidate_b',
  is_sample: true,
  has_jd: true,
  candidate_name: '이서연',
  target_role: '백엔드 개발자',
  questions: [
    {
      id: 'b_q1',
      question: 'PostgreSQL 복합 인덱스 설계 시 카디널리티를 어떻게 고려했나요?',
      jd_requirement: 'RDBMS 쿼리 최적화 경험',
      source_quote: '복합 인덱스 누락과 N+1 쿼리를 찾아냈고 P95 응답 시간을 320ms로 단축했습니다.',
      quote_verified: true,
      verification_point: '인덱스 적용 전후 실행 계획 비교 확인.',
    },
  ],
  timings_ms: { parse_ms: 12, llm_ms: 30, verify_ms: 3 },
};

const FOLLOWUP_A1: FollowUpResponse = {
  request_id: 'req_fu_1',
  question_id: 'a_q1',
  followups: [
    {
      question: '쿠폰 적용 단계 외 다른 퍼널 지표에는 영향이 없었나요?',
      intent: '전체 퍼널 트레이드오프 확인',
      is_inferred: false,
    },
  ],
};

describe('interviewStore 상태 일관성 검증', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useInterviewStore.getState().resetSession({ keepFormInputs: false });
  });

  it('지원자 A에서 지원자 B로 교체하면 A의 질문, 선택, 꼬리질문이 남지 않고 스냅샷이 갱신된다', async () => {
    vi.spyOn(interviewApi, 'fetchSample')
      .mockResolvedValueOnce(SAMPLE_A)
      .mockResolvedValueOnce(SAMPLE_B);
    vi.spyOn(interviewApi, 'requestFollowUp').mockResolvedValueOnce(FOLLOWUP_A1);

    await useInterviewStore.getState().loadSample('pm_sample');
    useInterviewStore.getState().toggleSelectQuestion('a_q1');
    await useInterviewStore.getState().fetchFollowUp('a_q1');

    expect(useInterviewStore.getState().sessionSnapshotId).toBe('snap_candidate_a');
    expect(useInterviewStore.getState().selectedIds).toEqual(['a_q1']);
    expect(useInterviewStore.getState().followupsByQuestionId['a_q1']).toHaveLength(1);

    await useInterviewStore.getState().loadSample('backend_sample');

    const stateAfterSwitch = useInterviewStore.getState();
    expect(stateAfterSwitch.sessionSnapshotId).toBe('snap_candidate_b');
    expect(stateAfterSwitch.candidateInfo?.candidateName).toBe('이서연');
    expect(stateAfterSwitch.questions.map((q) => q.id)).toEqual(['b_q1']);
    expect(stateAfterSwitch.selectedIds).toEqual([]);
    expect(stateAfterSwitch.followupsByQuestionId).toEqual({});
    expect(stateAfterSwitch.followupErrors).toEqual({});
  });

  it('직접 분석 실패 시 입력 폼(coverLetterText, jdText)을 보존해 즉시 재시도할 수 있다', async () => {
    vi.spyOn(interviewApi, 'analyzeCandidate')
      .mockRejectedValueOnce(new Error('일시적인 AI 응답 지연'))
      .mockResolvedValueOnce(SAMPLE_B);

    useInterviewStore.getState().setFormInputs({
      coverLetterText: '지원자 이서연의 자기소개서 본문입니다.',
      jdText: '백엔드 엔지니어 채용 공고입니다.',
    });

    await useInterviewStore.getState().runAnalyze();

    const failedState = useInterviewStore.getState();
    expect(failedState.analyzeStage).toBe('error');
    expect(failedState.analyzeError).toContain('일시적인 AI 응답 지연');
    expect(failedState.formInputs.coverLetterText).toBe('지원자 이서연의 자기소개서 본문입니다.');
    expect(failedState.formInputs.jdText).toBe('백엔드 엔지니어 채용 공고입니다.');

    await useInterviewStore.getState().runAnalyze();

    const retriedState = useInterviewStore.getState();
    expect(retriedState.analyzeStage).toBe('done');
    expect(retriedState.candidateInfo?.candidateName).toBe('이서연');
  });

  it('꼬리질문 요청이 실패해도 기존 selectedIds와 다른 카드 상태는 그대로 보존한다', async () => {
    vi.spyOn(interviewApi, 'fetchSample').mockResolvedValueOnce(SAMPLE_A);
    vi.spyOn(interviewApi, 'requestFollowUp').mockRejectedValueOnce(
      new Error('꼬리질문 서버 오류'),
    );

    await useInterviewStore.getState().loadSample('pm_sample');
    useInterviewStore.getState().toggleSelectQuestion('a_q1');
    useInterviewStore.getState().toggleSelectQuestion('a_q2');

    await useInterviewStore.getState().fetchFollowUp('a_q1');

    const state = useInterviewStore.getState();
    expect(state.selectedIds).toEqual(['a_q1', 'a_q2']);
    expect(state.followupErrors['a_q1']).toBe('꼬리질문 서버 오류');
    expect(state.followupLoadingIds['a_q1']).toBeUndefined();
    expect(state.questions).toHaveLength(2);
  });
});
