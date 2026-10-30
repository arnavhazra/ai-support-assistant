import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  UploadCloud,
  FileText,
  AlertCircle,
  Loader2,
  ArrowLeft,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client.ts';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // backend MAX_GUIDELINE_BYTES
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.pdf'];

export const AddCompanyView: React.FC = () => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const validateFile = (selectedFile: File): boolean => {
    setError(null);
    const extension = '.' + selectedFile.name.split('.').pop()?.toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError(`Unsupported file type. Please upload a ${ALLOWED_EXTENSIONS.join(', ')} file.`);
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError('File size exceeds the 5MB limit.');
      return false;
    }

    return true;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (validateFile(selected)) {
        setFile(selected);
      } else {
        setFile(null);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const dropped = e.dataTransfer.files[0];
      if (validateFile(dropped)) {
        setFile(dropped);
      } else {
        setFile(null);
      }
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Company name is required.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const created = await api.companies.create(
        {
          name: name.trim(),
          description: description.trim() || undefined,
        },
        file || undefined
      );

      navigate(`/chat?company_id=${created.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to create company. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back button & Header matching add-company.html */}
      <div className="mb-6">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-indigo-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Companies
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Add New Company</h1>
        <p className="mt-1 text-sm text-gray-600">
          Add a new client organization and upload its initial support guidelines
        </p>
      </div>

      <div className="bg-white shadow-sm sm:rounded-xl border border-gray-200">
        <div className="px-6 py-6 sm:p-8">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Company Name */}
            <div>
              <label
                htmlFor="company-name"
                className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1"
              >
                Company Name <span className="text-red-500">*</span>
              </label>
              <div className="mt-1">
                <input
                  type="text"
                  id="company-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Acme Cloud Corp"
                  className="shadow-2xs focus:ring-indigo-500 focus:border-indigo-500 block w-full text-sm border-gray-300 rounded-lg p-2.5 border transition-colors"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="company-description"
                className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1"
              >
                Description / Industry (Optional)
              </label>
              <div className="mt-1">
                <input
                  type="text"
                  id="company-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. B2B SaaS platform for developer analytics"
                  className="shadow-2xs focus:ring-indigo-500 focus:border-indigo-500 block w-full text-sm border-gray-300 rounded-lg p-2.5 border transition-colors"
                />
              </div>
            </div>

            {/* Optional Guidelines File Upload matching add-company.html */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Support Guidelines File (Optional)
              </label>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : file
                    ? 'border-emerald-400 bg-emerald-50/20'
                    : 'border-gray-300 hover:border-indigo-400 bg-gray-50/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="file-upload"
                  type="file"
                  accept=".txt,.md,.pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {file ? (
                  <div className="space-y-1 text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-semibold text-gray-800 break-all">{file.name}</div>
                    <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 font-medium"
                      >
                        <X className="w-3.5 h-3.5" />
                        Remove file
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-center">
                    <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-1">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <div className="text-sm text-gray-600">
                      <span className="font-semibold text-indigo-600 hover:text-indigo-500">
                        Upload a file
                      </span>{' '}
                      or drag and drop
                    </div>
                    <p className="text-xs text-gray-500">
                      Supports .txt, .md, or .pdf up to 5MB
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Actions matching add-company.html */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <Link
                to="/companies"
                className="inline-flex justify-center py-2.5 px-4 border border-gray-300 shadow-2xs text-sm font-semibold rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || !name.trim()}
                className="inline-flex items-center gap-2 justify-center py-2.5 px-5 border border-transparent shadow-sm text-sm font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Company...
                  </>
                ) : (
                  <>
                    <Building2 className="w-4 h-4" />
                    Add Company
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
};
