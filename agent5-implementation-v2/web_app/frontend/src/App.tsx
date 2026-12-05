import type { ReactNode } from 'react';
import InterviewSheet, { getSelectedQuestions } from './components/InterviewSheet';
import type { InterviewSheetProps } from './components/InterviewSheet';
import MobileSelectionBar from './components/MobileSelectionBar';

// Integration point: Agent 4 supplies current snapshot and already-rendered main UI.
// No duplicated store, API calls, or competing state ownership.
export interface AppProps {
  children: ReactNode;
  sheet: InterviewSheetProps | null;
  header?: ReactNode;
}
export function InterviewLayout({ children, sheet, header }: AppProps) {
  return <div className="a5-app">
    <style>{styles}</style>
    {header && <header className="a5-header">{header}</header>}
    <div className={`a5-layout${sheet ? ' a5-layout-with-sheet' : ''}`}>
      <main className="a5-main">{children}</main>
      {sheet && <aside className="a5-desktop-sheet" aria-label="면접지 미리보기"><InterviewSheet key={sheet.sessionSnapshotId} {...sheet}/></aside>}
    </div>
    {sheet && <MobileSelectionBar key={sheet.sessionSnapshotId} count={getSelectedQuestions(sheet).length} sessionSnapshotId={sheet.sessionSnapshotId}><InterviewSheet key={sheet.sessionSnapshotId} {...sheet} compact/></MobileSelectionBar>}
  </div>;
}

export default InterviewLayout;

const styles = `
.a5-app{--a5-border:#dce3eb;--a5-surface:#fff;--a5-muted:#536478;--a5-accent:#245bc4;max-width:1440px;margin:0 auto;padding:24px;box-sizing:border-box;color:#172638}
.a5-app *{box-sizing:border-box}.a5-header{margin-bottom:20px}.a5-layout{display:grid;gap:24px;align-items:start}.a5-main{min-width:0}.a5-desktop-sheet{display:none;min-width:0}
.a5-sheet{background:var(--a5-surface);border:1px solid var(--a5-border);border-radius:14px;padding:18px;overflow-wrap:anywhere}.a5-sheet-head,.a5-question-head,.a5-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.a5-sheet h2,.a5-drawer h2{font-size:19px;margin:0 0 6px}.a5-sheet h3{font-size:15px;font-weight:650;margin:0}.a5-sheet h4{font-size:13px;margin:12px 0 5px}.a5-sheet-head p,.a5-muted{font-size:12px;color:var(--a5-muted);margin:4px 0}.a5-sheet-head strong{font-size:17px;color:var(--a5-accent);white-space:nowrap}.a5-empty{padding:20px 6px;text-align:center;color:var(--a5-muted);font-size:14px}.a5-sheet-list{list-style:none;padding:0;margin:14px 0}.a5-sheet-list>li{border-top:1px solid var(--a5-border);padding:14px 0}.a5-sheet dl{font-size:13px;margin:10px 0}.a5-sheet dt{font-weight:650;margin-top:10px;color:var(--a5-muted)}.a5-sheet dd{margin:4px 0;white-space:pre-wrap}.a5-sheet blockquote{margin:5px 0;padding:7px 10px;border-left:3px solid #a8bad8;background:#f4f7fb;white-space:pre-wrap}.a5-sheet ul{padding-left:20px;font-size:13px}.a5-sheet small{color:var(--a5-muted)}
.a5-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.a5-app button:focus-visible{outline:3px solid #84adf9;outline-offset:2px}.a5-sheet button,.a5-drawer-head button,.a5-bottom-bar button{font:inherit;font-size:13px;border:1px solid var(--a5-border);border-radius:8px;padding:9px 12px;cursor:pointer;background:#fff;color:#172638;white-space:nowrap}.a5-actions button:first-child,.a5-bottom-bar button{background:var(--a5-accent);color:white;border-color:var(--a5-accent)}.a5-sheet button:disabled{opacity:.45;cursor:not-allowed}.a5-mobile{display:block}.a5-layout-with-sheet{padding-bottom:calc(78px + env(safe-area-inset-bottom, 0px))}.a5-bottom-bar{position:fixed;bottom:0;left:0;right:0;padding:10px 16px calc(10px + env(safe-area-inset-bottom, 0px));background:#fff;border-top:1px solid var(--a5-border);z-index:30}.a5-bottom-bar button{width:100%;display:flex;justify-content:space-between;font-weight:650;font-size:15px;padding:13px}.a5-drawer{position:fixed;inset:auto 0 0;margin:0;width:100%;max-width:none;max-height:85dvh;border:0;border-radius:18px 18px 0 0;background:#fff;color:#172638;padding:0;overflow:auto;overscroll-behavior:contain}.a5-drawer::backdrop{background:#17263888}.a5-drawer-inner{padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px))}.a5-drawer-head{align-items:center;margin-bottom:12px}
@media(min-width:900px){.a5-layout-with-sheet{grid-template-columns:minmax(0,1fr) minmax(320px,390px);padding-bottom:0}.a5-desktop-sheet{display:block;position:sticky;top:20px;max-height:calc(100dvh - 40px);overflow:auto}.a5-mobile{display:none}}
@media(max-width:599px){.a5-app{padding:14px}}
`;
