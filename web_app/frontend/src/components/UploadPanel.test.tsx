import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as interviewApi from '../api/interviewApi';
import { UploadPanel } from './UploadPanel';
import { useInterviewStore } from '../store/interviewStore';

describe('UploadPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useInterviewStore.getState().resetSession({ keepFormInputs: false, nextViewMode: 'upload' });
  });

  it('분석 실패 시 입력한 텍스트를 보존하고 재시도 버튼을 표시한다', async () => {
    const user = userEvent.setup();
    vi.spyOn(interviewApi, 'analyzeCandidate').mockRejectedValueOnce(
      new Error('분석 요청 시간 초과'),
    );

    render(<UploadPanel />);

    const coverInput = screen.getByLabelText(/합격자소서 텍스트/);
    const jdInput = screen.getByLabelText(/채용 공고 \(JD\)/);

    await user.type(coverInput, '내 자소서 내용');
    await user.type(jdInput, 'PM 채용 공고');
    await user.click(screen.getByRole('button', { name: '질문 생성하기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('분석 요청 시간 초과');
    expect(screen.getByRole('button', { name: '재시도' })).toBeInTheDocument();
    expect(coverInput).toHaveValue('내 자소서 내용');
    expect(jdInput).toHaveValue('PM 채용 공고');
  });
});
