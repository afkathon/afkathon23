import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { InterviewLayout } from '../web_app/frontend/src/App';
import type { SheetData, SheetQuestion, SheetFollowUp } from '../web_app/frontend/src/components/InterviewSheet';

// Fictional fixture, not the official Agent 3 dataset. No external AI calls.
const questions: SheetQuestion[] = [
 {id:'q1',question:'결제 전환율 14% 개선은 어떤 기준으로 계산했고, 화면 변경의 효과를 다른 요인과 어떻게 구분했나요?',jd_requirement:'A/B 테스트 설계 및 성과 검증',source_quote:'실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.',quote_verified:true,verification_point:'상대 개선율인지, 비교 기간과 대조군이 있었는지 확인'},
 {id:'q2',question:'팀 내 요구사항의 우선순위를 어떻게 결정했나요?',jd_requirement:'이해관계자 조율',source_quote:'사용자 의견을 정리하여 개발팀과 우선순위를 논의했습니다.',quote_verified:true,verification_point:'충돌한 요구와 의사결정 기준 확인'},
 {id:'q3',question:'일정이 지연될 때 어떤 기준으로 범위를 조정했나요?',jd_requirement:'프로젝트 일정 관리',source_quote:'검증되지 않은 가상 원문 — 출력 금지',quote_verified:false,verification_point:'기존 계획과 실제 조정 내용 확인'},
 {id:'q4',question:'배포 이후 성과를 어떻게 추적했나요?',jd_requirement:'지표 기반 개선',source_quote:'실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.',quote_verified:true,verification_point:'추적 기간과 데이터 출처 확인'},
 {id:'q5',question:'개발팀과 의견이 다를 때 어떻게 합의했나요?',jd_requirement:'협업 및 커뮤니케이션',source_quote:'사용자 의견을 정리하여 개발팀과 우선순위를 논의했습니다.',quote_verified:true,verification_point:'합의 결과와 본인의 역할 확인'},
];
const other: SheetQuestion[] = [{id:'q1',question:'장애 원인을 어떤 순서로 분석했나요?',quote_verified:true,source_quote:'장애 원인을 로그로 분석했습니다.',verification_point:'로그 수집 방식 및 검증 과정 확인'}];
const cardStyle = {background:'#fff',border:'1px solid #dce3eb',borderRadius:14,padding:20,marginBottom:16};
function Preview(){
 const [version,setVersion]=useState(1);
 const [isOther,setOther]=useState(false);
 const [ids,setIds]=useState<string[]>([]);
 const [followups,setFollowups]=useState<Record<string,SheetFollowUp[]>>({});
 const [error,setError]=useState('');
 const data:SheetData={sessionSnapshotId:`fixture-${version}`,candidateName:isOther?'이서연':'강민재',targetRole:isOther?'백엔드 개발자':'IT 서비스 기획자 (PM)',hasJd:!isOther,questions:isOther?other:questions,selectedIds:ids,followupsByQuestionId:followups};
 function toggle(id:string){setIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
 function change(){setOther(v=>!v);setVersion(v=>v+1);setIds([]);setFollowups({});setError('');}
 function follow(q:SheetQuestion){setError('');setFollowups(old=>({...old,[q.id]:[{question:'구체적인 판단 기준과 검증 방법을 설명해 주세요.',is_inferred:true}]}));}
 return <InterviewLayout sheet={{...data,onRemove:toggle}} header={<><div style={{fontSize:12,color:'#536478'}}>AGENT 5 · 독립 UI 검증 / 가상 샘플</div><h1 style={{margin:'8px 0'}}>AI Interview Prep</h1><p>실제 AI 분석이 아닌 고정 샘플을 사용합니다.</p><button onClick={change}>다른 지원자로 전환</button></>}>
 <h2>추천 면접 질문</h2><p role="status">{error}</p>
 {data.questions.map(q=><article key={q.id} style={cardStyle}><label style={{display:'flex',gap:10,alignItems:'start'}}><input type="checkbox" checked={ids.includes(q.id)} onChange={()=>toggle(q.id)}/><strong>{q.question}</strong></label><p style={{fontSize:13,color:'#536478'}}>{data.hasJd?q.jd_requirement:'JD 미제공'}</p><details><summary>근거 보기</summary><p>{q.quote_verified?q.source_quote:'검증된 원문 인용 없음'}</p><p>{q.verification_point}</p></details><div style={{marginTop:12,display:'flex',gap:8,flexWrap:'wrap'}}><button onClick={()=>follow(q)}>이 질문 더 파보기</button><button onClick={()=>setError('꼬리질문 생성 실패 (가상 테스트)')}>실패 테스트</button></div></article>)}
 </InterviewLayout>
}
createRoot(document.getElementById('root')!).render(<Preview/>);
