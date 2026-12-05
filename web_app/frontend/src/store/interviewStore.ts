import { create } from 'zustand';
import {
  analyzeCandidate,
  fetchSample,
  requestFollowUp,
} from '../api/interviewApi';
import type {
  AnalyzeCandidatePayload,
  AnalyzeResponse,
  AnalyzeStage,
  CandidateInfo,
  FollowUpItem,
  FormInputs,
  QuestionCardData,
  SampleName,
  TimingsMs,
} from '../types/interview';

export type ViewMode = 'landing' | 'upload' | 'workspace';

export interface InterviewState {
  sessionSnapshotId: string | null;
  candidateInfo: CandidateInfo | null;
  questions: QuestionCardData[];
  selectedIds: string[];
  followupsByQuestionId: Record<string, FollowUpItem[]>;
  followupLoadingIds: Record<string, boolean>;
  followupErrors: Record<string, string>;
  analyzeStage: AnalyzeStage;
  analyzeError: string | null;
  timingsMs: TimingsMs | null;
  formInputs: FormInputs;
  viewMode: ViewMode;

  setFormInputs: (patch: Partial<FormInputs>) => void;
  setViewMode: (mode: ViewMode) => void;
  loadSample: (sampleName?: SampleName) => Promise<void>;
  runAnalyze: (overridePayload?: AnalyzeCandidatePayload) => Promise<void>;
  toggleSelectQuestion: (questionId: string) => void;
  fetchFollowUp: (questionId: string) => Promise<void>;
  resetSession: (options?: { keepFormInputs?: boolean; nextViewMode?: ViewMode }) => void;
}

const DEFAULT_FORM_INPUTS: FormInputs = {
  coverLetterText: '',
  jdText: '',
  selectedFile: null,
};

let activeSessionToken = 0;

function createPendingSnapshotId(): string {
  return `snap_pending_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function applyAnalyzeSuccess(
  response: AnalyzeResponse,
): Pick<
  InterviewState,
  | 'sessionSnapshotId'
  | 'candidateInfo'
  | 'questions'
  | 'selectedIds'
  | 'followupsByQuestionId'
  | 'followupLoadingIds'
  | 'followupErrors'
  | 'analyzeStage'
  | 'analyzeError'
  | 'timingsMs'
  | 'viewMode'
> {
  return {
    sessionSnapshotId: response.session_snapshot_id || createPendingSnapshotId(),
    candidateInfo: {
      candidateName: response.candidate_name,
      targetRole: response.target_role,
      isSample: response.is_sample,
      hasJd: response.has_jd,
    },
    questions: response.questions,
    selectedIds: [],
    followupsByQuestionId: {},
    followupLoadingIds: {},
    followupErrors: {},
    analyzeStage: 'done',
    analyzeError: null,
    timingsMs: response.timings_ms,
    viewMode: 'workspace',
  };
}

export const useInterviewStore = create<InterviewState>((set, get) => ({
  sessionSnapshotId: null,
  candidateInfo: null,
  questions: [],
  selectedIds: [],
  followupsByQuestionId: {},
  followupLoadingIds: {},
  followupErrors: {},
  analyzeStage: 'idle',
  analyzeError: null,
  timingsMs: null,
  formInputs: { ...DEFAULT_FORM_INPUTS },
  viewMode: 'landing',

  setFormInputs: (patch) =>
    set((state) => ({
      formInputs: { ...state.formInputs, ...patch },
    })),

  setViewMode: (mode) => set({ viewMode: mode }),

  loadSample: async (sampleName = 'pm_sample') => {
    const token = ++activeSessionToken;
    const nextSnapshotId = createPendingSnapshotId();

    set({
      sessionSnapshotId: nextSnapshotId,
      candidateInfo: null,
      questions: [],
      selectedIds: [],
      followupsByQuestionId: {},
      followupLoadingIds: {},
      followupErrors: {},
      analyzeStage: 'generating',
      analyzeError: null,
      timingsMs: null,
    });

    try {
      const response = await fetchSample(sampleName);
      if (token !== activeSessionToken) {
        return;
      }
      set(applyAnalyzeSuccess(response));
    } catch (error) {
      if (token !== activeSessionToken) {
        return;
      }
      set({
        analyzeStage: 'error',
        analyzeError: toErrorMessage(error, '샘플 데이터를 불러오지 못했습니다.'),
      });
    }
  },

  runAnalyze: async (overridePayload) => {
    const currentInputs = get().formInputs;
    const file =
      overridePayload && 'file' in overridePayload
        ? overridePayload.file
        : currentInputs.selectedFile;
    const coverLetterText =
      overridePayload?.coverLetterText ?? currentInputs.coverLetterText;
    const jdText = overridePayload?.jdText ?? currentInputs.jdText;

    if (!file && !coverLetterText.trim()) {
      set({
        analyzeStage: 'error',
        analyzeError: '합격자소서 파일을 업로드하거나 텍스트를 입력해 주세요.',
      });
      return;
    }

    const token = ++activeSessionToken;
    const nextSnapshotId = createPendingSnapshotId();

    // 새 지원자 분석 시작 시 이전 지원자 결과 및 선택 상태를 전면 초기화하고, 입력 폼은 보존한다.
    set({
      sessionSnapshotId: nextSnapshotId,
      candidateInfo: null,
      questions: [],
      selectedIds: [],
      followupsByQuestionId: {},
      followupLoadingIds: {},
      followupErrors: {},
      analyzeStage: 'extracting',
      analyzeError: null,
      timingsMs: null,
      viewMode: 'upload',
    });

    const stageTimer = setTimeout(() => {
      if (token === activeSessionToken && get().analyzeStage === 'extracting') {
        set({ analyzeStage: 'generating' });
      }
    }, 120);

    try {
      const response = await analyzeCandidate({
        file,
        coverLetterText,
        jdText,
      });
      clearTimeout(stageTimer);
      if (token !== activeSessionToken) {
        return;
      }
      set(applyAnalyzeSuccess(response));
    } catch (error) {
      clearTimeout(stageTimer);
      if (token !== activeSessionToken) {
        return;
      }
      set({
        analyzeStage: 'error',
        analyzeError: toErrorMessage(error, '자소서 분석에 실패했습니다. 다시 시도해 주세요.'),
      });
    }
  },

  toggleSelectQuestion: (questionId) =>
    set((state) => {
      const exists = state.selectedIds.includes(questionId);
      const selectedIds = exists
        ? state.selectedIds.filter((id) => id !== questionId)
        : [...state.selectedIds, questionId];
      return { selectedIds };
    }),

  fetchFollowUp: async (questionId) => {
    const state = get();
    const card = state.questions.find((item) => item.id === questionId);
    const snapshotId = state.sessionSnapshotId;
    const token = activeSessionToken;

    if (!card || !snapshotId) {
      set((prev) => ({
        followupErrors: {
          ...prev.followupErrors,
          [questionId]: '세션 정보를 찾을 수 없습니다. 다시 시도해 주세요.',
        },
      }));
      return;
    }

    set((prev) => {
      const nextErrors = { ...prev.followupErrors };
      delete nextErrors[questionId];
      return {
        followupLoadingIds: {
          ...prev.followupLoadingIds,
          [questionId]: true,
        },
        followupErrors: nextErrors,
      };
    });

    try {
      const response = await requestFollowUp({
        session_snapshot_id: snapshotId,
        card,
        is_inferred: !card.quote_verified,
      });

      if (token !== activeSessionToken || get().sessionSnapshotId !== snapshotId) {
        return;
      }

      set((prev) => {
        const nextLoading = { ...prev.followupLoadingIds };
        delete nextLoading[questionId];
        return {
          followupsByQuestionId: {
            ...prev.followupsByQuestionId,
            [questionId]: response.followups,
          },
          followupLoadingIds: nextLoading,
        };
      });
    } catch (error) {
      if (token !== activeSessionToken || get().sessionSnapshotId !== snapshotId) {
        return;
      }

      // 꼬리질문 실패 시에도 기존 selectedIds 및 다른 카드 상태는 그대로 보존한다.
      set((prev) => {
        const nextLoading = { ...prev.followupLoadingIds };
        delete nextLoading[questionId];
        return {
          followupLoadingIds: nextLoading,
          followupErrors: {
            ...prev.followupErrors,
            [questionId]: toErrorMessage(
              error,
              '꼬리질문을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.',
            ),
          },
        };
      });
    }
  },

  resetSession: (options) => {
    activeSessionToken += 1;
    const keepFormInputs = options?.keepFormInputs ?? true;
    const nextViewMode = options?.nextViewMode ?? 'landing';

    set((state) => ({
      sessionSnapshotId: null,
      candidateInfo: null,
      questions: [],
      selectedIds: [],
      followupsByQuestionId: {},
      followupLoadingIds: {},
      followupErrors: {},
      analyzeStage: 'idle',
      analyzeError: null,
      timingsMs: null,
      viewMode: nextViewMode,
      formInputs: keepFormInputs ? state.formInputs : { ...DEFAULT_FORM_INPUTS },
    }));
  },
}));
