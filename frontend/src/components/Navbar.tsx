import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.ts';
import {
  Bot,
  MessageSquare,
  History as HistoryIcon,
  Building2,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { MockModeBadge } from './MockModeBadge.tsx';

export const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { name: 'Chat', to: '/chat', icon: MessageSquare },
    { name: 'History', to: '/history', icon: HistoryIcon },
    { name: 'Companies', to: '/companies', icon: Building2 },
  ];

  if (!isAuthenticated) {
    return null;
  }

  return (
    <nav className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Left section: Brand & Desktop Links */}
          <div className="flex items-center">
            <NavLink
              to="/chat"
              className="flex-shrink-0 flex items-center gap-2 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm group-hover:bg-indigo-700 transition-colors pointer-events-none">
                <Bot className="w-5 h-5" />
              </div>
              <div className="flex flex-col pointer-events-none">
                <span className="text-lg font-bold text-indigo-600 tracking-tight leading-none flex items-center gap-1.5">
                  AI Support Assistant
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                </span>
                <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">
                  Agent Copilot
                </span>
              </div>
            </NavLink>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex md:ml-8 md:space-x-4">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.name}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center px-3 pt-1 border-b-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border-indigo-600 text-indigo-600 font-semibold'
                          : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 mr-1.5 opacity-70 pointer-events-none" />
                    {item.name}
                  </NavLink>
                );
              })}
            </div>
          </div>

          {/* Right section: User pill + Sign Out */}
          <div className="hidden md:flex md:items-center md:space-x-3">
            <MockModeBadge />
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-full text-xs text-gray-700">
              <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-medium">
                <UserIcon className="w-3 h-3" />
              </div>
              <span className="font-medium truncate max-w-[120px] lg:max-w-[180px]">{user?.email || 'agent'}</span>
            </div>

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 hover:text-red-600 hover:border-red-200 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              title="Sign out of agent session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              type="button"
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500"
              aria-expanded={mobileMenuOpen}
            >
              <span className="sr-only">Open main menu</span>
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-2 pt-2 pb-3 space-y-1 shadow-lg">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2 rounded-md text-base font-medium ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`
                }
              >
                <Icon className="w-5 h-5 mr-3 text-indigo-500" />
                {item.name}
              </NavLink>
            );
          })}

          <div className="pt-4 pb-2 border-t border-gray-200 px-3">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold flex-shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div className="text-sm min-w-0">
                  <div className="font-medium text-gray-800 truncate">{user?.email || 'agent'}</div>
                  <div className="text-xs text-gray-500">Active Support Agent</div>
                </div>
              </div>
              <div className="flex-shrink-0">
                <MockModeBadge />
              </div>
            </div>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleSignOut();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-red-200 rounded-md text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};
