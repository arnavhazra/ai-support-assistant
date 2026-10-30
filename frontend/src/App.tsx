import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { Navbar } from './components/Navbar.tsx';
import { LoginView } from './views/LoginView.tsx';
import { ChatView } from './views/ChatView.tsx';
import { CompaniesView } from './views/CompaniesView.tsx';
import { AddCompanyView } from './views/AddCompanyView.tsx';
import { HistoryView } from './views/HistoryView.tsx';
import { NotFoundView } from './views/NotFoundView.tsx';

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      <div className="flex-1">{children}</div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginView />} />

          {/* Protected Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Navigate to="/chat" replace />
              </ProtectedRoute>
            }
          />

          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <ChatView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/companies"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <CompaniesView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/companies/new"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <AddCompanyView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <HistoryView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallback 404 Route */}
          <Route
            path="*"
            element={
              <AppLayout>
                <NotFoundView />
              </AppLayout>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
