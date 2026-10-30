import React from 'react';
import { Sparkles, Bot } from 'lucide-react';

export const ChatLoadingSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-indigo-100 p-6 space-y-6 animate-pulse">
      {/* Header status */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center space-y-1 gap-2.5">
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
            <Bot className="w-4 h-4 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-indigo-900">
                Synthesizing AI Guidance...
              </span>
              <Sparkles className="w-4 h-4 text-indigo-500 animate-spin" />
            </div>
            <p className="text-xs text-gray-500">
              Evaluating company guidelines and structuring customer response
            </p>
          </div>
        </div>
        <div className="h-6 w-24 bg-gray-200 rounded-full" />
      </div>

      {/* Recommended Response Box Skeleton */}
      <div className="border border-gray-200 rounded-lg p-5 bg-gray-50/50 space-y-3">
        <div className="flex justify-between items-center mb-2">
          <div className="h-4 w-44 bg-indigo-200 rounded" />
          <div className="h-8 w-24 bg-gray-200 rounded-md" />
        </div>
        <div className="h-4 w-11/12 bg-gray-200 rounded" />
        <div className="h-4 w-full bg-gray-200 rounded" />
        <div className="h-4 w-4/5 bg-gray-200 rounded" />
        <div className="h-4 w-9/12 bg-gray-200 rounded" />
      </div>

      {/* Internal Guidance Skeleton */}
      <div className="border border-amber-200 rounded-lg p-5 bg-amber-50/40 space-y-3">
        <div className="h-4 w-36 bg-amber-200 rounded" />
        <div className="h-3.5 w-full bg-amber-100/80 rounded" />
        <div className="h-3.5 w-5/6 bg-amber-100/80 rounded" />
      </div>

      {/* Policy Citations Skeleton */}
      <div className="space-y-2">
        <div className="h-3.5 w-28 bg-gray-200 rounded" />
        <div className="flex flex-wrap gap-2">
          <div className="h-6 w-40 bg-gray-200 rounded-full" />
          <div className="h-6 w-32 bg-gray-200 rounded-full" />
          <div className="h-6 w-48 bg-gray-200 rounded-full" />
        </div>
      </div>

      {/* Footer Metadata */}
      <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
        <div className="h-3 w-32 bg-gray-200 rounded" />
        <div className="h-3 w-24 bg-gray-200 rounded" />
      </div>
    </div>
  );
};
