import type {
  AnalyzeCandidatePayload,
  AnalyzeResponse,
  FollowUpRequestPayload,
  FollowUpResponse,
  SampleName,
} from '../types/interview';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseErrorResponse(res: Response, fallbackMessage: string): Promise<ApiError> {
  try {
    const data = (await res.json()) as {
      detail?: string | { message?: string; error_code?: string };
      message?: string;
      error_code?: string;
    };
    if (typeof data.detail === 'object' && data.detail !== null) {
      return new ApiError(
        data.detail.message || fallbackMessage,
        res.status,
        data.detail.error_code || 'API_ERROR',
      );
    }
    const message =
      (typeof data.detail === 'string' && data.detail) || data.message || fallbackMessage;
    return new ApiError(message, res.status, data.error_code || 'API_ERROR');
  } catch {
    return new ApiError(fallbackMessage, res.status, 'API_ERROR');
  }
}

export async function fetchSample(sampleName: SampleName): Promise<AnalyzeResponse> {
  const res = await fetch(`/samples/${sampleName}.json`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, '샘플 데이터를 불러오지 못했습니다.');
  }
  return (await res.json()) as AnalyzeResponse;
}

export async function analyzeCandidate(
  payload: AnalyzeCandidatePayload,
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  if (payload.file) {
    formData.append('file', payload.file);
  }
  if (payload.coverLetterText && payload.coverLetterText.trim()) {
    formData.append('cover_letter_text', payload.coverLetterText.trim());
  }
  if (payload.jdText && payload.jdText.trim()) {
    formData.append('jd_text', payload.jdText.trim());
  }

  const res = await fetch('/api/analyze', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, '자소서 분석 중 오류가 발생했습니다.');
  }
  return (await res.json()) as AnalyzeResponse;
}

export async function requestFollowUp(
  payload: FollowUpRequestPayload,
): Promise<FollowUpResponse> {
  const res = await fetch('/api/followup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      session_snapshot_id: payload.session_snapshot_id,
      card: payload.card,
      is_inferred: payload.is_inferred ?? false,
    }),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, '꼬리질문 생성에 실패했습니다.');
  }
  return (await res.json()) as FollowUpResponse;
}
