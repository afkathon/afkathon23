export interface QuestionCardData {
  id: string;
  question: string;
  jd_requirement: string;
  source_quote: string;
  quote_verified: boolean;
  verification_point: string;
}

export interface TimingsMs {
  parse_ms: number;
  llm_ms: number;
  verify_ms: number;
}

export interface AnalyzeResponseData {
  request_id: string;
  session_snapshot_id: string;
  is_sample: boolean;
  has_jd: boolean;
  candidate_name: string;
  target_role: string;
  questions: QuestionCardData[];
  timings_ms: TimingsMs;
  cover_letter?: string;
  jd?: string;
}

export interface FollowUpResponseData {
  question_id: string;
  followup_question: string;
  intent: string;
  verification_point: string;
  is_inferred: boolean;
  inference_note: string;
  source_quote: string;
  quote_verified: boolean;
}

export type AppMode = "prep" | "live" | "report";
export type VerificationState = "unverified" | "sufficient" | "needs_followup";
export type QuestionRunStatus = "pending" | "completed" | "skipped";
export type FollowUpDirection = "evidence" | "blindspot" | "expansion";

export interface LiveThreadTurn {
  id: string;
  direction: FollowUpDirection;
  direction_label: string;
  followup_question: string;
  intent: string;
  verification_point: string;
  is_inferred: boolean;
  inference_note: string;
  source_quote: string;
  quote_verified: boolean;
  answer_memo: string;
}

export interface LiveFollowUpSuggestion {
  id: string;
  direction: FollowUpDirection;
  direction_label: string;
  followup_question: string;
  intent: string;
  verification_point: string;
  is_inferred: boolean;
  inference_note: string;
  source_quote: string;
  quote_verified: boolean;
}

export interface LiveFollowUpResponseData {
  question_id: string;
  suggestions: LiveFollowUpSuggestion[];
  llm_ms: number;
}

export interface LiveQuestionItem {
  card: QuestionCardData;
  isAdHoc: boolean;
  status: QuestionRunStatus;
  verificationState: VerificationState;
  answerMemo: string;
  elapsedSec: number;
  thread: LiveThreadTurn[];
  suggestions: LiveFollowUpSuggestion[];
  suggestionsUpdatedAt: string | null;
}

export interface LiveQuestionSummaryItem {
  question_id: string;
  question: string;
  verification_state: VerificationState;
  key_takeaway: string;
  evidence_note: string;
}

export interface LiveSummaryResponseData {
  overall_summary: string;
  verified_strengths: string[];
  risks_and_gaps: string[];
  question_summaries: LiveQuestionSummaryItem[];
  llm_ms: number;
}

export interface LiveSessionState {
  startedAt: string;
  endedAt: string | null;
  totalElapsedSec: number;
  isTimerPaused: boolean;
  activeQuestionId: string;
  items: LiveQuestionItem[];
  summaryReport: LiveSummaryResponseData | null;
}
