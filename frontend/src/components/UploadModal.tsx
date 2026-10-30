import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle2,
  FileCode,
} from 'lucide-react';
import { api, ApiError } from '../api/client.ts';
import type { Company } from '../types/index.ts';

interface UploadModalProps {
  company: Company | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedCompany?: Company) => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // backend MAX_GUIDELINE_BYTES
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.pdf'];

export const UploadModal: React.FC<UploadModalProps> = ({
  company,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen || !company) return null;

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      await api.companies.uploadGuideline(company.id, file);
      setUploadSuccess(true);
      setTimeout(() => {
        setIsUploading(false);
        setUploadSuccess(false);
        setFile(null);
        onSuccess();
        onClose();
      }, 700);
    } catch (err) {
      setIsUploading(false);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to upload guidelines. Please try again.');
      }
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        />

        <div className="inline-block align-bottom bg-white rounded-xl text-left overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full border border-gray-100">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70">
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                Upload Guidelines
              </h3>
              <p className="text-xs text-gray-500">
                Company: <span className="font-semibold text-indigo-600">{company.name}</span>
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Current Active Guideline info */}
            <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-3 text-xs text-indigo-900 flex items-start gap-2.5">
              <FileCode className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
              <div>
                <span className="font-semibold">Current Active Version: </span>
                {company.active_guideline ? (
                  <span>
                    Version {company.active_guideline.version}
                    {company.active_guideline.filename
                      ? ` (${company.active_guideline.filename})`
                      : ''}
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">None yet (First upload)</span>
                )}
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Uploading a new file will automatically increment the version number and become active immediately.
                </p>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Drag & drop dropzone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/40'
                  : file
                  ? 'border-green-400 bg-green-50/20'
                  : 'border-gray-300 hover:border-indigo-400 bg-gray-50/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.pdf"
                className="hidden"
                onChange={handleFileChange}
              />

              {file ? (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mb-2">
                    <FileText className="w-6 h-6" />
                  </div>
                  <span className="text-sm font-semibold text-gray-800 break-all">
                    {file.name}
                  </span>
                  <span className="text-xs text-gray-500 mt-1">
                    {formatFileSize(file.size)} &bull; Ready to upload
                  </span>
                  <span className="text-xs text-indigo-600 font-medium mt-2 hover:underline">
                    Click or drop another file to change
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-medium text-gray-700">
                    <span className="text-indigo-600 hover:text-indigo-500">Click to browse</span> or drag and drop
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Supports <span className="font-semibold">.txt</span>,{' '}
                    <span className="font-semibold">.md</span>,{' '}
                    <span className="font-semibold">.pdf</span> up to 5MB
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                disabled={isUploading}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors shadow-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!file || isUploading || uploadSuccess}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading...
                  </>
                ) : uploadSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-green-300" />
                    Uploaded!
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    Upload Version
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
