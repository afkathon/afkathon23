import { StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { LandingView } from './components/LandingView';
import { QuestionCard } from './components/QuestionCard';
import { UploadPanel } from './components/UploadPanel';
import { useInterviewStore } from './store/interviewStore';
import type { AnalyzeResponse } from './types/interview';

const appModules = import.meta.glob<{ default: ComponentType }>('./App.tsx', {
  eager: true,
});
const App = appModules['./App.tsx']?.default;

const PREVIEW_SAMPLE_FALLBACK: AnalyzeResponse = {
  request_id: 'req_preview_sample',
  session_snapshot_id: 'snap_preview_pm',
  is_sample: true,
  has_jd: true,
  candidate_name: '강민재',
  target_role: 'IT 서비스 기획자 (PM)',
  questions: [
    {
      id: 'q1',
      question:
        '결제 전환율 14% 개선은 어떤 기준으로 계산했고, 화면 변경의 효과를 다른 요인과 어떻게 구분했나요?',
      jd_requirement: 'A/B 테스트 설계 및 통계적 성과 검증 경험',
      source_quote:
        '이를 바탕으로 화면 흐름과 안내 문구 개선안을 정리해 제안했고, 실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.',
      quote_verified: true,
      verification_point:
        '자소서에는 상대 개선율인지, 비교 기간은 얼마인지, 대조군을 뒀는지가 기재되어 있지 않다.',
    },
    {
      id: 'q2',
      question:
        'MVP 스코프에서 기능을 제외할 때 개발팀과 어떤 우선순위 기준으로 합의했나요?',
      jd_requirement: '개발자·디자이너와 협업하여 2~4주 단위 빠른 MVP 실험 및 배포 리딩',
      source_quote:
        '개발자의 일정을 존중하며 MVP 스코프에서 뺄 수 있는 기능을 빠르게 합의하고 대안 UX를 제시했습니다.',
      quote_verified: true,
      verification_point:
        '실제 제외한 기능의 비즈니스 임팩트와 사후 보완 여부를 확인할 필요가 있다.',
    },
    {
      id: 'q3',
      question:
        '대규모 트래픽 상황이나 다수 이해관계자 간 충돌 시에도 비동기 문서화 방식이 유효했나요?',
      jd_requirement: '명확한 문서화 및 유관 부서와의 원활한 커뮤니케이션 역량',
      source_quote: '',
      quote_verified: false,
      verification_point:
        '갈등 조율 과정의 구체적 사례가 자소서에 부족해 추가 질의가 필요하다.',
    },
  ],
  timings_ms: { parse_ms: 15, llm_ms: 0, verify_ms: 2 },
};

function Agent4PreviewShell() {
  const viewMode = useInterviewStore((state) => state.viewMode);
  const candidateInfo = useInterviewStore((state) => state.candidateInfo);
  const questions = useInterviewStore((state) => state.questions);
  const selectedIds = useInterviewStore((state) => state.selectedIds);
  const loadSample = useInterviewStore((state) => state.loadSample);
  const resetSession = useInterviewStore((state) => state.resetSession);
  const setViewMode = useInterviewStore((state) => state.setViewMode);

  const handlePreviewSample = async () => {
    await loadSample('pm_sample');
    const state = useInterviewStore.getState();
    if (state.analyzeStage === 'error') {
      useInterviewStore.setState({
        sessionSnapshotId: PREVIEW_SAMPLE_FALLBACK.session_snapshot_id,
        candidateInfo: {
          candidateName: PREVIEW_SAMPLE_FALLBACK.candidate_name,
          targetRole: PREVIEW_SAMPLE_FALLBACK.target_role,
          isSample: true,
          hasJd: true,
        },
        questions: PREVIEW_SAMPLE_FALLBACK.questions,
        selectedIds: [],
        followupsByQuestionId: {},
        followupLoadingIds: {},
        followupErrors: {},
        analyzeStage: 'done',
        analyzeError: null,
        timingsMs: PREVIEW_SAMPLE_FALLBACK.timings_ms,
        viewMode: 'workspace',
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
              Agent 4 Preview
            </span>
            <span className="text-sm font-semibold text-slate-800">
              1분 면접지 메이커 (코어 UI 미리보기)
            </span>
          </div>
          {viewMode !== 'landing' ? (
            <button
              type="button"
              onClick={() => resetSession({ keepFormInputs: true, nextViewMode: 'landing' })}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              처음 화면으로
            </button>
          ) : null}
        </div>
      </header>

      <main>
        {viewMode === 'landing' ? (
          <LandingView
            onStartSample={() => void handlePreviewSample()}
            onStartCustom={() => setViewMode('upload')}
          />
        ) : null}

        {viewMode === 'upload' ? (
          <UploadPanel onBack={() => setViewMode('landing')} />
        ) : null}

        {viewMode === 'workspace' ? (
          <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-semibold text-indigo-600">
                  {candidateInfo?.isSample ? '샘플 지원자' : '분석 완료'}
                </p>
                <h2 className="text-xl font-bold text-slate-900">
                  {candidateInfo?.candidateName} · {candidateInfo?.targetRole}
                </h2>
              </div>
              <div className="rounded-xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
                선택한 질문 {selectedIds.length} / 3
              </div>
            </div>

            <div className="space-y-4">
              {questions.map((card, idx) => (
                <QuestionCard key={card.id} card={card} index={idx} />
              ))}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{App ? <App /> : <Agent4PreviewShell />}</StrictMode>,
);
