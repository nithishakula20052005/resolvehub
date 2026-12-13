import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  LogIn,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import {
  authApi,
  authStorage,
  extractErrorMessage,
} from '../services/api';

const TEST_ACCOUNTS = [
  {
    label: 'Admin',
    name: 'Nithin Kumar',
    username: 'nithin.admin',
    email: 'admin@resolvehub.io',
    password: 'Resolve#2026',
    team: 'Operations',
  },
  {
    label: 'Team Lead',
    name: 'Priya Sharma',
    username: 'priya.fin',
    email: 'priya.sharma@resolvehub.io',
    password: 'Finance@4821',
    team: 'Finance Support',
  },
  {
    label: 'Agent',
    name: 'Arjun Mehta',
    username: 'arjun.tech',
    email: 'arjun.mehta@resolvehub.io',
    password: 'TechSup!9042',
    team: 'Technical Support',
  },
];

export default function SignInPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const performLogin = async (credIdentifier, credPassword) => {
    setLoading(true);
    setError('');
    try {
      const res = await authApi.login({
        identifier: credIdentifier,
        password: credPassword,
      });
      authStorage.setSession(res.data.token, res.data.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  const handleQuickFill = (acct, autoSubmit = false) => {
    setIdentifier(acct.username);
    setPassword(acct.password);
    setError('');
    if (autoSubmit) {
      performLogin(acct.username, acct.password);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="relative flex flex-col justify-between bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-8 py-10 text-white lg:w-1/2 lg:px-14 lg:py-14">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-600/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">ResolveHub</h1>
            <p className="text-xs text-indigo-200">
              Every complaint deserves a resolution.
            </p>
          </div>
        </div>

        <div className="my-10 max-w-lg space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Complaint & SLA Operations
          </div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Centralize complaints, enforce SLAs, and act through Claude + MCP.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Sign in to triage urgent customer issues, balance support team workloads, monitor real-time SLA compliance, and review analytics across all channels.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs text-slate-300">
          <div>
            <div className="text-lg font-bold text-white">8 Tools</div>
            <div>Streamable HTTP MCP</div>
          </div>
          <div>
            <div className="text-lg font-bold text-white">Real-Time</div>
            <div>SLA Breach Tracking</div>
          </div>
          <div>
            <div className="text-lg font-bold text-white">Full Audit</div>
            <div>Agent & Team History</div>
          </div>
        </div>
      </div>

      {/* Right Sign In Form */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-10 sm:px-10">
        <div className="w-full max-w-md space-y-6">
          <div className="card p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">
                Sign in to ResolveHub
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your username or work email to access the dashboard.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username or Email
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    required
                    autoComplete="username"
                    className="input-field pl-9"
                    placeholder="nithin.admin or admin@resolvehub.io"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="input-field pl-9 pr-10"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2.5"
              >
                <LogIn className="h-4 w-4" />
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>

          {/* Test Accounts for Quick Testing */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
              Test Accounts (Click to Autofill)
            </div>
            <div className="space-y-2">
              {TEST_ACCOUNTS.map((acct) => (
                <div
                  key={acct.username}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900">
                        {acct.name}
                      </span>
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                        {acct.label}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-600 truncate">
                      {acct.username} / {acct.password}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickFill(acct, false)}
                      className="btn-secondary px-2.5 py-1 text-[11px]"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickFill(acct, true)}
                      className="btn-primary px-2.5 py-1 text-[11px]"
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
