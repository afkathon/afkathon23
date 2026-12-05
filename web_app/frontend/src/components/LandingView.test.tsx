import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingView } from './LandingView';
import { useInterviewStore } from '../store/interviewStore';

describe('LandingView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useInterviewStore.getState().resetSession({ keepFormInputs: false });
  });

  it('두 개의 진입점 버튼과 외부 AI 모델 전송 안내 문구를 렌더링한다', async () => {
    const user = userEvent.setup();
    const onStartSample = vi.fn();
    const onStartCustom = vi.fn();

    render(<LandingView onStartSample={onStartSample} onStartCustom={onStartCustom} />);

    expect(screen.getByText(/문서가 외부 AI 모델로 전송됩니다/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /샘플로 체험하기/ }));
    expect(onStartSample).toHaveBeenCalledWith('pm_sample');

    await user.click(screen.getByRole('button', { name: /내 자료로 시작하기/ }));
    expect(onStartCustom).toHaveBeenCalledTimes(1);
  });
});
