import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Orbit,
  RotateCcw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  QuantumLoginCanvas3D,
  type LoginFocusField,
  type LoginVisualStatus,
} from './QuantumLoginCanvas3D';

export interface AuthTerminal3DProps {
  rememberedDeviceId: string | null;
  authMode: 'signin' | 'signup';
  onAuthModeChange: (mode: 'signin' | 'signup') => void;
  onGoogleLogin: () => Promise<void>;
  onEmailAuth: (params: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    displayName: string;
  }) => Promise<void>;
  onCopyDeviceId: (id: string) => void;
  loading: boolean;
  errorMsg: string | null;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const AuthTerminal3D: React.FC<AuthTerminal3DProps> = ({
  rememberedDeviceId,
  authMode,
  onAuthModeChange,
  onGoogleLogin,
  onEmailAuth,
  onCopyDeviceId,
  loading,
  errorMsg,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedDevice, setCopiedDevice] = useState(false);
  const [focusField, setFocusField] = useState<LoginFocusField>('none');
  const [activityPulse, setActivityPulse] = useState(0);
  const [inspectMode, setInspectMode] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  // Compositor-only spring-damped 3D perspective tilt on the auth portal card
  const normX = useMotionValue(0);
  const normY = useMotionValue(0);
  const smoothX = useSpring(normX, { stiffness: 180, damping: 24, mass: 0.6 });
  const smoothY = useSpring(normY, { stiffness: 180, damping: 24, mass: 0.6 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-6.5, 6.5]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [5.5, -5.5]);
  const specularX = useTransform(smoothX, [-0.5, 0.5], [-40, 40]);

  const activeError = localError || errorMsg;
  const visualStatus: LoginVisualStatus = loading ? 'loading' : activeError ? 'error' : 'idle';

  // Trigger a subtle 3D wave pulse when switching modes or receiving an error
  useEffect(() => {
    setActivityPulse((n) => n + 1);
  }, [authMode, activeError]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const y = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    normX.set(x);
    normY.set(y);
  };

  const handleCardPointerLeave = () => {
    normX.set(0);
    normY.set(0);
  };

  const bumpPulse = () => {
    setActivityPulse((n) => n + 1);
  };

  const handleDeviceCopyClick = () => {
    if (!rememberedDeviceId) return;
    onCopyDeviceId(rememberedDeviceId);
    bumpPulse();
    setCopiedDevice(true);
    window.setTimeout(() => setCopiedDevice(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    bumpPulse();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (authMode === 'signup' && displayName.trim().length < 2) {
      setLocalError('Enter an operator name (min 2 characters).');
      return;
    }

    await onEmailAuth({
      mode: authMode,
      email: trimmedEmail,
      password,
      displayName: displayName.trim(),
    });
  };

  return (
    <div className="login-shell-3d relative min-h-[100svh] w-full overflow-x-hidden flex flex-col">
      {/* Real-Time Interactive Three.js WebGL 3D Quantum Vault Backdrop */}
      <QuantumLoginCanvas3D
        authMode={authMode}
        focusField={focusField}
        activityPulse={activityPulse}
        status={visualStatus}
        inspectMode={inspectMode}
      />

      {/* Soft Directional Scrim for High-Contrast Typography (no blur over WebGL) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[1] pointer-events-none transition-opacity duration-500 ${
          inspectMode ? 'opacity-20' : 'opacity-100'
        }`}
        style={{
          background:
            'linear-gradient(100deg, rgba(2,8,18,0.18) 0%, rgba(2,8,18,0.08) 44%, rgba(2,8,18,0.68) 76%, rgba(2,8,18,0.86) 100%)',
        }}
      />

      {/* Top Corner 3D Inspect Toggle */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setInspectMode((v) => !v);
            bumpPulse();
          }}
          className="min-h-[44px] px-3.5 rounded-xl border border-cyan-300/35 bg-[#051324]/90 hover:bg-[#09203a] hover:border-cyan-300/65 text-cyan-100 font-mono text-[11px] font-bold tracking-wider uppercase inline-flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          aria-pressed={inspectMode}
        >
          {inspectMode ? <RotateCcw className="w-3.5 h-3.5 text-cyan-300" /> : <Orbit className="w-3.5 h-3.5 text-cyan-300" />}
          <span>{inspectMode ? 'Back to Sign In' : 'Inspect 3D'}</span>
        </button>
      </div>

      {/* Inspect Mode Caption */}
      <AnimatePresence>
        {inspectMode && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="fixed bottom-6 inset-x-0 z-20 flex justify-center px-4 pointer-events-none"
          >
            <div className="px-4 py-2 rounded-xl border border-cyan-300/25 bg-[#041120]/90 font-mono text-[11px] text-cyan-100/90 tracking-wide">
              Drag to orbit 360° · Scroll to zoom Quantum Vault
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Responsive Split Stage (pointer-events-none on wrapper so empty space drags the 3D scene!) */}
      <main
        className={`relative z-10 flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8 pointer-events-none transition-all duration-500 ${
          inspectMode ? 'opacity-0 translate-y-4 scale-[0.98]' : 'opacity-100 translate-y-0 scale-100'
        }`}
        aria-hidden={inspectMode}
      >
        {/* Left Focal Zone: Unobstructed 3D Quantum Vault Core + Clean Display Wordmark */}
        <div className="lg:col-span-6 xl:col-span-7 flex flex-col justify-between min-h-[215px] sm:min-h-[250px] lg:min-h-[600px] pt-8 lg:pt-4 pb-1 lg:pb-6 text-center lg:text-left">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
            className="space-y-2.5 max-w-md mx-auto lg:mx-0"
          >
            <p className="font-mono text-[11px] font-bold tracking-[0.28em] text-cyan-300/90 uppercase">
              Quantum Access Portal
            </p>
            <h1 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-[0.06em] leading-[1.02] text-transparent bg-clip-text bg-gradient-to-b from-[#f4feff] via-[#a5eeff] to-[#29b6f6]">
              AERIX AI
            </h1>
            <p className="font-sans text-sm sm:text-[15px] text-slate-300/90 leading-relaxed max-w-sm mx-auto lg:mx-0 hidden lg:block">
              Global trend-pattern intelligence with quantum-wave dual-market color arbitration and permanent device binding.
            </p>
          </motion.div>

          {/* Desktop subtle bottom legend anchored cleanly below the 3D sculpture */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="hidden lg:flex items-center gap-6 font-mono text-[11px] text-slate-300/80"
          >
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Green / Red Wave
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              32-Trend Engine
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-300" />
              Drag to orbit 3D core
            </span>
          </motion.div>
        </div>

        {/* Right Zone: Interactive 3D Animated Auth Portal Card */}
        <div className="lg:col-span-6 xl:col-span-5 flex justify-center lg:justify-end w-full pb-6 lg:pb-0">
          <div
            ref={stageRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
            className={`auth-3d-stage w-full max-w-[430px] ${inspectMode ? 'pointer-events-none' : 'pointer-events-auto'}`}
          >
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 26, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.08, ease: EASE_OUT_EXPO }}
              style={
                prefersReducedMotion
                  ? undefined
                  : {
                      rotateX,
                      rotateY,
                      transformPerspective: 1200,
                      transformStyle: 'preserve-3d',
                    }
              }
              className="login-panel-3d"
              aria-label="AERIX AI Authentication Portal"
            >
              {/* Animated Specular Rim Highlight (compositor transform only) */}
              <motion.div
                aria-hidden="true"
                style={prefersReducedMotion ? undefined : { x: specularX }}
                className="pointer-events-none absolute -top-px left-[14%] right-[14%] h-[2px] bg-gradient-to-r from-transparent via-cyan-200 to-transparent opacity-90"
              />

              <div className="relative z-10">
                {/* Panel Header */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors duration-300 ${
                        focusField === 'password'
                          ? 'border-amber-300/60 bg-amber-400/15 text-amber-200'
                          : 'border-cyan-300/40 bg-cyan-400/12 text-cyan-200'
                      }`}
                    >
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-mono text-[10px] font-bold tracking-[0.18em] text-cyan-300/85 uppercase">
                        {focusField === 'password' ? 'Shield Iris Engaged' : 'Secure Authentication'}
                      </div>
                      <h2 className="font-display text-[19px] font-extrabold text-slate-50 leading-tight mt-0.5">
                        Account &amp; Device Binding
                      </h2>
                    </div>
                  </div>
                  <div
                    className="w-8 h-8 rounded-full border border-cyan-300/30 bg-cyan-400/10 flex items-center justify-center text-cyan-200 shrink-0"
                    title="Permanent AERIX Device Lock"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>

                {/* Permanent AERIX Device ID Box */}
                <div className="login-device-card">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
                    <span className="text-cyan-200/95">Permanent Device ID</span>
                    <span className="text-slate-400">
                      {rememberedDeviceId ? 'Bound' : 'Unique per Gmail'}
                    </span>
                  </div>

                  {rememberedDeviceId ? (
                    <div className="login-device-id select-all">{rememberedDeviceId}</div>
                  ) : (
                    <div className="py-2.5 flex flex-col items-center gap-1 text-center">
                      <div className="inline-flex items-center gap-2 font-mono text-base sm:text-[17px] font-extrabold tracking-[0.14em] text-cyan-100">
                        <Fingerprint className="w-5 h-5 text-cyan-300" />
                        <span>AERIX-AUTO-SYNC</span>
                      </div>
                      <p className="font-sans text-[11.5px] text-slate-400 leading-snug max-w-[290px]">
                        Generated automatically and bound to your account upon sign-in.
                      </p>
                    </div>
                  )}

                  {rememberedDeviceId && (
                    <button
                      type="button"
                      onClick={handleDeviceCopyClick}
                      className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl border border-cyan-300/28 bg-cyan-400/8 hover:bg-cyan-400/16 text-cyan-100 font-mono text-[11px] font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-colors active:scale-[0.985] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                    >
                      {copiedDevice ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedDevice ? 'Device ID Copied' : 'Copy Device ID'}</span>
                    </button>
                  )}
                </div>

                {/* Google Login CTA */}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setLocalError(null);
                    bumpPulse();
                    void onGoogleLogin();
                  }}
                  className="mt-4 w-full min-h-[48px] px-4 rounded-2xl border border-cyan-300/40 bg-gradient-to-r from-[#092038] via-[#0e2d4c] to-[#092038] hover:from-[#0d2c4b] hover:to-[#133b61] hover:border-cyan-200/65 text-slate-50 font-display text-[13px] font-bold tracking-[0.06em] flex items-center justify-center gap-3 shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-all active:scale-[0.985] cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M3.6 7.4l3.2 2.3C7.7 7.7 9.7 6.3 12 6.3c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 21.5c2.5 0 4.7-.8 6.2-2.3l-2.9-2.4c-.8.5-1.8.9-3.3.9-2.9 0-5.3-1.9-6.2-4.6l-3.1 2.4c1.5 3.6 5.1 6 9.3 6z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.6-2.1 3.3l2.9 2.4c1.7-1.6 2.9-3.9 2.9-8z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                {/* Divider */}
                <div className="my-3.5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-sky-300/18" />
                  <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
                    or email
                  </span>
                  <div className="h-px flex-1 bg-sky-300/18" />
                </div>

                {/* Animated Sign-In / Create Account Switcher */}
                <div
                  className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#030c17] border border-sky-300/22 relative"
                  role="tablist"
                  aria-label="Authentication mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'signin'}
                    onClick={() => {
                      setLocalError(null);
                      onAuthModeChange('signin');
                    }}
                    className={`relative min-h-[44px] rounded-xl font-mono text-[11px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-300 ${
                      authMode === 'signin' ? 'text-cyan-50' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {authMode === 'signin' && (
                      <motion.span
                        layoutId="auth-mode-indicator"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500/30 to-sky-500/22 border border-cyan-300/50 -z-10"
                      />
                    )}
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'signup'}
                    onClick={() => {
                      setLocalError(null);
                      onAuthModeChange('signup');
                    }}
                    className={`relative min-h-[44px] rounded-xl font-mono text-[11px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-300 ${
                      authMode === 'signup' ? 'text-cyan-50' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {authMode === 'signup' && (
                      <motion.span
                        layoutId="auth-mode-indicator"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-500/35 to-cyan-500/25 border border-indigo-300/50 -z-10"
                      />
                    )}
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Account</span>
                  </button>
                </div>

                {/* Email / Password Form */}
                <form onSubmit={handleSubmit} className="mt-3 space-y-2.5" noValidate>
                  <AnimatePresence initial={false}>
                    {authMode === 'signup' && (
                      <motion.div
                        key="signup-name"
                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0, y: -6 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        className="overflow-hidden"
                      >
                        <div className="relative pt-0.5">
                          <label htmlFor="auth-display-name" className="sr-only">
                            Operator Name
                          </label>
                          <User className="w-4 h-4 text-cyan-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-display-name"
                            type="text"
                            value={displayName}
                            onFocus={() => setFocusField('name')}
                            onBlur={() => setFocusField('none')}
                            onChange={(e) => {
                              setDisplayName(e.target.value);
                              bumpPulse();
                            }}
                            placeholder="Operator name"
                            autoComplete="name"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#030e1b] border border-sky-300/25 focus:border-cyan-300 focus:outline-none text-[13px] font-sans text-slate-50 placeholder:text-slate-500 transition-colors"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="relative">
                    <label htmlFor="auth-email" className="sr-only">
                      Email Address
                    </label>
                    <Mail className="w-4 h-4 text-cyan-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onFocus={() => setFocusField('email')}
                      onBlur={() => setFocusField('none')}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        bumpPulse();
                      }}
                      placeholder="Email address"
                      autoComplete="email"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#030e1b] border border-sky-300/25 focus:border-cyan-300 focus:outline-none text-[13px] font-sans text-slate-50 placeholder:text-slate-500 transition-colors"
                    />
                  </div>

                  <div className="relative">
                    <label htmlFor="auth-password" className="sr-only">
                      Password
                    </label>
                    <KeyRound
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
                        focusField === 'password' ? 'text-amber-300' : 'text-cyan-300/75'
                      }`}
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onFocus={() => setFocusField('password')}
                      onBlur={() => setFocusField('none')}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        bumpPulse();
                      }}
                      placeholder={authMode === 'signup' ? 'Create password (min 6 chars)' : 'Password'}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      className="w-full min-h-[46px] pl-10 pr-12 rounded-xl bg-[#030e1b] border border-sky-300/25 focus:border-amber-300/80 focus:outline-none text-[13px] font-sans text-slate-50 placeholder:text-slate-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-cyan-200 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <AnimatePresence>
                    {activeError && (
                      <motion.div
                        key="auth-error"
                        role="alert"
                        initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-3.5 py-2.5 text-[12px] font-medium text-rose-100 text-center"
                      >
                        {activeError}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <motion.button
                    type="submit"
                    disabled={loading}
                    whileHover={prefersReducedMotion || loading ? undefined : { y: -1 }}
                    whileTap={prefersReducedMotion || loading ? undefined : { scale: 0.985 }}
                    className="login-access-btn mt-1.5"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>
                      {loading
                        ? 'VERIFYING & BINDING KEY...'
                        : authMode === 'signup'
                          ? 'CREATE ACCOUNT & GENERATE ID'
                          : 'ACCESS AERIX AI'}
                    </span>
                    <ArrowRight className="w-4 h-4 ml-auto shrink-0" />
                  </motion.button>
                </form>

                <p className="mt-3.5 text-center font-mono text-[10px] tracking-[0.12em] text-slate-400 uppercase">
                  Unique device ID · Subscription gated
                </p>
              </div>
            </motion.section>

            <div className="mt-4 text-center font-mono text-[10px] tracking-[0.16em] text-slate-400/80 uppercase">
              AERIX AI © 2026 · Quantum Trend Terminal
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
