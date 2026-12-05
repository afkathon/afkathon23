"""합격자소서 기반 가상 면접 앱 (Streamlit 프로토타입)."""

from __future__ import annotations

import os
from datetime import datetime

import streamlit as st
from dotenv import load_dotenv

from llm_service import (
    DEFAULT_MODEL,
    analyze_candidate,
    generate_interview_reply,
    generate_interview_report,
)
from parser import extract_text_from_bytes
from samples import SAMPLE_PRESETS

load_dotenv()


def _init_session_state() -> None:
    defaults = {
        "cover_letter": "",
        "jd": "",
        "persona": None,
        "messages": [],
        "report": "",
        "selected_preset": "직접 입력",
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def _apply_preset(preset_name: str) -> None:
    if preset_name in SAMPLE_PRESETS:
        preset = SAMPLE_PRESETS[preset_name]
        st.session_state.cover_letter = preset["cover_letter"]
        st.session_state.jd = preset["jd"]
        st.session_state.persona = None
        st.session_state.messages = []
        st.session_state.report = ""


def main() -> None:
    st.set_page_config(
        page_title="합격자소서 가상 면접 — HR 사전 스크리닝",
        page_icon="🎙️",
        layout="wide",
    )
    _init_session_state()

    st.title("🎙️ 합격자소서 기반 가상 면접 (HR 사전 스크리닝)")
    st.caption(
        "서류 합격자의 자소서와 채용 공고(JD)를 기반으로 AI 지원자 페르소나와 사전 면접을 진행하고, "
        "실제 면접에서 확인할 검증 체크리스트를 도출합니다."
    )

    # ── 사이드바: API 설정, 자소서/JD 입력, 페르소나 카드 ──
    with st.sidebar:
        st.header("⚙️ 설정 및 지원자 입력")

        env_api_key = os.getenv("GEMINI_API_KEY", "")
        api_key = st.text_input(
            "Gemini API Key",
            value=env_api_key,
            type="password",
            help=".env 파일의 GEMINI_API_KEY 또는 직접 입력",
        )
        model_name = st.text_input("모델", value=DEFAULT_MODEL)

        st.divider()
        st.subheader("1. 샘플 프리셋 또는 파일 업로드")

        preset_options = ["직접 입력", *SAMPLE_PRESETS.keys()]
        chosen_preset = st.selectbox("샘플 불러오기", options=preset_options)
        if chosen_preset != st.session_state.selected_preset:
            st.session_state.selected_preset = chosen_preset
            if chosen_preset != "직접 입력":
                _apply_preset(chosen_preset)
                st.rerun()

        uploaded_file = st.file_uploader(
            "합격자소서 파일 업로드 (PDF, TXT, MD)",
            type=["pdf", "txt", "md"],
        )
        if uploaded_file is not None:
            try:
                extracted = extract_text_from_bytes(uploaded_file.name, uploaded_file.getvalue())
                st.session_state.cover_letter = extracted
                st.success(f"'{uploaded_file.name}' 텍스트 추출 완료 ({len(extracted):,}자)")
            except Exception as exc:
                st.error(f"파일 파싱 오류: {exc}")

        st.session_state.cover_letter = st.text_area(
            "합격자소서 원문",
            value=st.session_state.cover_letter,
            height=180,
            placeholder="합격자소서 내용을 붙여넣거나 위에서 파일/샘플을 선택하세요.",
        )

        st.session_state.jd = st.text_area(
            "채용 공고 (JD) — 선택 입력",
            value=st.session_state.jd,
            height=140,
            placeholder="우리 회사의 채용 공고(주요 업무, 자격 요건, 우대 사항)를 입력하면 JD 적합도와 갭을 함께 분석합니다.",
        )

        col_start, col_reset = st.columns(2)
        with col_start:
            start_clicked = st.button("🚀 페르소나 생성", type="primary", use_container_width=True)
        with col_reset:
            if st.button("🔄 초기화", use_container_width=True):
                st.session_state.persona = None
                st.session_state.messages = []
                st.session_state.report = ""
                st.rerun()

        if start_clicked:
            if not st.session_state.cover_letter.strip():
                st.warning("합격자소서를 먼저 입력하거나 샘플을 선택해 주세요.")
            elif not api_key.strip():
                st.warning("Gemini API 키를 입력해 주세요.")
            else:
                with st.spinner("자소서와 JD를 분석해 지원자 페르소나를 생성 중입니다..."):
                    try:
                        persona = analyze_candidate(
                            api_key=api_key,
                            cover_letter=st.session_state.cover_letter,
                            jd=st.session_state.jd,
                            model=model_name,
                        )
                        st.session_state.persona = persona
                        st.session_state.messages = [
                            {
                                "role": "assistant",
                                "content": (
                                    f"안녕하세요, {persona['target_role']} 포지션에 지원한 {persona['name']}입니다. "
                                    "서류 검토해 주셔서 감사합니다. 궁금하신 경험이나 역량에 대해 편하게 질문해 주세요."
                                ),
                                "is_inferred": False,
                                "inference_note": "",
                                "evidence_snippet": "",
                            }
                        ]
                        st.session_state.report = ""
                        st.rerun()
                    except Exception as exc:
                        st.error(f"페르소나 생성 실패: {exc}")

    # ── 메인 영역 ──
    persona = st.session_state.persona
    if not persona:
        st.info(
            "👈 왼쪽 사이드바에서 **샘플 프리셋**을 선택하거나 **합격자소서 + JD**를 입력한 뒤 "
            "**[🚀 페르소나 생성]** 버튼을 눌러 가상 면접을 시작하세요."
        )
        return

    # 상단: 지원자 페르소나 & JD 갭 요약 카드
    with st.expander(
        f"👤 지원자 페르소나 카드 — {persona['name']} ({persona['target_role']}) | JD 적합도 {persona['jd_fit_score']}점",
        expanded=True,
    ):
        c1, c2 = st.columns([1.2, 1])
        with c1:
            st.markdown(f"**한 줄 요약:** {persona['one_line_summary']}")
            st.markdown(f"**경력·배경:** {persona['career_summary']}")
            st.markdown(f"**말투·스타일:** {persona['tone_and_style']}")
            if persona["core_strengths"]:
                st.markdown("**핵심 강점:**")
                for item in persona["core_strengths"]:
                    st.markdown(f"- {item}")
        with c2:
            st.metric("JD 적합도 (사전 추정)", f"{persona['jd_fit_score']} / 100")
            if persona["jd_fit_summary"]:
                st.caption(persona["jd_fit_summary"])
            if persona["jd_gaps"]:
                st.markdown("**⚠️ JD 대비 갭 / 확인 필요:**")
                for gap in persona["jd_gaps"]:
                    st.markdown(f"- {gap}")
            if persona["verification_points"]:
                st.markdown("**🔍 사전 추천 검증 포인트:**")
                for vp in persona["verification_points"]:
                    st.markdown(f"- {vp}")

    st.divider()

    # 채팅 히스토리 렌더링
    for msg in st.session_state.messages:
        avatar = "🧑‍💼" if msg["role"] == "user" else "🎯"
        with st.chat_message(msg["role"], avatar=avatar):
            st.markdown(msg["content"])
            if msg["role"] == "assistant" and msg.get("is_inferred"):
                st.warning(
                    "⚠️ **[자소서 외 추론 — 실제 면접 검증 필요]**  \n"
                    f"{msg.get('inference_note') or '자소서에 직접 기재되지 않은 내용을 페르소나 기반으로 추론했습니다.'}"
                )
            elif msg["role"] == "assistant" and msg.get("evidence_snippet"):
                with st.expander("📄 자소서 근거 보기", expanded=False):
                    st.caption(msg["evidence_snippet"])

    # 면접관 질문 입력
    if user_prompt := st.chat_input("면접관으로서 지원자에게 질문해 보세요 (예: 결제 전환율 14% 개선 당시 가장 어려웠던 점은?)"):
        if not api_key.strip():
            st.error("사이드바에 Gemini API 키를 입력해 주세요.")
        else:
            st.session_state.messages.append({"role": "user", "content": user_prompt})
            with st.chat_message("user", avatar="🧑‍💼"):
                st.markdown(user_prompt)

            with st.chat_message("assistant", avatar="🎯"):
                with st.spinner(f"{persona['name']} 지원자가 답변을 정리 중입니다..."):
                    try:
                        reply_data = generate_interview_reply(
                            api_key=api_key,
                            cover_letter=st.session_state.cover_letter,
                            jd=st.session_state.jd,
                            persona_summary=persona,
                            history=st.session_state.messages[:-1],
                            user_message=user_prompt,
                            model=model_name,
                        )
                    except Exception as exc:
                        st.error(f"답변 생성 오류: {exc}")
                        reply_data = None

                if reply_data:
                    st.markdown(reply_data["reply"])
                    if reply_data["is_inferred"]:
                        st.warning(
                            "⚠️ **[자소서 외 추론 — 실제 면접 검증 필요]**  \n"
                            f"{reply_data['inference_note'] or '자소서에 직접 기재되지 않은 내용을 추론했습니다.'}"
                        )
                    elif reply_data["evidence_snippet"]:
                        with st.expander("📄 자소서 근거 보기", expanded=False):
                            st.caption(reply_data["evidence_snippet"])

                    st.session_state.messages.append(
                        {
                            "role": "assistant",
                            "content": reply_data["reply"],
                            "is_inferred": reply_data["is_inferred"],
                            "inference_note": reply_data["inference_note"],
                            "evidence_snippet": reply_data["evidence_snippet"],
                        }
                    )

    # 면접 종료 및 리포트 생성 섹션
    st.divider()
    col_rep_btn, _ = st.columns([1, 2])
    with col_rep_btn:
        if st.button("📋 면접 종료 및 리포트 생성", use_container_width=True):
            if not api_key.strip():
                st.error("사이드바에 Gemini API 키를 입력해 주세요.")
            elif len(st.session_state.messages) < 2:
                st.warning("최소 1회 이상 질문을 주고받은 뒤 리포트를 생성해 주세요.")
            else:
                with st.spinner("가상 면접 내용을 종합해 인사팀 리포트를 작성 중입니다..."):
                    try:
                        st.session_state.report = generate_interview_report(
                            api_key=api_key,
                            cover_letter=st.session_state.cover_letter,
                            jd=st.session_state.jd,
                            persona_summary=persona,
                            history=st.session_state.messages,
                            model=model_name,
                        )
                    except Exception as exc:
                        st.error(f"리포트 생성 실패: {exc}")

    if st.session_state.report:
        st.subheader("📑 사전 스크리닝 면접 리포트")
        st.markdown(st.session_state.report)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M")
        filename = f"interview_report_{persona['name']}_{timestamp}.md"
        st.download_button(
            label="⬇️ 리포트 Markdown 다운로드",
            data=st.session_state.report,
            file_name=filename,
            mime="text/markdown",
        )


if __name__ == "__main__":
    main()
