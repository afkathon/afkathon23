import { useEffect, useState } from 'react';

// Structural UI boundary; adapt the shared Agent 4 store at the App boundary.
export interface SheetQuestion {
  id: string;
  question: string;
  jd_requirement?: string | null;
  source_quote?: string | null;
  quote_verified: boolean;
  verification_point?: string | null;
}
export interface SheetFollowUp {
  question: string;
  is_inferred?: boolean;
  source_quote?: string | null;
  quote_verified?: boolean;
}
export interface SheetData {
  sessionSnapshotId: string;
  candidateName?: string | null;
  targetRole?: string | null;
  hasJd: boolean;
  questions: readonly SheetQuestion[];
  selectedIds: readonly string[];
  followupsByQuestionId?: Readonly<Record<string, readonly SheetFollowUp[] | undefined>>;
}
export interface InterviewSheetProps extends SheetData {
  onRemove?: (id: string) => void;
  compact?: boolean;
}

export function getSelectedQuestions(data: SheetData): SheetQuestion[] {
  const index = new Map(data.questions.map(q => [q.id, q]));
  return [...new Set(data.selectedIds)].flatMap(id => {
    const question = index.get(id);
    return question ? [question] : [];
  });
}

// Prevent user/LLM text from introducing Markdown headings, HTML or links.
const md = (value: string) => value.replace(/\r\n?/g, '\n')
  .replace(/[\\`*_{}\[\]()#+\-.!|<>~]/g, '\\$&').replace(/\n/g, '\n  ');
const verifiedQuote = (q: { source_quote?: string | null; quote_verified?: boolean }) =>
  q.quote_verified === true && q.source_quote?.trim() ? q.source_quote : '';

export function buildInterviewMarkdown(data: SheetData): string {
  const selected = getSelectedQuestions(data);
  const lines = ['# 면접지', '', `- 지원자: ${md(data.candidateName || '미기재')}`,
    `- 지원 직무: ${md(data.targetRole || '미기재')}`, `- 선택 질문: ${selected.length}/3`,
    `- JD: ${data.hasJd ? '제공됨' : '미제공'}`, '',
    '> 면접 준비용 자료입니다. 인용 검증은 원문 일치 여부만 뜻하며, 경험의 사실성이나 실제 역량을 보증하지 않습니다.', ''];
  selected.forEach((q, i) => {
    const quote = verifiedQuote(q);
    lines.push(`## ${i + 1}. ${md(q.question)}`, '',
      `- 관련 JD 요건: ${data.hasJd ? md(q.jd_requirement || '미기재') : 'JD 미제공'}`,
      `- 자소서 근거: ${quote ? md(quote) : '검증된 원문 인용 없음'}`,
      `- 확인할 점: ${md(q.verification_point || '미기재')}`);
    const followups = data.followupsByQuestionId?.[q.id] || [];
    if (followups.length) {
      lines.push('- 꼬리질문:');
      for (const f of followups) {
        const label = f.is_inferred === true ? ' [AI 추론]' : f.is_inferred === false ? '' : ' [추론 여부 미표시]';
        lines.push(`  - ${md(f.question)}${label}`);
        const fq = verifiedQuote(f);
        if (fq) lines.push(`    - 원문 근거: ${md(fq)}`);
      }
    } else lines.push('- 꼬리질문: 없음');
    lines.push('');
  });
  return lines.join('\n') + '\n';
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return; } catch { /* fallback */ }
  }
  const active = document.activeElement as HTMLElement | null;
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.cssText = 'position:fixed;left:-9999px;top:0';
  // A modal dialog makes the rest of the document inert.
  (document.querySelector('dialog[open]') || document.body).appendChild(el);
  try {
    el.select();
    if (!document.execCommand('copy')) throw new Error('copy failed');
  } finally { el.remove(); active?.focus({ preventScroll: true }); }
}

export default function InterviewSheet(props: InterviewSheetProps) {
  const selected = getSelectedQuestions(props);
  const [message, setMessage] = useState('');
  useEffect(() => { setMessage(''); }, [props.sessionSnapshotId]);
  const copy = async () => {
    try { await copyText(buildInterviewMarkdown(props)); setMessage('면접지를 복사했습니다.'); }
    catch { setMessage('복사할 수 없습니다. Markdown 다운로드를 이용해 주세요.'); }
  };
  const download = () => {
    const blob = new Blob([buildInterviewMarkdown(props)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const name = (props.candidateName?.trim() || '지원자').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 80);
    a.download = `면접지_${name}.md`;
    (document.querySelector('dialog[open]') || document.body).appendChild(a);
    a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('면접지 다운로드를 요청했습니다.');
  };
  return <section aria-label="선택한 면접 질문" className="a5-sheet">
    <header className="a5-sheet-head"><div><h2>면접지</h2><p>{props.candidateName || '지원자'} · {props.targetRole || '직무 미기재'}</p></div><strong>{selected.length}/3</strong></header>
    {selected.length > 3 && <p role="status" className="a5-muted">핵심 질문은 3개를 권장합니다.</p>}
    {!selected.length ? <p className="a5-empty">질문 카드에서 핵심 질문을 선택하면 면접지가 완성됩니다.</p> :
      <ol className="a5-sheet-list">{selected.map((q, i) => <li key={q.id}>
        <div className="a5-question-head"><h3>{i + 1}. {q.question}</h3>{props.onRemove && <button type="button" onClick={() => props.onRemove?.(q.id)} aria-label={`${i + 1}번 질문 선택 해제`}>제외</button>}</div>
        <dl><dt>관련 JD 요건</dt><dd>{props.hasJd ? q.jd_requirement || '미기재' : 'JD 미제공'}</dd>
          <dt>자소서 원문 근거</dt><dd>{verifiedQuote(q) ? <blockquote>{verifiedQuote(q)}</blockquote> : '검증된 원문 인용 없음'}</dd>
          <dt>확인할 점</dt><dd>{q.verification_point || '미기재'}</dd></dl>
        {!!props.followupsByQuestionId?.[q.id]?.length && <><h4>꼬리질문</h4><ul>{props.followupsByQuestionId[q.id]?.map((f, j) => <li key={j}>{f.question}{f.is_inferred === true && <small> [AI 추론]</small>}{f.is_inferred === undefined && <small> [추론 여부 미표시]</small>}{verifiedQuote(f) && <blockquote>{verifiedQuote(f)}</blockquote>}</li>)}</ul></>}
      </li>)}</ol>}
    <div className="a5-actions"><button type="button" disabled={!selected.length} onClick={copy}>면접지 복사</button><button type="button" disabled={!selected.length} onClick={download}>Markdown 다운로드</button></div>
    <p className="a5-muted" role="status" aria-live="polite">{message}</p>
    <p className="a5-muted">원문 일치 검증은 지원자의 실제 역량이나 경험의 사실성을 보증하지 않습니다.</p>
  </section>;
}
