import React from "react";
import { X, FileText, Briefcase } from "lucide-react";
import { useInterviewStore } from "../store/interviewStore";

interface DocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({ isOpen, onClose }) => {
  const { coverLetter, jd, candidateName, targetRole } = useInterviewStore();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/80 backdrop-blur-sm" />

      <div className="relative z-10 w-full max-w-4xl max-h-[85vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div>
            <h3 className="font-bold text-white text-base">
              지원자 원문 서류 · {candidateName} ({targetRole})
            </h3>
            <p className="text-xs text-slate-400">
              AI 모델에 전달된 자소서 및 채용 공고 원본 텍스트입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (2 columns: Cover Letter & JD) */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-900/60">
          {/* Cover Letter */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4">
            <h4 className="font-semibold text-xs text-indigo-400 flex items-center space-x-1.5 mb-3">
              <FileText className="w-4 h-4" />
              <span>자소서 원문</span>
            </h4>
            <div className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap max-h-[500px] overflow-y-auto pr-2">
              {coverLetter || "(자소서 원문 없음)"}
            </div>
          </div>

          {/* JD */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4">
            <h4 className="font-semibold text-xs text-emerald-400 flex items-center space-x-1.5 mb-3">
              <Briefcase className="w-4 h-4" />
              <span>채용 공고 (JD)</span>
            </h4>
            <div className="text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap max-h-[500px] overflow-y-auto pr-2">
              {jd || "(채용 공고 미입력)"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
