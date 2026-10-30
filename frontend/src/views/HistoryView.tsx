import React, { useState, useEffect } from 'react';
import {
  Search,
  Building2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  AlertCircle,
  FileText,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import { api, getErrorMessage, isInteractionComplete } from '../api/client.ts';
import type { Company, Interaction } from '../types/index.ts';
import { InteractionModal } from '../components/InteractionModal.tsx';

function formatRelativeTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export const HistoryView: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize] = useState<number>(20);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Detail modal state
  const [selectedInteraction, setSelectedInteraction] = useState<Interaction | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1); // Reset to first page on search change
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Load companies for the dropdown
  useEffect(() => {
    let ignore = false;
    async function loadCompanies() {
      try {
        const data = await api.companies.list();
        if (!ignore) {
          setCompanies(data);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, 'Failed to load companies.'));
        }
      }
    }
    loadCompanies();
    return () => {
      ignore = true;
    };
  }, []);

  // Fetch interactions when company, debounced search, or page changes
  useEffect(() => {
    let ignore = false;
    async function loadList() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await api.interactions.list({
          company_id: selectedCompanyId || undefined,
          q: debouncedSearch.trim() || undefined,
          page: currentPage,
          page_size: pageSize,
        });

        if (!ignore) {
          setInteractions(res.items);
          setTotalCount(res.total);
          setIsLoading(false);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, 'Failed to fetch interaction history.'));
          setInteractions([]);
          setTotalCount(0);
          setIsLoading(false);
        }
      }
    }

    loadList();
    return () => {
      ignore = true;
    };
  }, [selectedCompanyId, debouncedSearch, currentPage, pageSize]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const companyNameFor = (companyId: string | number) =>
    companies.find((company) => String(company.id) === String(companyId))?.name;

  const openInteraction = async (item: Interaction) => {
    if (isInteractionComplete(item)) {
      setSelectedInteraction(item);
      return;
    }
    try {
      const full = await api.interactions.get(item.id);
      setSelectedInteraction(full);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load interaction.'));
    }
  };

  const handleResetFilters = () => {
    setSelectedCompanyId('');
    setSearchTerm('');
    setDebouncedSearch('');
    setCurrentPage(1);
  };

  const startResult = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endResult = Math.min(currentPage * pageSize, totalCount);

  return (
    <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header matching history.html */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Chat History</h1>
          <p className="mt-1 text-sm text-gray-600">
            View past interactions with the AI assistant, filter by company, and inspect full responses
          </p>
        </div>

        {/* Filters Bar: Company dropdown + Search box */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search box */}
          <div className="relative rounded-md shadow-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search inquiries or replies..."
              className="pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 w-full sm:w-64 transition-colors"
            />
          </div>

          {/* Company filter dropdown */}
          <div className="relative">
            <select
              value={selectedCompanyId}
              onChange={(e) => {
                setSelectedCompanyId(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full sm:w-auto appearance-none rounded-lg border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 bg-white text-gray-900 text-sm py-2 pl-3 pr-8 border transition-colors"
            >
              <option value="">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>

          {(selectedCompanyId || searchTerm) && (
            <button
              onClick={handleResetFilters}
              title="Reset filters"
              className="p-2 border border-gray-300 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* History Table matching history.html */}
      <div className="bg-white shadow-sm overflow-hidden rounded-xl border border-gray-200">
        {isLoading ? (
          <div className="px-6 py-12 text-center text-sm text-gray-500">
            <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
            <span>Loading interaction records...</span>
          </div>
        ) : interactions.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-gray-500">
            <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <p className="font-semibold text-gray-700">No interactions found</p>
            <p className="text-xs text-gray-400 mt-1">
              {searchTerm || selectedCompanyId
                ? 'Try adjusting your search query or company filter.'
                : 'No conversations have been recorded yet.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (below md) */}
            <div className="block md:hidden divide-y divide-gray-200">
              {interactions.map((item) => {
                const isEscalated = item.requires_escalation || item.needs_escalation;
                return (
                  <div key={item.id} className="p-4 space-y-3 hover:bg-gray-50/80 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900">#{item.id}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                          <Building2 className="w-3.5 h-3.5 text-indigo-500 opacity-70" />
                          {companyNameFor(item.company_id) || item.company_name || `Company #${item.company_id}`}
                        </span>
                      </div>
                      {isEscalated ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
                          <AlertTriangle className="w-3 h-3 text-red-600" />
                          Escalated
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                          Standard
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">
                        Customer Inquiry
                      </p>
                      <p className="text-sm text-gray-800 line-clamp-2">{item.customer_message}</p>
                    </div>

                    {item.recommended_response && (
                      <div className="bg-indigo-50/50 rounded-lg p-2.5 border border-indigo-100">
                        <p className="text-[11px] font-semibold text-indigo-800 uppercase tracking-wider mb-0.5">
                          Recommended Response
                        </p>
                        <p className="text-xs text-gray-700 line-clamp-2">{item.recommended_response}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-xs text-gray-500">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          {formatRelativeTime(item.created_at)}
                        </span>
                        {item.guideline_version != null && (
                          <span className="text-indigo-600 font-medium">v{item.guideline_version}</span>
                        )}
                      </div>
                      <button
                        onClick={() => openInteraction(item)}
                        className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-semibold text-xs px-2.5 py-1 rounded hover:bg-indigo-50 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Details</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (md and up) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50/80">
                  <tr>
                    <th
                      scope="col"
                      className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                    >
                      ID
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                    >
                      Company
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                    >
                      Customer Inquiry Preview
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                    >
                      Status / Escalation
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                    >
                      Date / Time
                    </th>
                    <th scope="col" className="relative px-6 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {interactions.map((item) => {
                    const isEscalated = item.requires_escalation || item.needs_escalation;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-gray-50/80 transition-colors duration-150 group"
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                          #{item.id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Building2 className="w-4 h-4 text-indigo-500 opacity-70" />
                            {companyNameFor(item.company_id) || item.company_name || `Company #${item.company_id}`}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 max-w-xs sm:max-w-md">
                          <p className="truncate" title={item.customer_message}>
                            {item.customer_message}
                          </p>
                          {item.recommended_response ? (
                            <p className="truncate text-[11px] text-gray-500 mt-0.5" title={item.recommended_response}>
                              {item.recommended_response}
                            </p>
                          ) : null}
                          {item.guideline_version != null && (
                            <p className="text-[11px] text-indigo-600 mt-1">
                              Answered with v{item.guideline_version}
                              {item.guideline_filename ? ` of ${item.guideline_filename}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs">
                          {isEscalated ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-red-100 text-red-700 border border-red-200">
                              <AlertTriangle className="w-3 h-3 text-red-600" />
                              Escalated
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-gray-100 text-gray-600 border border-gray-200">
                              Standard
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-gray-400" />
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button
                            onClick={() => openInteraction(item)}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-semibold px-2.5 py-1 rounded hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Pagination controls matching history.html */}
      <div className="bg-white px-4 py-3.5 flex items-center justify-between border-t border-gray-200 sm:px-6">
        <div className="flex-1 flex justify-between sm:hidden">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1 || isLoading}
            className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages || isLoading}
            className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>

        <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-gray-600">
              Showing <span className="font-semibold text-gray-900">{startResult}</span> to{' '}
              <span className="font-semibold text-gray-900">{endResult}</span> of{' '}
              <span className="font-semibold text-gray-900">{totalCount}</span> results
            </p>
          </div>

          <div>
            <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || isLoading}
                className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-xs font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span className="sr-only">Previous</span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                const isActive = pageNum === currentPage;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`relative inline-flex items-center px-3.5 py-1.5 border text-xs font-semibold transition-colors ${
                      isActive
                        ? 'z-10 bg-indigo-50 border-indigo-600 text-indigo-600'
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || isLoading}
                className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-xs font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span className="sr-only">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* Chat detail modal */}
      <InteractionModal
        interaction={selectedInteraction}
        companyName={
          selectedInteraction ? companyNameFor(selectedInteraction.company_id) : undefined
        }
        isOpen={!!selectedInteraction}
        onClose={() => setSelectedInteraction(null)}
      />
    </main>
  );
};
