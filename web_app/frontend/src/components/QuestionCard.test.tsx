import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuestionCard } from './QuestionCard';
import type { QuestionCardData } from '../types/interview';

const VERIFIED_CARD: QuestionCardData = {
  id: 'q1',
  question: '결제 전환율 14% 개선은 어떤 기준으로 계산했나요?',
  jd_requirement: 'A/B 테스트 설계 경험',
  source_quote: '실제 배포 후 결제 전환율을 14% 개선한 경험이 있습니다.',
  quote_verified: true,
  verification_point: '비교 기간과 대조군 유무를 확인하세요.',
};

const UNVERIFIED_CARD: QuestionCardData = {
  id: 'q2',
  question: '장애 대응 프로세스를 어떻게 개선했나요?',
  jd_requirement: '',
  source_quote: '',
  quote_verified: false,
  verification_point: '구체적 지표 변화 확인 필요',
};

describe('QuestionCard', () => {
  it('검증된 카드의 근거 보기를 펼치면 원문 인용이 표시된다', async () => {
    const user = userEvent.setup();
    const onToggleSelect = vi.fn();

    render(
      <QuestionCard
        card={VERIFIED_CARD}
        index={0}
        isSelected={false}
        onToggleSelect={onToggleSelect}
      />,
    );

    expect(screen.getByText('A/B 테스트 설계 경험')).toBeInTheDocument();
    expect(screen.queryByText(/실제 배포 후 결제 전환율/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /근거 보기/ }));
    expect(screen.getByText(/실제 배포 후 결제 전환율/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '면접지에 담기' }));
    expect(onToggleSelect).toHaveBeenCalledWith('q1');
  });

  it('원문 인용이 검증되지 않은 카드는 불가 안내를 표시하고 꼬리질문 실패 시 알림을 띄운다', async () => {
    const user = userEvent.setup();
    const onFetchFollowUp = vi.fn();

    render(
      <QuestionCard
        card={UNVERIFIED_CARD}
        isSelected={true}
        followupError="꼬리질문 생성에 실패했습니다."
        onFetchFollowUp={onFetchFollowUp}
      />,
    );

    await user.click(screen.getByRole('button', { name: /근거 보기/ }));
    expect(
      screen.getByText(/원문에서 직접 인용할 수 있는 문장을 찾지 못해/),
    ).toBeInTheDocument();

    expect(screen.getByRole('alert')).toHaveTextContent('꼬리질문 생성에 실패했습니다.');
    await user.click(screen.getByRole('button', { name: /이 질문 더 파보기/ }));
    expect(onFetchFollowUp).toHaveBeenCalledWith('q2');
  });
});
