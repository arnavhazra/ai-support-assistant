import { createContext } from 'react';
import type { User } from '../types/index.ts';
import { DEMO_CREDENTIALS } from './authConstants.ts';

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  demoCredentials: typeof DEMO_CREDENTIALS;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
