import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';

let healthRequest: Promise<string> | null = null;

function loadProvider(): Promise<string> {
  if (!healthRequest) {
    healthRequest = api.health
      .get()
      .then((health) => health.provider || (health.mock_mode ? 'mock' : 'gemini'))
      .catch((err: unknown) => {
        healthRequest = null;
        throw err;
      });
  }
  return healthRequest;
}

const LABELS: Record<string, { text: string; className: string }> = {
  mock: {
    text: 'Mock AI mode',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  openrouter: {
    text: 'OpenRouter',
    className: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  gemini: {
    text: 'Gemini',
    className: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
};

export const MockModeBadge: React.FC = () => {
  const [provider, setProvider] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    loadProvider()
      .then((name) => {
        if (!ignore) setProvider(name);
      })
      .catch(() => {
        if (!ignore) setProvider(null);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (provider === null) return null;

  const label = LABELS[provider] ?? LABELS.gemini;
  return (
    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${label.className}`}>
      {label.text}
    </span>
  );
};
