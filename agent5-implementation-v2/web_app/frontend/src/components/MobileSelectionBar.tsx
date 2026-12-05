import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export interface MobileSelectionBarProps {
  count: number;
  sessionSnapshotId: string;
  children: ReactNode;
}
export default function MobileSelectionBar({ count, sessionSnapshotId, children }: MobileSelectionBarProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scroll = useRef(0);
  const bodyOverflow = useRef('');
  const active = useRef(false);
  const titleId = useId();
  const restore = (focus = true) => {
    if (!active.current) return;
    active.current = false;
    document.body.style.overflow = bodyOverflow.current;
    if (focus) {
      trigger.current?.focus({ preventScroll: true });
      window.scrollTo({ top: scroll.current, behavior: 'instant' });
    }
  };
  const close = () => { dialog.current?.close(); restore(); };
  const open = () => {
    if (!dialog.current || dialog.current.open) return;
    scroll.current = window.scrollY;
    bodyOverflow.current = document.body.style.overflow;
    dialog.current.showModal();
    active.current = true;
    document.body.style.overflow = 'hidden';
  };
  useEffect(() => {
    // Never retain the previous candidate's open sheet or scroll position.
    if (dialog.current?.open) { dialog.current.close(); restore(false); }
  }, [sessionSnapshotId]);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 900px)');
    const onResize = () => { if (media.matches && dialog.current?.open) { dialog.current.close(); restore(false); } };
    media.addEventListener('change', onResize);
    return () => { media.removeEventListener('change', onResize); restore(false); };
  }, []);
  return <div className="a5-mobile">
    <div className="a5-bottom-bar"><button ref={trigger} type="button" onClick={open} aria-haspopup="dialog">선택한 질문 {count}/3 보기 <span aria-hidden="true">↑</span></button></div>
    <dialog ref={dialog} className="a5-drawer" aria-labelledby={titleId} onClose={() => restore()} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
      <div className="a5-drawer-inner"><div className="a5-drawer-head"><h2 id={titleId}>선택한 면접 질문</h2><button type="button" onClick={close} aria-label="면접지 닫기">닫기 ×</button></div>{children}</div>
    </dialog>
  </div>;
}
