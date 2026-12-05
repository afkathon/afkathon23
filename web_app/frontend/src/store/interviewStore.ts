import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AppMode,
  FollowUpResponseData,
  LiveFollowUpSuggestion,
  LiveQuestionItem,
  LiveSessionState,
  QuestionCardData,
  QuestionRunStatus,
  VerificationState,
} from "../types";
import {
  analyzeDocuments,
  fetchSampleData,
  requestFollowUp,
  requestLiveFollowUps,
  requestLiveSummary,
} from "../api/client";

const VERIFICATION_LABEL_KO: Record<VerificationState, string> = {
  sufficient: "충분",
  needs_followup: "보완필요",
  unverified: "미검증",
};

const STATUS_LABEL_KO: Record<QuestionRunStatus, string> = {
  completed: "완료",
  skipped: "건너뜀",
  pending: "진행중",
};

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface InterviewState {
  // 현재 분석 세션 정보
  sessionSnapshotId: string | null;
  requestId: string | null;
  isSample: boolean;
  hasJd: boolean;
  candidateName: string;
  targetRole: string;
  coverLetter: string;
  jd: string;

  // 사용자 API 키 (보안상 localStorage에 저장하지 않고 메모리 전용 유지)
  userApiKey: string;
  setUserApiKey: (key: string) => void;

  // 질문 및 카드 데이터
  questions: QuestionCardData[];
  selectedQuestionIds: string[];
  followUpsByQuestionId: Record<string, FollowUpResponseData>;

  // 화면 모드 & 실시간 면접 세션
  appMode: AppMode;
  liveSession: LiveSessionState | null;

  // 타이밍 및 로딩 상태
  timings: { parse_ms: number; llm_ms: number; verify_ms: number } | null;
  isLoading: boolean;
  loadingStep: string;
  errorMessage: string | null;
  clearError: () => void;

  // 꼬리질문 / 리포트 로딩 상태
  followUpLoadingId: string | null;
  liveFollowUpLoadingId: string | null;
  liveSummaryLoading: boolean;
  liveSummaryError: string | null;

  // 모바일 시트 열림 상태
  isMobileSheetOpen: boolean;
  setMobileSheetOpen: (open: boolean) => void;

  // 기존 준비 모드 액션
  loadSample: (type: "pm" | "backend") => Promise<void>;
  analyze: (params: {
    file?: File | null;
    coverLetterText?: string;
    jdText?: string;
    apiKey?: string;
  }) => Promise<void>;
  toggleQuestionSelection: (id: string) => void;
  fetchFollowUpForCard: (card: QuestionCardData) => Promise<void>;
  resetToLanding: () => void;
  getFormattedMarkdown: () => string;

  // 실시간 면접 진행모드 액션
  startLiveInterview: () => void;
  returnToPrep: () => void;
  resumeLiveInterview: () => void;
  setActiveLiveQuestion: (questionId: string) => void;
  updateLiveAnswerMemo: (questionId: string, memo: string) => void;
  appendLiveAnswerMemo: (questionId: string, snippet: string) => void;
  updateLiveVerificationState: (questionId: string, state: VerificationState) => void;
  setLiveQuestionStatus: (questionId: string, status: QuestionRunStatus) => void;
  tickLiveTimer: () => void;
  toggleLiveTimerPause: () => void;
  addExistingCardToLive: (card: QuestionCardData) => void;
  addAdHocQuestionToLive: (questionText: string, verificationPoint?: string) => void;
  fetchLiveFollowUps: (questionId: string) => Promise<void>;
  adoptLiveSuggestion: (questionId: string, suggestion: LiveFollowUpSuggestion) => void;
  updateLiveThreadMemo: (questionId: string, turnId: string, memo: string) => void;
  removeLiveThreadTurn: (questionId: string, turnId: string) => void;
  endLiveInterview: () => Promise<void>;
  generateLiveSummaryReport: () => Promise<void>;
  clearLiveSession: () => void;
  getLiveReportMarkdown: () => string;
}

function buildLiveItem(card: QuestionCardData, isAdHoc = false): LiveQuestionItem {
  return {
    card,
    isAdHoc,
    status: "pending",
    verificationState: "unverified",
    answerMemo: "",
    elapsedSec: 0,
    thread: [],
    suggestions: [],
    suggestionsUpdatedAt: null,
  };
}

export const useInterviewStore = create<InterviewState>()(
  persist(
    (set, get) => ({
      sessionSnapshotId: null,
      requestId: null,
      isSample: false,
      hasJd: false,
      candidateName: "",
      targetRole: "",
      coverLetter: "",
      jd: "",
      userApiKey: "",
      questions: [],
      selectedQuestionIds: [],
      followUpsByQuestionId: {},
      appMode: "prep",
      liveSession: null,
      timings: null,
      isLoading: false,
      loadingStep: "",
      errorMessage: null,
      followUpLoadingId: null,
      liveFollowUpLoadingId: null,
      liveSummaryLoading: false,
      liveSummaryError: null,
      isMobileSheetOpen: false,

      setUserApiKey: (key: string) => set({ userApiKey: key.trim() }),
      clearError: () => set({ errorMessage: null }),
      setMobileSheetOpen: (open) => set({ isMobileSheetOpen: open }),

      loadSample: async (type: "pm" | "backend") => {
        set({ isLoading: true, loadingStep: "샘플 데이터 로딩 중...", errorMessage: null });
        try {
          const data = await fetchSampleData(type);
          set({
            sessionSnapshotId: data.session_snapshot_id,
            requestId: data.request_id,
            isSample: true,
            hasJd: data.has_jd,
            candidateName: data.candidate_name,
            targetRole: data.target_role,
            coverLetter: data.cover_letter || "",
            jd: data.jd || "",
            questions: data.questions,
            selectedQuestionIds: data.questions.slice(0, 3).map((q) => q.id),
            followUpsByQuestionId: {},
            appMode: "prep",
            liveSession: null,
            liveSummaryError: null,
            timings: data.timings_ms,
            isLoading: false,
            loadingStep: "",
          });
        } catch (err: any) {
          set({
            isLoading: false,
            loadingStep: "",
            errorMessage: err.message || "샘플 로드에 실패했습니다.",
          });
        }
      },

      analyze: async (params) => {
        if (params.apiKey) {
          set({ userApiKey: params.apiKey.trim() });
        }
        set({
          isLoading: true,
          loadingStep: params.file ? "문서 텍스트 추출 중..." : "핵심 역량 및 JD 대조 분석 중...",
          errorMessage: null,
        });
        try {
          const data = await analyzeDocuments(params);
          set({
            sessionSnapshotId: data.session_snapshot_id,
            requestId: data.request_id,
            isSample: false,
            hasJd: data.has_jd,
            candidateName: data.candidate_name,
            targetRole: data.target_role,
            coverLetter: data.cover_letter || params.coverLetterText || "",
            jd: data.jd || params.jdText || "",
            questions: data.questions,
            selectedQuestionIds: data.questions.slice(0, 3).map((q) => q.id),
            followUpsByQuestionId: {},
            appMode: "prep",
            liveSession: null,
            liveSummaryError: null,
            timings: data.timings_ms,
            isLoading: false,
            loadingStep: "",
          });
        } catch (err: any) {
          set({
            isLoading: false,
            loadingStep: "",
            errorMessage: err.message || "분석 도중 오류가 발생했습니다.",
          });
        }
      },

      toggleQuestionSelection: (id: string) => {
        const { selectedQuestionIds } = get();
        if (selectedQuestionIds.includes(id)) {
          set({ selectedQuestionIds: selectedQuestionIds.filter((item) => item !== id) });
        } else {
          set({ selectedQuestionIds: [...selectedQuestionIds, id] });
        }
      },

      fetchFollowUpForCard: async (card: QuestionCardData) => {
        const { coverLetter, jd, followUpsByQuestionId, userApiKey } = get();
        if (followUpsByQuestionId[card.id]) return;

        set({ followUpLoadingId: card.id });
        try {
          const followup = await requestFollowUp({
            card,
            coverLetter,
            jd,
            apiKey: userApiKey || undefined,
          });
          set({
            followUpsByQuestionId: {
              ...get().followUpsByQuestionId,
              [card.id]: followup,
            },
            followUpLoadingId: null,
          });
        } catch (err: any) {
          set({
            followUpLoadingId: null,
            errorMessage: `꼬리질문 생성 실패: ${err.message}`,
          });
        }
      },

      resetToLanding: () => {
        set({
          sessionSnapshotId: null,
          requestId: null,
          isSample: false,
          hasJd: false,
          candidateName: "",
          targetRole: "",
          coverLetter: "",
          jd: "",
          questions: [],
          selectedQuestionIds: [],
          followUpsByQuestionId: {},
          appMode: "prep",
          liveSession: null,
          timings: null,
          isLoading: false,
          loadingStep: "",
          errorMessage: null,
          liveFollowUpLoadingId: null,
          liveSummaryLoading: false,
          liveSummaryError: null,
          isMobileSheetOpen: false,
        });
      },

      getFormattedMarkdown: () => {
        const { candidateName, targetRole, questions, selectedQuestionIds, followUpsByQuestionId } =
          get();
        const selected = questions.filter((q) => selectedQuestionIds.includes(q.id));

        let md = `# [면접 질문지] ${candidateName} 지원자 (${targetRole})\n\n`;
        md += `> 생성 일시: ${new Date().toLocaleDateString("ko-KR")} | 선택 문항: ${selected.length}개\n\n`;
        md += `---\n\n`;

        selected.forEach((q, idx) => {
          md += `### Q${idx + 1}. ${q.question}\n\n`;
          if (q.jd_requirement) {
            md += `- **매핑된 요건**: ${q.jd_requirement}\n`;
          }
          if (q.source_quote) {
            md += `- **자소서 근거 (검증됨)**: "${q.source_quote}"\n`;
          }
          if (q.verification_point) {
            md += `- **면접관 검증 포인트**: ${q.verification_point}\n`;
          }

          const followup = followUpsByQuestionId[q.id];
          if (followup) {
            md += `\n  - **🔍 심층 꼬리질문**: ${followup.followup_question}\n`;
            md += `  - **꼬리질문 의도**: ${followup.intent}\n`;
            if (followup.is_inferred) {
              md += `  - ⚠️ *[자소서 외 추론 문맥]*: ${followup.inference_note || "원문 외 추가 검증 필요"}\n`;
            }
          }
          md += `\n`;
        });

        return md.trim();
      },

      // --- 실시간 면접 진행모드 ---
      startLiveInterview: () => {
        const { questions, selectedQuestionIds, liveSession } = get();
        if (liveSession && liveSession.items.length > 0 && !liveSession.endedAt) {
          set({ appMode: "live", isMobileSheetOpen: false, errorMessage: null });
          return;
        }
        const selectedCards = questions.filter((q) => selectedQuestionIds.includes(q.id));
        const seedCards = selectedCards.length > 0 ? selectedCards : questions.slice(0, 3);
        if (seedCards.length === 0) return;

        const items = seedCards.map((card) => buildLiveItem(card, false));
        set({
          appMode: "live",
          isMobileSheetOpen: false,
          errorMessage: null,
          liveSummaryError: null,
          liveSession: {
            startedAt: new Date().toISOString(),
            endedAt: null,
            totalElapsedSec: 0,
            isTimerPaused: false,
            activeQuestionId: items[0].card.id,
            items,
            summaryReport: null,
          },
        });
      },

      returnToPrep: () => {
        set({ appMode: "prep", errorMessage: null });
      },

      resumeLiveInterview: () => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          appMode: "live",
          isMobileSheetOpen: false,
          errorMessage: null,
          liveSession: {
            ...liveSession,
            endedAt: null,
            isTimerPaused: false,
          },
        });
      },

      setActiveLiveQuestion: (questionId: string) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            activeQuestionId: questionId,
          },
        });
      },

      updateLiveAnswerMemo: (questionId: string, memo: string) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) =>
              item.card.id === questionId ? { ...item, answerMemo: memo } : item
            ),
          },
        });
      },

      appendLiveAnswerMemo: (questionId: string, snippet: string) => {
        const clean = snippet.trim();
        if (!clean) return;
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) => {
              if (item.card.id !== questionId) return item;
              const prefix = item.answerMemo.trim() ? `${item.answerMemo.trim()}\n` : "";
              return { ...item, answerMemo: `${prefix}${clean}` };
            }),
          },
        });
      },

      updateLiveVerificationState: (questionId: string, verificationState: VerificationState) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) =>
              item.card.id === questionId ? { ...item, verificationState } : item
            ),
          },
        });
      },

      setLiveQuestionStatus: (questionId: string, status: QuestionRunStatus) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) =>
              item.card.id === questionId ? { ...item, status } : item
            ),
          },
        });
      },

      tickLiveTimer: () => {
        const { appMode, liveSession } = get();
        if (appMode !== "live" || !liveSession || liveSession.isTimerPaused) return;
        set({
          liveSession: {
            ...liveSession,
            totalElapsedSec: liveSession.totalElapsedSec + 1,
            items: liveSession.items.map((item) =>
              item.card.id === liveSession.activeQuestionId
                ? { ...item, elapsedSec: item.elapsedSec + 1 }
                : item
            ),
          },
        });
      },

      toggleLiveTimerPause: () => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            isTimerPaused: !liveSession.isTimerPaused,
          },
        });
      },

      addExistingCardToLive: (card: QuestionCardData) => {
        const { liveSession } = get();
        if (!liveSession) return;
        if (liveSession.items.some((item) => item.card.id === card.id)) {
          set({
            liveSession: {
              ...liveSession,
              activeQuestionId: card.id,
            },
          });
          return;
        }
        set({
          liveSession: {
            ...liveSession,
            activeQuestionId: card.id,
            items: [...liveSession.items, buildLiveItem(card, false)],
          },
        });
      },

      addAdHocQuestionToLive: (questionText: string, verificationPoint = "") => {
        const cleanQ = questionText.trim();
        if (!cleanQ) return;
        const { liveSession } = get();
        if (!liveSession) return;

        const adHocId = `adhoc_${Date.now().toString(36)}`;
        const newCard: QuestionCardData = {
          id: adHocId,
          question: cleanQ,
          jd_requirement: "즉석 추가 질문",
          source_quote: "",
          quote_verified: false,
          verification_point: verificationPoint.trim() || "면접 현장 즉석 검증",
        };
        set({
          liveSession: {
            ...liveSession,
            activeQuestionId: adHocId,
            items: [...liveSession.items, buildLiveItem(newCard, true)],
          },
        });
      },

      fetchLiveFollowUps: async (questionId: string) => {
        const { liveSession, coverLetter, jd, userApiKey } = get();
        if (!liveSession) return;
        const target = liveSession.items.find((item) => item.card.id === questionId);
        if (!target) return;

        const hasAnyAnswer =
          target.answerMemo.trim().length > 0 ||
          target.thread.some((t) => t.answer_memo.trim().length > 0);
        if (!hasAnyAnswer) {
          set({ errorMessage: "지원자 답변 메모를 먼저 입력한 뒤 꼬리질문을 추천받아 주세요." });
          return;
        }

        set({ liveFollowUpLoadingId: questionId, errorMessage: null });
        try {
          const res = await requestLiveFollowUps({
            card: target.card,
            answerMemo: target.answerMemo,
            coverLetter,
            jd,
            thread: target.thread,
            apiKey: userApiKey || undefined,
          });
          const latestSession = get().liveSession;
          if (!latestSession) {
            set({ liveFollowUpLoadingId: null });
            return;
          }
          set({
            liveFollowUpLoadingId: null,
            liveSession: {
              ...latestSession,
              items: latestSession.items.map((item) =>
                item.card.id === questionId
                  ? {
                      ...item,
                      suggestions: res.suggestions,
                      suggestionsUpdatedAt: new Date().toISOString(),
                    }
                  : item
              ),
            },
          });
        } catch (err: any) {
          set({
            liveFollowUpLoadingId: null,
            errorMessage: err.message || "실시간 꼬리질문 생성에 실패했습니다.",
          });
        }
      },

      adoptLiveSuggestion: (questionId: string, suggestion: LiveFollowUpSuggestion) => {
        const { liveSession } = get();
        if (!liveSession) return;
        const turnId = `turn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) => {
              if (item.card.id !== questionId) return item;
              return {
                ...item,
                thread: [
                  ...item.thread,
                  {
                    id: turnId,
                    direction: suggestion.direction,
                    direction_label: suggestion.direction_label,
                    followup_question: suggestion.followup_question,
                    intent: suggestion.intent,
                    verification_point: suggestion.verification_point,
                    is_inferred: suggestion.is_inferred,
                    inference_note: suggestion.inference_note,
                    source_quote: suggestion.source_quote,
                    quote_verified: suggestion.quote_verified,
                    answer_memo: "",
                  },
                ],
              };
            }),
          },
        });
      },

      updateLiveThreadMemo: (questionId: string, turnId: string, memo: string) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) => {
              if (item.card.id !== questionId) return item;
              return {
                ...item,
                thread: item.thread.map((turn) =>
                  turn.id === turnId ? { ...turn, answer_memo: memo } : turn
                ),
              };
            }),
          },
        });
      },

      removeLiveThreadTurn: (questionId: string, turnId: string) => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          liveSession: {
            ...liveSession,
            items: liveSession.items.map((item) => {
              if (item.card.id !== questionId) return item;
              return {
                ...item,
                thread: item.thread.filter((turn) => turn.id !== turnId),
              };
            }),
          },
        });
      },

      endLiveInterview: async () => {
        const { liveSession } = get();
        if (!liveSession) return;
        set({
          appMode: "report",
          liveSummaryError: null,
          liveSession: {
            ...liveSession,
            endedAt: new Date().toISOString(),
            isTimerPaused: true,
          },
        });
        await get().generateLiveSummaryReport();
      },

      generateLiveSummaryReport: async () => {
        const { liveSession, candidateName, targetRole, coverLetter, jd, userApiKey } = get();
        if (!liveSession) return;

        set({ liveSummaryLoading: true, liveSummaryError: null });
        try {
          const summary = await requestLiveSummary({
            candidateName,
            targetRole,
            coverLetter,
            jd,
            totalElapsedSec: liveSession.totalElapsedSec,
            items: liveSession.items,
            apiKey: userApiKey || undefined,
          });
          const latest = get().liveSession;
          if (!latest) {
            set({ liveSummaryLoading: false });
            return;
          }
          set({
            liveSummaryLoading: false,
            liveSession: {
              ...latest,
              summaryReport: summary,
            },
          });
        } catch (err: any) {
          set({
            liveSummaryLoading: false,
            liveSummaryError:
              err.message || "AI 요약 리포트 생성에 실패했습니다. 아래 원문 기록은 그대로 내보낼 수 있습니다.",
          });
        }
      },

      clearLiveSession: () => {
        set({
          appMode: "prep",
          liveSession: null,
          liveFollowUpLoadingId: null,
          liveSummaryLoading: false,
          liveSummaryError: null,
          errorMessage: null,
        });
      },

      getLiveReportMarkdown: () => {
        const { candidateName, targetRole, liveSession } = get();
        if (!liveSession) return "";

        const dateStr = new Date(liveSession.startedAt).toLocaleString("ko-KR");
        let md = `# [실시간 면접 리포트] ${candidateName || "지원자"} (${targetRole || "직무 미상"})\n\n`;
        md += `> 진행 일시: ${dateStr} | 총 소요 시간: ${formatDuration(liveSession.totalElapsedSec)} | 진행 문항: ${liveSession.items.length}개\n\n`;

        const report = liveSession.summaryReport;
        if (report) {
          md += `## 1. 근거 중심 종합 요약\n\n`;
          md += `${report.overall_summary}\n\n`;

          if (report.verified_strengths.length > 0) {
            md += `### 검증된 강점\n`;
            report.verified_strengths.forEach((s) => {
              md += `- ${s}\n`;
            });
            md += `\n`;
          }

          if (report.risks_and_gaps.length > 0) {
            md += `### 추가 확인 필요 리스크 및 미검증 영역\n`;
            report.risks_and_gaps.forEach((r) => {
              md += `- ${r}\n`;
            });
            md += `\n`;
          }
        }

        md += `---\n\n## 2. 문항별 상세 기록\n\n`;
        liveSession.items.forEach((item, idx) => {
          const vLabel = VERIFICATION_LABEL_KO[item.verificationState];
          const sLabel = STATUS_LABEL_KO[item.status];
          const badge = item.isAdHoc ? " [즉석 질문]" : "";
          md += `### Q${idx + 1}. ${item.card.question}${badge}\n\n`;
          md += `- **진행 상태**: ${sLabel} | **검증 상태**: ${vLabel} | **소요 시간**: ${formatDuration(item.elapsedSec)}\n`;
          if (item.card.jd_requirement) {
            md += `- **관련 요건**: ${item.card.jd_requirement}\n`;
          }
          if (item.card.source_quote) {
            md += `- **자소서 근거**: "${item.card.source_quote}"\n`;
          }
          md += `- **지원자 답변 메모**:\n  ${item.answerMemo.trim() ? item.answerMemo.trim().replace(/\n/g, "\n  ") : "(기록 없음)"}\n`;

          const qSummary = report?.question_summaries.find((q) => q.question_id === item.card.id);
          if (qSummary) {
            md += `- **AI 핵심 요약**: ${qSummary.key_takeaway}\n`;
            if (qSummary.evidence_note) {
              md += `- **검증 근거 메모**: ${qSummary.evidence_note}\n`;
            }
          }

          if (item.thread.length > 0) {
            md += `\n#### 진행한 꼬리질문 스레드\n`;
            item.thread.forEach((turn, tIdx) => {
              md += `${tIdx + 1}. **[${turn.direction_label}]** ${turn.followup_question}\n`;
              md += `   - **답변 메모**: ${turn.answer_memo.trim() || "(기록 없음)"}\n`;
              if (turn.is_inferred) {
                md += `   - ⚠️ *자소서 외 추론 검증*: ${turn.inference_note || "추가 확인 필요"}\n`;
              }
            });
          }
          md += `\n`;
        });

        return md.trim();
      },
    }),
    {
      name: "interview-kit-live-v1",
      partialize: (state) => ({
        sessionSnapshotId: state.sessionSnapshotId,
        requestId: state.requestId,
        isSample: state.isSample,
        hasJd: state.hasJd,
        candidateName: state.candidateName,
        targetRole: state.targetRole,
        coverLetter: state.coverLetter,
        jd: state.jd,
        questions: state.questions,
        selectedQuestionIds: state.selectedQuestionIds,
        followUpsByQuestionId: state.followUpsByQuestionId,
        appMode: state.appMode,
        liveSession: state.liveSession,
        timings: state.timings,
      }),
    }
  )
);
