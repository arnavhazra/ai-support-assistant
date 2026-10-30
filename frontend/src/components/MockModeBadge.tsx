import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';

let healthRequest: Promise<boolean> | null = null;

function loadMockMode(): Promise<boolean> {
  if (!healthRequest) {
    healthRequest = api.health
      .get()
      .then((health) => Boolean(health.mock_mode))
      .catch((err: unknown) => {
        healthRequest = null;
        throw err;
      });
  }
  return healthRequest;
}

export const MockModeBadge: React.FC = () => {
  const [mockMode, setMockMode] = useState<boolean | null>(null);

  useEffect(() => {
    let ignore = false;
    loadMockMode()
      .then((isMock) => {
        if (!ignore) setMockMode(isMock);
      })
      .catch(() => {
        if (!ignore) setMockMode(null);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (mockMode === null) return null;

  if (mockMode) {
    return (
      <span className="text-xs font-semibold px-2.5 py-0.5 bg-amber-100 text-amber-800 rounded-full border border-amber-200">
        Mock AI mode
      </span>
    );
  }

  return (
    <span className="text-xs font-semibold px-2.5 py-0.5 bg-indigo-100 text-indigo-700 rounded-full border border-indigo-200">
      Gemini
    </span>
  );
};
