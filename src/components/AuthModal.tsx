import { X } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError, setAuthToken } from '../services/api';
import type { User } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ name: name.trim(), email: email.trim(), password, location: location.trim() })
          : await api.login({ email: email.trim(), password });
      setAuthToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between">
          <h2 id="auth-modal-title" className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            {mode === 'register' ? "Join Amma's Kitchen" : 'Welcome Back'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg text-[#5A625B] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 rounded-xl p-1 bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'register' ? 'bg-[#254735] text-white' : 'text-[#5A625B]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'login' ? 'bg-[#254735] text-white' : 'text-[#5A625B]'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium mb-1">
                    Full Name *
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Priya Ramanathan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-loc" className="block text-xs font-medium mb-1">
                    Kitchen Location (Optional)
                  </label>
                  <input
                    id="auth-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Chennai, Tamil Nadu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium mb-1">
                Email Address *
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
              />
            </div>

            <div>
              <label htmlFor="auth-pass" className="block text-xs font-medium mb-1">
                Password *
              </label>
              <input
                id="auth-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-[#252A26] dark:text-[#F4EFE4] text-sm"
              />
            </div>

            {error && <p className="text-xs text-[#C47752]">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'register' ? 'Create My Cookbook' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
