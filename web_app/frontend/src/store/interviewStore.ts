import { create } from "zustand";
import { FollowUpResponseData, QuestionCardData } from "../types";
import { analyzeDocuments, fetchSampleData, requestFollowUp } from "../api/client";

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

  // 질문 및 카드 데이터
  questions: QuestionCardData[];
  selectedQuestionIds: string[];
  followUpsByQuestionId: Record<string, FollowUpResponseData>;

  // 타이밍 및 로딩 상태
  timings: { parse_ms: number; llm_ms: number; verify_ms: number } | null;
  isLoading: boolean;
  loadingStep: string;
  errorMessage: string | null;

  // 꼬리질문 로딩 상태 (카드별)
  followUpLoadingId: string | null;

  // 모바일 시트 열림 상태
  isMobileSheetOpen: boolean;
  setMobileSheetOpen: (open: boolean) => void;

  // 액션
  loadSample: (type: "pm" | "backend" | "frontend") => Promise<void>;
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
}

export const useInterviewStore = create<InterviewState>((set, get) => ({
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
  timings: null,
  isLoading: false,
  loadingStep: "",
  errorMessage: null,
  followUpLoadingId: null,
  isMobileSheetOpen: false,

  setMobileSheetOpen: (open) => set({ isMobileSheetOpen: open }),

  loadSample: async (type: "pm" | "backend" | "frontend") => {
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
        // 새 지원자 전환 시 이전 선택 및 꼬리질문 전면 초기화 (자료 일관성 보장)
        selectedQuestionIds: data.questions.slice(0, 3).map((q) => q.id),
        followUpsByQuestionId: {},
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
        // 새 분석 결과 수신 시 기존 선택 초기화, 상위 3개 자동 선택
        selectedQuestionIds: data.questions.slice(0, 3).map((q) => q.id),
        followUpsByQuestionId: {},
        timings: data.timings_ms,
        isLoading: false,
        loadingStep: "",
      });
    } catch (err: any) {
      // 분석 실패 시 입력 폼 값은 유지하고 에러만 표시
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
    const { coverLetter, jd, followUpsByQuestionId } = get();
    // 이미 캐시되어 있다면 스킵
    if (followUpsByQuestionId[card.id]) return;

    set({ followUpLoadingId: card.id });
    try {
      const followup = await requestFollowUp({
        card,
        coverLetter,
        jd,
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
      timings: null,
      isLoading: false,
      loadingStep: "",
      errorMessage: null,
      isMobileSheetOpen: false,
    });
  },

  getFormattedMarkdown: () => {
    const { candidateName, targetRole, questions, selectedQuestionIds, followUpsByQuestionId } = get();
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
}));
