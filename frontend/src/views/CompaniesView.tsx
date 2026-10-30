import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Plus,
  Upload,
  FileText,
  MessageSquare,
  MessagesSquare,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client.ts';
import type { Company } from '../types/index.ts';
import { UploadModal } from '../components/UploadModal.tsx';

export const CompaniesView: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCompanyForUpload, setSelectedCompanyForUpload] = useState<Company | null>(null);
  const navigate = useNavigate();

  const loadCompanies = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.companies.list();
      setCompanies(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load companies list.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      try {
        const data = await api.companies.list();
        if (!ignore) {
          setCompanies(data);
          setIsLoading(false);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, 'Failed to load companies list.'));
          setIsLoading(false);
        }
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Recently';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header matching companies.html */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Companies</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage company information, support guidelines, and version history
          </p>
        </div>
        <div>
          <Link
            to="/companies/new"
            className="inline-flex items-center gap-2 px-4 py-2 border border-transparent text-sm font-semibold rounded-lg shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Company
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="bg-white shadow rounded-xl p-12 text-center border border-gray-200">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading companies and guidelines...</p>
        </div>
      ) : companies.length === 0 ? (
        /* Empty State */
        <div className="bg-white shadow rounded-xl p-12 text-center border border-gray-200">
          <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-gray-900 mb-1">No companies added yet</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-sm mx-auto">
            Get started by creating your first company and uploading its customer support guidelines.
          </p>
          <Link
            to="/companies/new"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add New Company
          </Link>
        </div>
      ) : (
        /* Company List matching companies.html */
        <div className="bg-white shadow-sm overflow-hidden rounded-xl border border-gray-200 divide-y divide-gray-200">
          {companies.map((company) => {
            const guideline = company.active_guideline ?? null;
            const hasGuideline = guideline != null;
            const version = guideline?.version;
            const filename = guideline?.filename;
            const convoCount = company.conversation_count ?? 0;

            return (
              <div
                key={company.id}
                className="px-6 py-5 hover:bg-gray-50/80 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  {/* Left: Avatar + Title */}
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 h-12 w-12 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center font-bold shadow-2xs">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-bold text-gray-900">{company.name}</h2>
                        {hasGuideline ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            v{version} Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            No Guidelines
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {company.description || 'Customer support organization'}
                      </p>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      onClick={() => navigate(`/chat?company_id=${company.id}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-indigo-200 text-xs font-semibold rounded-md text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors shadow-2xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                      Chat with Copilot
                    </button>
                    <button
                      onClick={() => setSelectedCompanyForUpload(company)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-xs font-semibold rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-2xs"
                    >
                      <Upload className="w-3.5 h-3.5 text-gray-500" />
                      {hasGuideline ? 'Replace Guidelines' : 'Upload Guidelines'}
                    </button>
                  </div>
                </div>

                {/* Bottom Row Details matching mock */}
                <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-gray-500 gap-2">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center">
                      <FileText className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                      {hasGuideline ? (
                        <span>
                          Active file:{' '}
                          <strong className="text-gray-700">{filename || 'unnamed file'}</strong> (v
                          {version})
                        </span>
                      ) : (
                        <span className="text-amber-600">Pending guideline document</span>
                      )}
                    </div>
                    {company.created_at && (
                      <div className="hidden sm:flex items-center">
                        <Calendar className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                        <span>Added {formatDate(company.created_at)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <MessagesSquare className="w-3.5 h-3.5 text-gray-400" />
                    <span>{convoCount} support conversations</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Guidelines Modal */}
      <UploadModal
        company={selectedCompanyForUpload}
        isOpen={!!selectedCompanyForUpload}
        onClose={() => setSelectedCompanyForUpload(null)}
        onSuccess={() => {
          loadCompanies();
        }}
      />
    </main>
  );
};
