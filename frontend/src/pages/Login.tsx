import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/?tab=discover';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const loggedIn = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${loggedIn.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Login failed. Please check your credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto flex flex-col">
      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/?tab=discover')}
          aria-label="Back to Discover"
          className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-bold text-gray-800">Sign In</h1>
      </header>

      <main className="flex-1 px-4 py-8 flex flex-col justify-center">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-r from-blue-500 to-purple-600 text-white flex items-center justify-center mx-auto">
              <BookOpen size={24} />
            </div>
            <h2 className="text-xl font-bold text-gray-900">Welcome to BookTracker</h2>
            <p className="text-sm text-gray-500">
              Sign in to bookmark books and track your reading progress.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2"
            >
              <LogIn size={16} />
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-xs text-gray-600 flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-gray-800">Demo Account</p>
              <p>demo@booktracker.app · demo1234</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEmail('demo@booktracker.app');
                setPassword('demo1234');
                setError(null);
              }}
              className="text-xs h-7 px-2.5 bg-white"
            >
              Use Demo
            </Button>
          </div>

          <p className="text-center text-sm text-gray-600">
            Don't have an account?{' '}
            <Link
              to="/register"
              state={{ from: redirectTo }}
              className="text-blue-600 font-medium hover:underline"
            >
              Create account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Login;
