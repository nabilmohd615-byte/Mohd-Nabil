import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { LOCK_ACCOUNT_NAME, verifyLoginPassword } from '../utils/authLock';
import { OPERIX_BANNER_SRC } from './OperixLogo';

export function LoginLockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your password to unlock Operix.');
      return;
    }
    if (!verifyLoginPassword(password)) {
      setError('Incorrect password. Please try again.');
      return;
    }
    setError('');
    setPassword('');
    onUnlock();
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-3.5 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md glass-panel rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="relative h-32 sm:h-36 bg-white overflow-hidden border-b border-slate-200/75">
          {!imgError ? (
            <img
              src={OPERIX_BANNER_SRC}
              alt="Operix Corporate Banner"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain object-center"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-display font-bold text-2xl text-[#16324f]">
              OPERIX
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-white/75 via-transparent to-transparent pointer-events-none" />
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-teal-700">
                Arabian Glory Factory · Plastic Manufacturing ERP
              </div>
              <h1 className="font-display font-bold text-xl text-slate-900 mt-0.5">
                Sign In to Continue
              </h1>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#16324f] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-account-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              Authorized Account Name
            </label>
            <div className="relative">
              <input
                id="login-account-name"
                type="text"
                value={LOCK_ACCOUNT_NAME}
                readOnly
                className="w-full h-11 px-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-50/90 text-base font-bold text-slate-900 focus:outline-none cursor-default"
              />
              <ShieldCheck className="w-4 h-4 text-teal-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-600 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter password"
                autoComplete="current-password"
                autoFocus
                className="w-full h-11 px-3.5 pr-12 rounded-xl border border-slate-200 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#16324f] hover:bg-[#0f243a] active:scale-[0.99] text-white text-sm font-semibold shadow-[0_4px_14px_rgba(22,50,79,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            Unlock Workspace
          </button>
        </form>
      </motion.div>
    </div>
  );
}
