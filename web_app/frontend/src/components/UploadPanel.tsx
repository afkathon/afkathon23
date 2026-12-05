import React, { useState } from "react";
import { Upload, Briefcase, Key, AlertCircle, Loader2, Check, FileText } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const UploadPanel: React.FC = () => {
  const { analyze, isLoading, loadingStep, errorMessage } = useInterviewStore();

  const [inputMode, setInputMode] = useState<"file" | "text">("text");
  const [file, setFile] = useState<File | null>(null);
  const [coverLetterText, setCoverLetterText] = useState("");
  const [jdText, setJdText] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [isJdExpanded, setIsJdExpanded] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputMode === "file" && !file) {
      setValidationError("자소서 파일(PDF, TXT, MD)을 선택해 주세요.");
      return;
    }
    if (inputMode === "text" && !coverLetterText.trim()) {
      setValidationError("자소서 내용을 입력해 주세요.");
      return;
    }
    setValidationError(null);

    analyze({
      file: inputMode === "file" ? file : null,
      coverLetterText: inputMode === "text" ? coverLetterText : "",
      jdText: jdText.trim(),
      apiKey: apiKey.trim() || undefined,
    });
  };

  return (
    <div className="w-full max-w-3xl mx-auto rounded-2xl bg-white dark:bg-darkpaper-card border border-paper-border dark:border-darkpaper-border p-6 sm:p-8 shadow-xs transition-colors">
      <div className="flex items-center justify-between border-b border-paper-border dark:border-darkpaper-border pb-4 mb-6">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-terracotta-50 dark:bg-terracotta-500/15 text-terracotta-600 dark:text-terracotta-400 border border-terracotta-100 dark:border-terracotta-500/25">
            <FileText className="w-4 h-4" />
          </div>
          <h2 className="font-bold text-base text-espresso-950 dark:text-darkpaper-text">
            내 서류로 면접 질문 추출하기
          </h2>
        </div>

        {/* Input Mode Tabs */}
        <div className="flex items-center bg-paper-muted dark:bg-darkpaper-muted p-1 rounded-lg border border-paper-border dark:border-darkpaper-border text-xs font-medium shrink-0">
          <button
            type="button"
            onClick={() => {
              setInputMode("text");
              setValidationError(null);
            }}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
              inputMode === "text"
                ? "bg-white dark:bg-darkpaper-card text-espresso-900 dark:text-darkpaper-text shadow-2xs font-semibold"
                : "text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text"
            }`}
          >
            직접 붙여넣기
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode("file");
              setValidationError(null);
            }}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
              inputMode === "file"
                ? "bg-white dark:bg-darkpaper-card text-espresso-900 dark:text-darkpaper-text shadow-2xs font-semibold"
                : "text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text"
            }`}
          >
            파일 업로드
          </button>
        </div>
      </div>

      {(validationError || errorMessage) && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
          <span>{validationError || errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Cover Letter Input */}
        {inputMode === "file" ? (
          <div>
            <label className="block text-xs font-semibold text-espresso-900 dark:text-darkpaper-text mb-1.5">
              서류 합격 자소서 파일 <span className="text-terracotta-500">*</span>
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-7 text-center transition-all ${
                file
                  ? "border-terracotta-400 bg-terracotta-50/40 dark:bg-terracotta-500/10"
                  : "border-chestnut-200 dark:border-darkpaper-borderStrong hover:border-terracotta-400 bg-beige-50/50 dark:bg-darkpaper-canvas/60"
              }`}
            >
              <input
                type="file"
                id="file-upload"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="file-upload" className="cursor-pointer block">
                {file ? (
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full bg-terracotta-100 dark:bg-terracotta-500/20 flex items-center justify-center text-terracotta-600 dark:text-terracotta-400 mb-2">
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <span className="text-sm font-semibold text-espresso-900 dark:text-darkpaper-text">
                      {file.name}
                    </span>
                    <span className="text-xs text-chestnut-500 dark:text-darkpaper-dim mt-1">
                      {(file.size / 1024).toFixed(1)} KB · 클릭하여 다른 파일 선택
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full bg-paper-muted dark:bg-darkpaper-muted flex items-center justify-center text-chestnut-500 dark:text-darkpaper-dim mb-2">
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-medium text-espresso-900 dark:text-darkpaper-text">
                      자소서 파일(PDF, TXT, MD)을 드래그하거나 클릭하여 업로드
                    </span>
                    <span className="text-xs text-chestnut-400 dark:text-darkpaper-dim mt-1">
                      최대 10MB 지원 · 텍스트가 추출 가능한 문서
                    </span>
                  </div>
                )}
              </label>
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-espresso-900 dark:text-darkpaper-text mb-1.5">
              자소서 원문 붙여넣기 <span className="text-terracotta-500">*</span>
            </label>
            <textarea
              rows={5}
              value={coverLetterText}
              onChange={(e) => setCoverLetterText(e.target.value)}
              placeholder="서류 합격 자소서 원문을 여기에 붙여넣으세요..."
              className="w-full rounded-xl bg-white dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border px-3.5 py-2.5 text-sm text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60 focus:outline-hidden focus:border-terracotta-500 focus:ring-1 focus:ring-terracotta-500"
            />
          </div>
        )}

        {/* Job Description (JD) Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-espresso-900 dark:text-darkpaper-text flex items-center space-x-1.5">
              <Briefcase className="w-3.5 h-3.5 text-chestnut-500 dark:text-darkpaper-dim" />
              <span>채용 공고 (JD)</span>
              <span className="text-chestnut-400 dark:text-darkpaper-dim font-normal">
                (선택 — 미입력 시 자소서 역량 위주로 도출)
              </span>
            </label>
            <button
              type="button"
              onClick={() => setIsJdExpanded(!isJdExpanded)}
              className="text-xs text-chestnut-500 dark:text-darkpaper-dim hover:text-espresso-900 dark:hover:text-darkpaper-text underline"
            >
              {isJdExpanded ? "접기" : "펼치기"}
            </button>
          </div>

          {isJdExpanded && (
            <textarea
              rows={4}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="채용 공고의 담당 업무, 자격 요건, 우대 사항을 붙여넣으시면 질문이 각 요건에 맞춤 매핑됩니다."
              className="w-full rounded-xl bg-white dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border px-3.5 py-2.5 text-sm text-espresso-950 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60 focus:outline-hidden focus:border-terracotta-500 focus:ring-1 focus:ring-terracotta-500"
            />
          )}
        </div>

        {/* Optional Custom Gemini API Key */}
        <div className="pt-1">
          <details className="group">
            <summary className="text-xs text-chestnut-400 dark:text-darkpaper-dim hover:text-chestnut-600 dark:hover:text-darkpaper-subtext cursor-pointer flex items-center space-x-1">
              <Key className="w-3 h-3 text-chestnut-400 dark:text-darkpaper-dim" />
              <span>자체 Gemini API 키 직접 입력 (선택)</span>
            </summary>
            <div className="mt-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AI Studio에서 발급받은 Gemini API 키 (미입력 시 서버 기본 키 사용)"
                className="w-full rounded-lg bg-white dark:bg-darkpaper-canvas border border-paper-border dark:border-darkpaper-border px-3 py-1.5 text-xs text-espresso-900 dark:text-darkpaper-text placeholder:text-chestnut-300 dark:placeholder:text-darkpaper-dim/60 focus:outline-hidden focus:border-terracotta-500"
              />
            </div>
          </details>
        </div>

        {/* Privacy notice banner */}
        <div className="text-[11px] text-chestnut-500 dark:text-darkpaper-subtext bg-paper-muted dark:bg-darkpaper-muted p-3 rounded-lg border border-paper-border dark:border-darkpaper-border">
          🔒 <strong className="text-espresso-800 dark:text-darkpaper-text">안내:</strong> 업로드하신 문서는 면접 질문 도출 및 원문 대조를 위해 외부 AI 모델(Google Gemini)로 전송되며, 영구 보관되지 않습니다.
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:bg-terracotta-700 text-white font-semibold text-sm shadow-xs transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>{loadingStep || "처리 중..."}</span>
            </>
          ) : (
            <span>면접 질문 후보 도출 & 원문 대조 시작</span>
          )}
        </button>
      </form>
    </div>
  );
};
