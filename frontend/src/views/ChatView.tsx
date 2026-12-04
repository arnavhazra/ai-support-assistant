import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Send,
  Building2,
  FileText,
  Copy,
  Check,
  AlertTriangle,
  Upload,
  Cpu,
  Clock,
  Sparkles,
  ShieldAlert,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  AlertCircle,
  BookOpen,
  ChevronDown,
} from 'lucide-react';
import { api, ApiError, getErrorMessage } from '../api/client.ts';
import type { Company, Interaction, ModelInfo } from '../types/index.ts';
import { ChatLoadingSkeleton } from '../components/Skeleton.tsx';
import { UploadModal } from '../components/UploadModal.tsx';

export const ChatView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [customerMessage, setCustomerMessage] = useState<string>('');
  const [currentResponse, setCurrentResponse] = useState<Interaction | null>(null);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [errorLinksToCompanies, setErrorLinksToCompanies] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [guidelineOpen, setGuidelineOpen] = useState(false);
  const [guidelineText, setGuidelineText] = useState<string | null>(null);
  const [guidelineLoading, setGuidelineLoading] = useState(false);
  const [guidelineError, setGuidelineError] = useState<string | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');

  const quickPrompts = [
    {
      label: 'VPN Connection Failed',
      companyName: 'VPN SaaS',
      text: "Hi, I'm trying to connect to the VPN but I keep getting a \"Connection Failed\" error. What should I do?",
    },
    {
      label: 'Bookshop Order Status',
      companyName: 'Bookshop',
      text: 'When will my order arrive? Order #45789 was placed last Friday.',
    },
    {
      label: 'Unauthorized Charge (Escalation)',
      companyName: 'VPN SaaS',
      text: 'Your service charged my credit card twice for $120.00 unauthorized! I want an immediate full refund and explanation right now!',
    },
    {
      label: 'Plan Upgrade',
      companyName: 'VPN SaaS',
      text: 'How do I change my subscription plan from Monthly to Annual?',
    },
  ];

  const reloadCompanies = useCallback(async () => {
    try {
      const data = await api.companies.list();
      setCompanies(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load companies list.'));
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function loadInitial() {
      try {
        const [companiesData, modelsData] = await Promise.all([
          api.companies.list(),
          api.models.list().catch(() => [] as ModelInfo[]),
        ]);
        if (!ignore) {
          setCompanies(companiesData);
          setModels(modelsData);
          const available = modelsData.filter((m) => m.is_available);
          const def = available.find((m) => m.is_default) || available[0];
          if (def) {
            setSelectedModel((prev) => prev || def.id);
          }
          const paramCompanyId = searchParams.get('company_id');
          if (paramCompanyId && companiesData.some((c) => String(c.id) === paramCompanyId)) {
            setSelectedCompanyId(paramCompanyId);
          } else if (companiesData.length > 0 && !selectedCompanyId) {
            setSelectedCompanyId(String(companiesData[0].id));
          }
          setIsLoadingCompanies(false);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, 'Unable to load companies list.'));
          setErrorLinksToCompanies(false);
          setIsLoadingCompanies(false);
        }
      }
    }

    loadInitial();
    return () => {
      ignore = true;
    };
  }, [searchParams, selectedCompanyId]);

  const handleCompanyChange = (id: string) => {
    setSelectedCompanyId(id);
    setGuidelineOpen(false);
    setGuidelineText(null);
    setGuidelineError(null);
    if (id) {
      setSearchParams({ company_id: id });
    } else {
      setSearchParams({});
    }
  };

  const selectedCompany = companies.find((c) => String(c.id) === String(selectedCompanyId));
  const activeGuideline = selectedCompany?.active_guideline ?? null;
  const hasGuidelines = activeGuideline != null;

  const toggleGuideline = async () => {
    if (!selectedCompanyId) return;
    if (guidelineOpen) {
      setGuidelineOpen(false);
      return;
    }
    setGuidelineOpen(true);
    setGuidelineLoading(true);
    setGuidelineError(null);
    try {
      const rows = await api.companies.getGuidelines(selectedCompanyId);
      const active =
        rows.find((row) => row.version === activeGuideline?.version) ?? rows[0];
      setGuidelineText(active?.content?.trim() || 'This version has no extracted text.');
    } catch (err) {
      setGuidelineError(getErrorMessage(err, 'Could not load the guideline.'));
    } finally {
      setGuidelineLoading(false);
    }
  };

  const handleGenerateGuidance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompanyId) {
      setError('Please select a company first.');
      setErrorLinksToCompanies(false);
      return;
    }
    if (!customerMessage.trim()) {
      setError('Please enter a customer message or query.');
      setErrorLinksToCompanies(false);
      return;
    }

    setError(null);
    setErrorLinksToCompanies(false);
    setIsGenerating(true);

    try {
      const response = await api.chat.send(
        selectedCompanyId,
        customerMessage.trim(),
        selectedModel || undefined,
      );
      setCurrentResponse(response);
    } catch (err) {
      const missingGuideline = err instanceof ApiError && err.status === 409;
      setError(getErrorMessage(err, 'Failed to generate AI guidance.'));
      setErrorLinksToCompanies(missingGuideline);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyResponse = () => {
    if (!currentResponse) return;
    navigator.clipboard.writeText(currentResponse.recommended_response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePromptClick = (companyName: string, promptText: string) => {
    const match = companies.find((c) => c.name === companyName);
    if (match) {
      setSelectedCompanyId(String(match.id));
      setSearchParams({ company_id: String(match.id) });
    }
    setCustomerMessage(promptText);
    setError(null);
    setErrorLinksToCompanies(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Page Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Support Chat Copilot
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Generate policy-compliant customer responses grounded in company support guidelines
          </p>
        </div>

        <div className="hidden lg:flex items-center gap-3 flex-shrink-0">
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors shadow-sm"
          >
            <Clock className="w-4 h-4 text-gray-500" />
            <span>Interaction History</span>
          </Link>
          <Link
            to="/companies"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100 transition-colors shadow-sm"
          >
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span>Manage Companies</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Company Selector & Quick Prompts */}
        <div className="lg:col-span-4 space-y-5">
          {/* Company Card */}
          <div className="bg-white shadow-sm rounded-xl p-5 border border-gray-200">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Company Selection
            </h2>

            <div className="space-y-4">
              <div>
                <label htmlFor="company-select" className="block text-xs font-medium text-gray-700 mb-1">
                  Active Client / Organization
                </label>
                <div className="relative">
                  <select
                    id="company-select"
                    value={selectedCompanyId}
                    onChange={(e) => handleCompanyChange(e.target.value)}
                    disabled={isLoadingCompanies}
                    className="w-full appearance-none rounded-lg border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 bg-white text-gray-900 py-2.5 pl-3 pr-10 text-sm border transition-colors"
                  >
                    <option value="">-- Select a company --</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Active Guideline Status Indicator */}
              {selectedCompany ? (
                hasGuidelines ? (
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <FileText className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-semibold flex items-center gap-1.5 text-emerald-950">
                          Guidelines: v{activeGuideline?.version}
                          <span className="bg-emerald-200 text-emerald-800 text-[10px] px-1.5 py-0.2 rounded font-bold uppercase">
                            Active
                          </span>
                        </div>
                        {activeGuideline?.filename ? (
                          <p className="text-[11px] text-emerald-700 mt-0.5 truncate max-w-[200px]">
                            {activeGuideline.filename}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleGuideline()}
                        className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 underline"
                      >
                        {guidelineOpen ? 'Hide guideline' : 'View guideline'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 underline"
                      >
                        Replace
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="font-semibold text-amber-950">No Guidelines Uploaded</span>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Upload guidelines to enable AI guidance for {selectedCompany.name}.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsUploadModalOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-xs font-semibold transition-colors shadow-sm"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Guidelines Now
                    </button>
                  </div>
                )
              ) : null}

              {guidelineOpen && hasGuidelines ? (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                    Text sent to the model
                  </p>
                  {guidelineLoading ? (
                    <p className="text-xs text-gray-500">Loading guideline…</p>
                  ) : guidelineError ? (
                    <p className="text-xs text-red-700">{guidelineError}</p>
                  ) : (
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs text-gray-800 leading-relaxed">
                      {guidelineText}
                    </pre>
                  )}
                </div>
              ) : null}

              {/* Model Selection */}
              {models.length > 0 && (
                <div>
                  <label htmlFor="model-select" className="block text-xs font-medium text-gray-700 mb-1">
                    AI Model
                  </label>
                  <div className="relative">
                    <select
                      id="model-select"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full appearance-none rounded-lg border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 bg-white text-gray-900 py-2.5 pl-3 pr-10 text-sm border transition-colors"
                    >
                      {!models.some((m) => m.is_available) && (
                        <option value="">Demo reply (no API key)</option>
                      )}
                      {models.map((m) => (
                        <option key={m.id} value={m.id} disabled={!m.is_available}>
                          {m.name} {!m.is_available ? '(No API key)' : m.is_default ? '(Default)' : ''}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                  {models.find((m) => m.id === selectedModel)?.description && (
                    <p className="text-[11px] text-gray-500 mt-1 leading-snug">
                      {models.find((m) => m.id === selectedModel)?.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quick Demo Prompts */}
          <div className="bg-white shadow-sm rounded-xl p-5 border border-gray-200">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              Quick customer prompts
            </h3>
            <div className="space-y-2">
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePromptClick(qp.companyName, qp.text)}
                  className="w-full text-left p-2.5 rounded-lg border border-gray-200/80 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs text-gray-700 transition-colors flex items-center justify-between group"
                >
                  <span className="font-medium truncate mr-2">{qp.label}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-indigo-600 transition-colors flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Inquiry Input & Split Response Display */}
        <div className="lg:col-span-8 space-y-6">
          {/* Input Form Card */}
          <div className="bg-white shadow-sm rounded-xl p-5 border border-gray-200">
            <form onSubmit={handleGenerateGuidance} className="space-y-4">
              <div>
                <label
                  htmlFor="customer-message"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-indigo-600" />
                    Customer Inquiry Message
                  </span>
                  <span className="text-[11px] font-normal text-gray-400">
                    Paste raw customer ticket or message
                  </span>
                </label>
                <textarea
                  id="customer-message"
                  rows={4}
                  value={customerMessage}
                  onChange={(e) => setCustomerMessage(e.target.value)}
                  placeholder="e.g. Hi, I'm trying to connect to the VPN but I keep getting a Connection Failed error..."
                  className="w-full rounded-lg border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm text-gray-900 p-3.5 border transition-colors leading-relaxed"
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-lg text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>
                    {error}
                    {errorLinksToCompanies && (
                      <>
                        {' '}
                        <Link to="/companies" className="font-semibold underline text-red-800">
                          Go to companies
                        </Link>
                      </>
                    )}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-gray-500">
                  {selectedCompany
                    ? `Ready to analyze using ${selectedCompany.name} guidelines`
                    : 'Select a company to enable guidance generation'}
                </span>
                <button
                  type="submit"
                  disabled={isGenerating || !customerMessage.trim() || !selectedCompanyId}
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-transparent text-sm font-semibold rounded-lg shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <>
                      <Sparkles className="w-4 h-4 animate-spin text-indigo-200" />
                      Analyzing Guidelines...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Generate AI Guidance
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Loading Skeleton while waiting for AI */}
          {isGenerating && <ChatLoadingSkeleton />}

          {/* Stand-out Split Response Display */}
          {currentResponse && !isGenerating && (
            <div className="bg-white shadow-md rounded-xl border border-gray-200 overflow-hidden space-y-0 fade-in">
              {/* Header Bar */}
              <div className="bg-gray-50/90 px-6 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                    AI
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      Structured Copilot Guidance
                      <span className="text-xs font-normal text-gray-500">
                        for {selectedCompany?.name || `Company #${currentResponse.company_id}`}
                      </span>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-600">
                    <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                    {currentResponse.model_name}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-600">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    {currentResponse.latency_ms} ms
                  </span>
                </div>
              </div>

              {/* 4. Escalation Alert Banner (shown prominently if flagged) */}
              {(currentResponse.requires_escalation || currentResponse.needs_escalation) && (
                <div className="bg-red-50 border-b border-red-200 px-6 py-3.5 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 flex-shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-red-900 uppercase tracking-wider">
                      Escalation required
                    </h4>
                    <p className="text-xs text-red-700 mt-0.5">
                      This reply was flagged for escalation. Read the internal guidance before sending anything to the customer.
                    </p>
                  </div>
                </div>
              )}

              <div className="p-6 space-y-6">
                {/* 1. Recommended Response (Customer-Facing with 1-click Copy) */}
                <div className="bg-indigo-50/40 rounded-xl border border-indigo-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-indigo-600 text-white rounded text-[11px] font-bold uppercase tracking-wider">
                        Customer-Ready
                      </span>
                      <h4 className="text-sm font-bold text-gray-900">Recommended Response</h4>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyResponse}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-white text-indigo-700 hover:bg-indigo-50 border border-indigo-200 shadow-sm transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-green-600" />
                          <span className="text-green-700">Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Response</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-normal">
                    {currentResponse.recommended_response}
                  </div>
                </div>

                {/* 2. Internal Agent Guidance (Notes, warnings, action items) */}
                <div className="bg-amber-50/50 rounded-xl border border-amber-200/80 p-5 shadow-sm">
                  <div className="flex items-center gap-2 mb-2.5">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                      Internal Agent Guidance &amp; Action Items
                    </h4>
                  </div>
                  <div className="text-xs text-amber-950 leading-relaxed whitespace-pre-wrap">
                    {currentResponse.internal_guidance || 'No additional internal action required.'}
                  </div>
                </div>

                {/* 3. Policy Citations (Badges showing referenced sections) */}
                <div>
                  <div className="flex items-center gap-2 mb-2.5">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Policy Citations &amp; Guideline References
                    </h4>
                  </div>
                  {currentResponse.citations && currentResponse.citations.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {currentResponse.citations.map((citation, index) => (
                        <span
                          key={index}
                          className="inline-flex items-start gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200/80 text-gray-800 text-xs font-medium rounded-lg border border-gray-200 transition-colors break-words max-w-full"
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-600 mt-0.5 flex-shrink-0" />
                          <span className="break-words">{citation}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 italic">No specific section citations provided.</p>
                  )}
                </div>

                {/* 5. Response Metadata Footer */}
                <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-500 gap-3">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-gray-400" />
                      <span>
                        {currentResponse.guideline_version != null ? (
                          <strong>
                            Answered with v{currentResponse.guideline_version}
                            {currentResponse.guideline_filename
                              ? ` of ${currentResponse.guideline_filename}`
                              : ''}
                          </strong>
                        ) : (
                          <strong>
                            Guideline ID {currentResponse.guideline_id ?? 'unknown'}
                          </strong>
                        )}
                      </span>
                    </span>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5 text-gray-400" />
                      <span>Model: {currentResponse.model_name}</span>
                    </span>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span>{currentResponse.latency_ms} ms</span>
                    </span>
                  </div>
                  <Link
                    to="/history"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-medium hover:underline"
                  >
                    <span>View in History</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upload Guidelines Modal */}
      <UploadModal
        company={selectedCompany || null}
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          reloadCompanies();
        }}
      />
    </div>
  );
};
