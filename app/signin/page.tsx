'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn, Eye, EyeOff, Mail, Lock, AlertCircle, CheckCircle } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { clearSession, setSession } from '@/lib/sessionManager';

export const dynamic = 'force-dynamic';

function SignInInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitStatus, setSubmitStatus] = useState<'success' | 'error' | null>(null);

  // Restore remembered credentials on initial mount
  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      const savedEmail = localStorage.getItem('swar_remember_email');
      const savedPassword = localStorage.getItem('swar_remember_password');
      const savedRemember = localStorage.getItem('swar_remember_me');

      if (savedRemember === 'false') {
        setRememberMe(false);
      } else if (savedEmail) {
        setRememberMe(true);
        let decodedPassword = '';
        if (savedPassword) {
          try {
            decodedPassword = decodeURIComponent(escape(atob(savedPassword)));
          } catch {
            try {
              decodedPassword = decodeURIComponent(savedPassword);
            } catch {
              decodedPassword = savedPassword;
            }
          }
        }
        setFormData((prev) => ({
          ...prev,
          email: savedEmail,
          password: decodedPassword || prev.password,
        }));
      }
    } catch (err) {
      console.warn('Could not read remembered credentials:', err);
    }
  }, []);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.password.trim()) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters long';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      setSubmitStatus('error');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      // API call to backend
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email, password: formData.password }),
      });

      if (!response.ok) {
        throw new Error('Invalid email or password');
      }

      const raw = await response.json().catch(() => ({}));
      // Support both legacy ({ token, user }) and standardized apiSuccess ({ success, data: { token, user } }).
      const payload = (raw && typeof raw === 'object' && 'data' in raw) ? (raw as any).data : raw;
      const token: string | undefined = (payload as any)?.token;
      const user = (payload as any)?.user;
      setSubmitStatus('success');

      // Save or clear remembered credentials based on checkbox
      try {
        if (typeof window !== 'undefined') {
          if (rememberMe) {
            localStorage.setItem('swar_remember_me', 'true');
            localStorage.setItem('swar_remember_email', formData.email.trim());
            try {
              localStorage.setItem('swar_remember_password', btoa(unescape(encodeURIComponent(formData.password))));
            } catch {
              localStorage.setItem('swar_remember_password', encodeURIComponent(formData.password));
            }
          } else {
            localStorage.setItem('swar_remember_me', 'false');
            localStorage.removeItem('swar_remember_email');
            localStorage.removeItem('swar_remember_password');
          }
        }
      } catch (e) {
        console.warn('Could not save remembered credentials:', e);
      }

      // Reset any stale legacy keys and store unified token for all modules (Website + Life Planner + App)
      if (token && user) {
        clearSession();
        setSession({
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone || '',
            countryCode: user.countryCode || '+91'
          }
        });
      }

      // Redirect after success
      setTimeout(() => {
        // Check if redirectPath is provided, default to workshops page
        const redirectTo = redirectPath && redirectPath !== '/' ? redirectPath : '/workshops';
        router.push(redirectTo);
      }, 1500);
    } catch (err) {
      console.error('Sign-in error:', err);
      setErrors({ general: 'Invalid email or password. Please try again.' });
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
    if (errors.general) {
      setErrors(prev => ({ ...prev, general: '' }));
    }
  };

  return (
    <>
      <Navigation />
      <main className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-br from-yoga-50 via-white to-yoga-50">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-yoga-100">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogIn className="h-8 w-8 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-800 mb-2">One Sign In for Everything</h1>
              <p className="text-gray-600 text-sm">
                Sign in once to access Life Planner, Workshops, E-Learning &amp; your Swar Yoga account
              </p>
              {redirectPath && redirectPath !== '/' && (
                <div className="mt-2 text-sm text-green-600 font-medium">
                  Please sign in to open {redirectPath.startsWith('/life-planner') ? 'Life Planner' :
                                         redirectPath === 'account' ? 'your account' : 
                                         redirectPath === 'cart' ? 'your cart' : 
                                         redirectPath === 'checkout' ? 'checkout' : redirectPath}
                </div>
              )}
            </div>

            {/* Status Messages */}
            {submitStatus === 'success' && (
              <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-3">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="text-green-800">Sign in successful! Redirecting...</span>
              </div>
            )}

            {errors.general && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-3">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <span className="text-red-800">{errors.general}</span>
              </div>
            )}

            {/* Sign In Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors ${
                      errors.email ? 'border-red-400 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="Enter your email address"
                    autoComplete="email"
                  />
                </div>
                {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    className={`w-full pl-10 pr-12 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors ${
                      errors.password ? 'border-red-400 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
              </div>

              {/* Remember Password & Forgot Password */}
              <div className="flex items-center justify-between">
                <label className="flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer accent-green-600"
                  />
                  <span className="ml-2 text-sm text-gray-700 font-medium">Remember password</span>
                </label>
                <Link href="/forgot-password" className="text-sm font-semibold text-green-600 hover:text-green-700">
                  Forgot password?
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-3 px-4 rounded-lg font-semibold hover:from-green-700 hover:to-green-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            {/* Sign Up Link */}
            <div className="mt-8 text-center">
              <p className="text-gray-600">
                Don't have an account?{' '}
                <Link
                  href={`/signup${redirectPath && redirectPath !== '/' ? `?redirect=${redirectPath}` : ''}`}
                  className="text-green-600 hover:text-green-700 font-medium"
                >
                  Sign up here
                </Link>
              </p>
            </div>

            {/* Access Info */}
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg text-center">
              <p className="text-sm text-green-800">
                Single sign-in unlocks Life Planner, Workshops, E-Learning &amp; Community across web and mobile app.
              </p>
            </div>

            {/* Help Text */}
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800 font-medium mb-2">Need Help?</p>
              <p className="text-xs text-blue-700">Don't have an account? <a href="/signup" className="text-blue-600 hover:underline">Sign up here</a></p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function SignIn() {
  return (
    <Suspense fallback={null}>
      <SignInInner />
    </Suspense>
  );
}
