import React, { useState } from "react";
import { Upload, Briefcase, Key, AlertCircle, Loader2, Sparkles, Check } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

export const UploadPanel: React.FC = () => {
  const { analyze, isLoading, loadingStep, errorMessage } = useInterviewStore();

  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [coverLetterText, setCoverLetterText] = useState("");
  const [jdText, setJdText] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [isJdExpanded, setIsJdExpanded] = useState(true);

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
      alert("자소서 파일(PDF, TXT, MD)을 선택해 주세요.");
      return;
    }
    if (inputMode === "text" && !coverLetterText.trim()) {
      alert("자소서 내용을 입력해 주세요.");
      return;
    }

    analyze({
      file: inputMode === "file" ? file : null,
      coverLetterText: inputMode === "text" ? coverLetterText : "",
      jdText: jdText.trim(),
      apiKey: apiKey.trim() || undefined,
    });
  };

  return (
    <div className="w-full max-w-3xl mx-auto rounded-2xl bg-slate-900/90 border border-slate-800 p-5 sm:p-7 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <h2 className="font-bold text-base text-white">내 자료로 면접 질문 추출하기</h2>
        </div>

        {/* Input Mode Tabs */}
        <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setInputMode("file")}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              inputMode === "file"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            파일 업로드
          </button>
          <button
            type="button"
            onClick={() => setInputMode("text")}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              inputMode === "text"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            직접 붙여넣기
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Cover Letter Input */}
        {inputMode === "file" ? (
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              서류 합격 자소서 파일 <span className="text-emerald-400">*</span>
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                file
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : "border-slate-700/80 hover:border-indigo-500/50 bg-slate-950/50"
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
                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 mb-2">
                      <Check className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-semibold text-emerald-300">
                      {file.name}
                    </span>
                    <span className="text-xs text-slate-400 mt-1">
                      {(file.size / 1024).toFixed(1)} KB · 클릭하여 다른 파일 선택
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400 mb-2">
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-medium text-slate-200">
                      자소서 파일(PDF, TXT, MD)을 드래그하거나 클릭하여 업로드
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      최대 10MB 지원 · 텍스트가 추출 가능한 문서
                    </span>
                  </div>
                )}
              </label>
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              자소서 원문 붙여넣기 <span className="text-emerald-400">*</span>
            </label>
            <textarea
              rows={5}
              value={coverLetterText}
              onChange={(e) => setCoverLetterText(e.target.value)}
              placeholder="서류 합격 자소서 원문을 여기에 붙여넣으세요..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
        )}

        {/* Job Description (JD) Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
              <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
              <span>채용 공고 (JD)</span>
              <span className="text-slate-500 font-normal">(선택 — 미입력 시 자소서 역량 위주로 질문 생성)</span>
            </label>
            <button
              type="button"
              onClick={() => setIsJdExpanded(!isJdExpanded)}
              className="text-xs text-slate-400 hover:text-slate-200 underline"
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
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          )}
        </div>

        {/* Optional Custom Gemini API Key */}
        <div className="pt-1">
          <details className="group">
            <summary className="text-xs text-slate-500 hover:text-slate-400 cursor-pointer flex items-center space-x-1">
              <Key className="w-3 h-3 text-slate-500" />
              <span>자체 Gemini API 키 직접 입력 (선택)</span>
            </summary>
            <div className="mt-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AI Studio에서 발급받은 Gemini API 키 (미입력 시 서버 기본 키 사용)"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </details>
        </div>

        {/* Privacy notice banner */}
        <div className="text-[11px] text-slate-500 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
          🔒 <strong className="text-slate-400">안내:</strong> 업로드하신 문서는 면접 질문 생성 및 원문 인용 검증을 위해 외부 AI 모델(Google Gemini)로 전송되며, 영구 보관되지 않습니다.
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-emerald-500 hover:from-indigo-500 hover:to-emerald-400 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>{loadingStep || "처리 중..."}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>면접 질문 후보 생성 & 원문 대조 시작</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
