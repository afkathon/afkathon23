import { AnalyzeResponseData, FollowUpResponseData, QuestionCardData } from "../types";

const API_BASE = "";

export async function fetchSampleData(sampleType: "pm" | "backend" | "frontend"): Promise<AnalyzeResponseData> {
  const filename =
    sampleType === "pm"
      ? "pm_sample.json"
      : sampleType === "backend"
      ? "backend_sample.json"
      : "frontend_sample.json";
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
    let errorMsg = "분석 요청에 실패했습니다.";
    try {
      const errJson = await res.json();
      if (errJson.detail) {
        errorMsg = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  const data: AnalyzeResponseData = await res.json();
  // 로컬 상태 보존을 위해 원문 전달
  data.cover_letter = params.coverLetterText || (params.file ? `[파일 첨부: ${params.file.name}]` : "");
  data.jd = params.jdText || "";
  return data;
}

export async function requestFollowUp(params: {
  card: QuestionCardData;
  coverLetter: string;
  jd?: string;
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
    }),
  });

  if (!res.ok) {
    let errorMsg = "꼬리질문 생성 실패";
    try {
      const errJson = await res.json();
      if (errJson.detail) errorMsg = errJson.detail;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  return res.json();
}
