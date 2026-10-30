import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Copy,
  Check,
  AlertTriangle,
  Building2,
  Clock,
  Cpu,
  FileText,
  ShieldAlert,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { Interaction } from '../types/index.ts';

interface InteractionModalProps {
  interaction: Interaction | null;
  companyName?: string;
  isOpen: boolean;
  onClose: () => void;
}

export const InteractionModal: React.FC<InteractionModalProps> = ({
  interaction,
  companyName,
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const navigate = useNavigate();

  if (!isOpen || !interaction) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(interaction.recommended_response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleContinueChat = () => {
    onClose();
    navigate(`/chat?company_id=${interaction.company_id}`);
  };

  const isEscalation = interaction.requires_escalation || interaction.needs_escalation;

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        />

        <div className="inline-block align-bottom bg-white rounded-xl text-left overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full border border-gray-100">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <span>Chat #{interaction.id}</span>
                  <span className="text-gray-400 font-normal">&bull;</span>
                  <span className="text-indigo-600">
                    {companyName || interaction.company_name || `Company #${interaction.company_id}`}
                  </span>
                </h3>
                <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatDate(interaction.created_at)}</span>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Escalation Banner if flagged */}
            {isEscalation && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start gap-3 text-red-800">
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-red-900">
                    Escalation Required
                  </h4>
                  <p className="text-xs text-red-700 mt-0.5">
                    This interaction was flagged for supervisor or tier-2 review based on policy guidelines.
                  </p>
                </div>
              </div>
            )}

            {/* Customer Message */}
            <div>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">
                Customer Inquiry
              </span>
              <div className="bg-gray-100/80 rounded-lg p-4 text-sm text-gray-800 border border-gray-200/60 leading-relaxed whitespace-pre-wrap">
                {interaction.customer_message}
              </div>
            </div>

            {/* Recommended Response */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Recommended Response (Customer-Facing)
                </span>
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-200"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-600" />
                      <span className="text-green-700 font-semibold">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy to Clipboard</span>
                    </>
                  )}
                </button>
              </div>
              <div className="bg-indigo-50/40 rounded-lg p-4 text-sm text-gray-900 border border-indigo-100 leading-relaxed whitespace-pre-wrap">
                {interaction.recommended_response}
              </div>
            </div>

            {/* Internal Agent Guidance */}
            <div>
              <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                Internal Agent Guidance &amp; Action Items
              </span>
              <div className="bg-amber-50/50 rounded-lg p-4 text-sm text-amber-950 border border-amber-200/70 leading-relaxed whitespace-pre-wrap">
                {interaction.internal_guidance || 'No specific internal warnings for this query.'}
              </div>
            </div>

            {/* Policy Citations */}
            {interaction.citations && interaction.citations.length > 0 && (
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">
                  Referenced Policy Citations
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {interaction.citations.map((cite, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-start gap-1.5 px-2.5 py-1 bg-gray-100 text-gray-700 text-xs rounded-md border border-gray-200 break-words max-w-full"
                    >
                      <FileText className="w-3.5 h-3.5 text-indigo-500 mt-0.5 flex-shrink-0" />
                      <span className="break-words">{cite}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata Footer */}
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-500 gap-3">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-gray-400" />
                  <span className="font-medium text-gray-700">{interaction.model_name}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>{interaction.latency_ms} ms</span>
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-gray-400" />
                  {interaction.guideline_version != null ? (
                    <span>
                      Answered with v{interaction.guideline_version}
                      {interaction.guideline_filename ? ` of ${interaction.guideline_filename}` : ''}
                    </span>
                  ) : (
                    <span>Guideline ID {interaction.guideline_id ?? 'unknown'}</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="bg-gray-50 px-6 py-3 border-t border-gray-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <button
              onClick={handleContinueChat}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-100 hover:bg-indigo-200 rounded-md transition-colors shadow-sm"
            >
              <MessageSquare className="w-4 h-4" />
              Open this company
            </button>
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors shadow-sm"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
