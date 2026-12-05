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

export interface AnalyzeResponse {
  request_id: string;
  session_snapshot_id: string;
  is_sample: boolean;
  has_jd: boolean;
  candidate_name: string;
  target_role: string;
  questions: QuestionCardData[];
  timings_ms: TimingsMs;
}

export interface FollowUpItem {
  question: string;
  intent: string;
  is_inferred: boolean;
}

export interface FollowUpResponse {
  request_id: string;
  question_id: string;
  followups: FollowUpItem[];
}

export type SampleName = 'pm_sample' | 'backend_sample';

export type AnalyzeStage = 'idle' | 'extracting' | 'generating' | 'done' | 'error';

export interface CandidateInfo {
  candidateName: string;
  targetRole: string;
  isSample: boolean;
  hasJd: boolean;
}

export interface FormInputs {
  coverLetterText: string;
  jdText: string;
  selectedFile: File | null;
}

export interface AnalyzeCandidatePayload {
  file?: File | null;
  coverLetterText?: string;
  jdText?: string;
}

export interface FollowUpRequestPayload {
  session_snapshot_id: string;
  card: QuestionCardData;
  is_inferred?: boolean;
}
