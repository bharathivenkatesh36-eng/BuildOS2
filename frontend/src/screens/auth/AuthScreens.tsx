import React, { useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ImageWithFallback } from '../../components/ImageWithFallback';

const AuthSplitLayout: React.FC<{
  eyebrow: string;
  headline: string;
  subcopy: string;
  children: React.ReactNode;
}> = ({ eyebrow, headline, subcopy, children }) => {
  const { navigate } = useBuildOS();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light-surface-variant">
      {/* Left: Twilight Architectural Showcase */}
      <aside className="lg:col-span-5 relative bg-light-primary text-white min-h-[280px] lg:min-h-screen flex flex-col justify-between overflow-hidden">
        <ImageWithFallback
          src={IMAGES.hero_residence_twilight}
          alt="Contemporary architectural residence at twilight"
          className="absolute inset-0 w-full h-full object-cover object-center"
          fallbackLabel="BUILDOS ARCHITECTURAL STUDIO"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-10 via-deep-navy/75 to-deep-navy/60" />

        <div className="relative z-10 p-gutter-lg lg:p-gutter-xl flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-gutter-sm cursor-pointer"
          >
            <span className="w-6 h-6 border border-muted-bronze bg-light-primary flex items-center justify-center rounded-xs">
              <span className="w-2.5 h-2.5 bg-muted-bronze block" />
            </span>
            <span className="font-display text-headline-sm tracking-widest uppercase text-white">
              BUILDOS
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-label text-label-sm uppercase text-warm-ivory hover:text-bronze-80 cursor-pointer"
          >
            Back to Home
          </button>
        </div>

        <div className="relative z-10 p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-bronze-80 uppercase tracking-widest">
            {eyebrow}
          </span>
          <h2 className="font-display text-headline-lg-mobile lg:text-headline-lg text-white text-balance">
            {headline}
          </h2>
          <p className="font-body text-body-md text-warm-ivory/90 text-pretty">{subcopy}</p>
        </div>
      </aside>

      {/* Right: Form Panel */}
      <main className="lg:col-span-7 bg-light-surface-variant flex flex-col justify-center px-gutter-lg py-gutter-xl lg:px-section">
        <div className="w-full max-w-md mx-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-xl flex flex-col gap-gutter-lg">
          {children}
        </div>
      </main>
    </div>
  );
};

export const SignInScreen: React.FC = () => {
  const { navigate, updateUser, signInWithGoogle } = useBuildOS();
  const [email, setEmail] = useState('m.vance@vancepartners.arch');
  const [password, setPassword] = useState('BuildOS2026!');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      navigate('dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked by popup settings.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@') || password.length < 4) {
      setError('Please enter a valid email address and password.');
      return;
    }
    setError(null);
    updateUser({ email: email.trim() });
    navigate('dashboard');
  };

  return (
    <AuthSplitLayout
      eyebrow="STUDIO ACCESS"
      headline="One Shared Building Model Across Every Discipline."
      subcopy="Sign in to access active 2D floor plans, live 3D BIM cutaways, and engineering approvals."
    >
      <div className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-md">
        <span className="font-mono text-mono-sm text-bronze-40 uppercase">SIGN IN</span>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Welcome Back</h1>
        <p className="font-body text-body-sm text-light-outline">
          Sign in with Google for multi-device Cloud Sync or continue with studio demo credentials.
        </p>
      </div>

      {error && (
        <div className="p-gutter-sm bg-error/10 border border-error rounded-xs font-body text-body-sm text-error">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleBusy}
        className="w-full py-gutter-sm px-gutter-md bg-white border border-light-outline-variant hover:border-light-primary rounded-sm flex items-center justify-center gap-gutter-sm font-label text-label-md uppercase text-light-on-surface transition-colors cursor-pointer disabled:opacity-60"
      >
        <span className="material-symbols-outlined text-[18px] text-bronze-40">cloud_sync</span>
        <span>{googleBusy ? 'Connecting Google Account...' : 'Continue with Google (Cloud Sync)'}</span>
      </button>

      <div className="flex items-center gap-gutter-sm">
        <span className="h-px flex-1 bg-light-outline-variant" />
        <span className="font-mono text-[10px] uppercase text-light-outline">Or Local Studio Mode</span>
        <span className="h-px flex-1 bg-light-outline-variant" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase text-light-on-surface">
            Work Email
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@practice.arch"
            className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label
              htmlFor="signin-password"
              className="font-label text-label-md uppercase text-light-on-surface"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => navigate('password-recovery')}
              className="font-label text-label-sm uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <input
              id="signin-password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm pr-10 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-outline hover:text-light-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {showPw ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        <label className="flex items-center gap-gutter-sm cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Keep this workstation signed in for 30 days
          </span>
        </label>

        <button
          type="submit"
          className="w-full py-gutter-sm bg-light-primary text-white rounded-sm border border-light-primary hover:bg-navy-20 font-label text-label-lg uppercase transition-colors duration-state-change cursor-pointer"
        >
          Sign In to Workspace
        </button>
      </form>

      <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
        <span className="font-body text-body-sm text-light-outline">New to BUILDOS?</span>
        <button
          type="button"
          onClick={() => navigate('create-account')}
          className="font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
        >
          Create Studio Account
        </button>
      </div>
    </AuthSplitLayout>
  );
};

export const CreateAccountScreen: React.FC = () => {
  const { navigate, updateUser, signInWithGoogle } = useBuildOS();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [org, setOrg] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleRegister = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      navigate('onboarding');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google registration was cancelled or blocked.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@')) {
      setError('Please enter your full name and a valid work email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreed) {
      setError('Please accept the BUILDOS Studio Terms to continue.');
      return;
    }
    setError(null);
    updateUser({
      name: name.trim(),
      email: email.trim(),
      studio: org.trim() || 'Vance Architectural Partners',
    });
    navigate('onboarding');
  };

  return (
    <AuthSplitLayout
      eyebrow="NEW STUDIO REGISTRATION"
      headline="Establish Your Architectural Workspace."
      subcopy="Unite architects, structural engineers, MEP teams, and project owners inside one calibrated workspace."
    >
      <div className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-md">
        <span className="font-mono text-mono-sm text-bronze-40 uppercase">CREATE ACCOUNT</span>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Start With BUILDOS
        </h1>
        <p className="font-body text-body-sm text-light-outline">
          Register with Google Cloud Sync or create a local workstation profile.
        </p>
      </div>

      {error && (
        <div className="p-gutter-sm bg-error/10 border border-error rounded-xs font-body text-body-sm text-error">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleRegister}
        disabled={googleBusy}
        className="w-full py-gutter-sm px-gutter-md bg-white border border-light-outline-variant hover:border-light-primary rounded-sm flex items-center justify-center gap-gutter-sm font-label text-label-md uppercase text-light-on-surface transition-colors cursor-pointer disabled:opacity-60"
      >
        <span className="material-symbols-outlined text-[18px] text-bronze-40">cloud_sync</span>
        <span>{googleBusy ? 'Connecting Google Account...' : 'Sign Up with Google'}</span>
      </button>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm" noValidate>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase text-light-on-surface">
            Full Name
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Elena Rostova"
            className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase text-light-on-surface">
            Studio Email
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.rostova@studio.arch"
            className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md uppercase text-light-on-surface">
            Practice / Organization
          </span>
          <input
            type="text"
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            placeholder="Vance Architectural Partners"
            className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Confirm
            </span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>

        <label className="flex items-start gap-gutter-sm pt-gutter-xs cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            I agree to the BUILDOS Collaborative Workspace Terms and Confidentiality Policy.
          </span>
        </label>

        <button
          type="submit"
          className="mt-gutter-xs w-full py-gutter-sm bg-light-primary text-white rounded-sm border border-light-primary hover:bg-navy-20 font-label text-label-lg uppercase transition-colors duration-state-change cursor-pointer"
        >
          Create Account &amp; Continue
        </button>
      </form>

      <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
        <span className="font-body text-body-sm text-light-outline">Already registered?</span>
        <button
          type="button"
          onClick={() => navigate('signin')}
          className="font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
        >
          Sign In
        </button>
      </div>
    </AuthSplitLayout>
  );
};

export const PasswordRecoveryScreen: React.FC = () => {
  const { navigate } = useBuildOS();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter the email address associated with your BUILDOS studio account.');
      return;
    }
    setError(null);
    setSent(true);
  };

  return (
    <AuthSplitLayout
      eyebrow="CREDENTIAL RECOVERY"
      headline="Restore Access to Your Studio Models."
      subcopy="Verify your practice email address to receive a secure single-use workstation reset link."
    >
      {sent ? (
        <div className="flex flex-col gap-gutter-md">
          <div className="w-10 h-10 bg-success/15 border border-success text-success rounded-xs flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">mark_email_read</span>
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Recovery Link Dispatched
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            If an account exists for <span className="font-mono text-deep-navy">{email}</span>,
            reset instructions have been dispatched.
          </p>
          <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('signin')}
              className="w-full py-gutter-sm bg-light-primary text-white rounded-sm font-label text-label-md uppercase hover:bg-navy-20 cursor-pointer"
            >
              Return to Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
              className="w-full py-gutter-sm border border-light-outline-variant rounded-sm font-label text-label-md uppercase text-light-on-surface hover:border-light-primary cursor-pointer"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-gutter-xs border-b border-light-outline-variant pb-gutter-md">
            <span className="font-mono text-mono-sm text-bronze-40 uppercase">
              PASSWORD RECOVERY
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Reset Password
            </h1>
            <p className="font-body text-body-sm text-light-outline">
              Enter your studio email address and we will send recovery instructions.
            </p>
          </div>

          {error && (
            <div className="p-gutter-sm bg-error/10 border border-error rounded-xs font-body text-body-sm text-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                Work Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="m.vance@vancepartners.arch"
                className="w-full px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              className="w-full py-gutter-sm bg-light-primary text-white rounded-sm font-label text-label-lg uppercase hover:bg-navy-20 cursor-pointer"
            >
              Send Reset Instructions
            </button>
          </form>

          <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('signin')}
              className="font-label text-label-md uppercase text-bronze-40 hover:text-deep-navy cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        </>
      )}
    </AuthSplitLayout>
  );
};
