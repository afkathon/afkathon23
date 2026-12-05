import {
  AnalyzeResponseData,
  FollowUpResponseData,
  LiveFollowUpResponseData,
  LiveQuestionItem,
  LiveSummaryResponseData,
  LiveThreadTurn,
  QuestionCardData,
} from "../types";

const API_BASE = "";

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const errJson = await res.json();
    if (errJson.detail) {
      return typeof errJson.detail === "string"
        ? errJson.detail
        : JSON.stringify(errJson.detail);
    }
  } catch {
    // ignore
  }
  return fallback;
}

export async function fetchSampleData(sampleType: "pm" | "backend"): Promise<AnalyzeResponseData> {
  const filename = sampleType === "pm" ? "pm_sample.json" : "backend_sample.json";
  const res = await fetch(`/samples/${filename}`);
  if (!res.ok) {
    throw new Error(`샘플 데이터를 불러올 수 없습니다 (${res.status})`);
  }
  return res.json();
}

export async function analyzeDocuments(params: {
  file?: File | null;
  coverLetterText?: string;
  jdText?: string;
  apiKey?: string;
}): Promise<AnalyzeResponseData> {
  const formData = new FormData();
  if (params.file) {
    formData.append("file", params.file);
  }
  if (params.coverLetterText) {
    formData.append("cover_letter_text", params.coverLetterText);
  }
  if (params.jdText) {
    formData.append("jd_text", params.jdText);
  }
  if (params.apiKey) {
    formData.append("api_key", params.apiKey);
  }

  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "분석 요청에 실패했습니다."));
  }

  const data: AnalyzeResponseData = await res.json();
  // 백엔드에서 추출된 원문(cover_letter)이 있으면 우선 사용
  if (!data.cover_letter) {
    data.cover_letter = params.coverLetterText || (params.file ? `[파일 첨부: ${params.file.name}]` : "");
  }
  data.jd = params.jdText || "";
  return data;
}

export async function requestFollowUp(params: {
  card: QuestionCardData;
  coverLetter: string;
  jd?: string;
  apiKey?: string;
}): Promise<FollowUpResponseData> {
  const res = await fetch(`${API_BASE}/api/followup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      card: params.card,
      cover_letter: params.coverLetter,
      jd: params.jd || "",
      api_key: params.apiKey || undefined,
    }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "꼬리질문 생성 실패"));
  }

  return res.json();
}

export async function requestLiveFollowUps(params: {
  card: QuestionCardData;
  answerMemo: string;
  coverLetter: string;
  jd?: string;
  thread: LiveThreadTurn[];
  apiKey?: string;
}): Promise<LiveFollowUpResponseData> {
  const res = await fetch(`${API_BASE}/api/live/followup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      card: params.card,
      answer_memo: params.answerMemo,
      cover_letter: params.coverLetter || "",
      jd: params.jd || "",
      thread: params.thread,
      api_key: params.apiKey || undefined,
    }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "실시간 꼬리질문 생성에 실패했습니다."));
  }

  return res.json();
}

export async function requestLiveSummary(params: {
  candidateName: string;
  targetRole: string;
  coverLetter: string;
  jd?: string;
  totalElapsedSec: number;
  items: LiveQuestionItem[];
  apiKey?: string;
}): Promise<LiveSummaryResponseData> {
  const res = await fetch(`${API_BASE}/api/live/summary`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      candidate_name: params.candidateName || "지원자",
      target_role: params.targetRole || "직무 미상",
      cover_letter: params.coverLetter || "",
      jd: params.jd || "",
      total_elapsed_sec: params.totalElapsedSec,
      records: params.items.map((item) => ({
        question_id: item.card.id,
        question: item.card.question,
        jd_requirement: item.card.jd_requirement,
        verification_point: item.card.verification_point,
        status: item.status,
        verification_state: item.verificationState,
        answer_memo: item.answerMemo,
        elapsed_sec: item.elapsedSec,
        is_ad_hoc: item.isAdHoc,
        thread: item.thread,
      })),
      api_key: params.apiKey || undefined,
    }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "면접 요약 리포트 생성에 실패했습니다."));
  }

  return res.json();
}
