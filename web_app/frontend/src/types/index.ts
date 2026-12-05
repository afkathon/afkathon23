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
