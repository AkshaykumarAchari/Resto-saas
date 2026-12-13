import { apiFetch as fetch } from '../../../utils/apiFetch';
import React, { useState, useRef } from "react";
import { login } from "../../../utils/apiFetch";
import "./Login.css";
import { API_URL } from '../../../config';

// ─── Interfaces ──────────────────────────────────────────────────────────────
type ScreenType = "signin" | "signup" | "forgot" | "code" | "newpassword" | "done";

interface NavigateProps {
  onNavigate: (screen: ScreenType) => void;
  onLoginSuccess?: (restId: string) => void; // ADDED: To tell main.tsx we succeeded
}

interface InputFieldProps {
  label: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hasToggle?: boolean;
}

// ─── Google Icon ──────────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
      <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z"/>
    </svg>
  );
}

// ─── Eye Icon ─────────────────────────────────────────────────────────────────
function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ─── CheckIcon ────────────────────────────────────────────────────────────────
function CheckIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#5bb89a" strokeWidth="2.5">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

// ─── Input Field ─────────────────────────────────────────────────────────────
function InputField({ label, type = "text", placeholder, value, onChange, hasToggle = false }: InputFieldProps) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="field__label">{label}</label>
      <div className="field__wrap">
        <input
          className="field__input"
          type={hasToggle ? (show ? "text" : "password") : type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
        {hasToggle && (
          <button type="button" className="field__toggle" onClick={() => setShow(s => !s)}>
            <EyeIcon visible={show} />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Screen: Sign In ─────────────────────────────────────────────────────────
function SignInScreen({ onNavigate, onLoginSuccess }: NavigateProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const isGoogleLoading = false;
  const handleGoogleSignIn = () => setGoogleError('Google sign-in is unavailable. Use your provisioned login and password.');
  const handleSignIn = async () => {
    if (isLoading) return;
    setIsLoading(true); setGoogleError('');
    try {
      const current = await login(email, password);
      onLoginSuccess?.(current.principal.restaurantId);
    } catch (e) { setGoogleError(e instanceof Error ? e.message : 'Unable to sign in.'); }
    finally { setIsLoading(false); }
  };

  return (
    <div className="form-panel" key="signin">
      <div className="form-content">
        <h1 className="form-title">Welcome Back</h1>
        <p className="form-subtitle">Enter your credentials to access your account.</p>
        
        {/* ── Google Sign-In Button ─────────────────────────────────────── */}
        <button
          className="btn-google"
          onClick={() => {
            setGoogleError("");
            handleGoogleSignIn();
          }}
          disabled={isGoogleLoading}
          style={{ opacity: isGoogleLoading ? 0.7 : 1, cursor: isGoogleLoading ? 'wait' : 'pointer' }}
        >
          <GoogleIcon />
          {isGoogleLoading ? "Verifying with Google..." : "Sign in with Google"}
        </button>

        {/* Inline error message for Google auth — no alert() popups */}
        {googleError && (
          <p style={{ color: '#c0392b', fontSize: '0.8rem', margin: '-4px 0 8px', textAlign: 'center' }}>
            {googleError}
          </p>
        )}

        <div className="divider"><span>Or use email</span></div>
        <InputField label="Email" type="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.target.value)} />
        <InputField label="Password" placeholder="Enter password" value={password} onChange={e => setPassword(e.target.value)} hasToggle />
        <div className="form-row">
          <label className="checkbox-label">
            <input type="checkbox" disabled checked={remember} onChange={e => setRemember(e.target.checked)} />
            Remember me (unavailable)
          </label>
          <button className="btn-link" onClick={() => onNavigate("forgot")}>Forgot Password?</button>
        </div>
        <button className="btn-primary" disabled={isLoading} onClick={handleSignIn}>{isLoading ? "Signing in…" : "Sign In"}</button>
        <p className="form-footer">Don't have an account? <button className="btn-link" onClick={() => onNavigate("signup")}>Create an account</button></p>
      </div>
    </div>
  );
}

// ─── Screen: Sign Up ─────────────────────────────────────────────────────────
function SignUpScreen({ onNavigate, onLoginSuccess }: NavigateProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // ── Local UI state ───────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(false);
  const [signUpError, setSignUpError] = useState("");

  // ── Wired to POST /api/auth/admin-signup ─────────────────────────────────
  const handleSignUp = async () => {
    setSignUpError("");

    // Client-side guard — prevents an empty request hitting the server
    if (!name.trim() || !email.trim() || !password.trim()) {
      setSignUpError("Please fill in all fields before signing up.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/admin-signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantName: name, email, password }),
      });

      const data = await res.json();

      if (res.ok && data.restaurantId) {
        // ✅ 201 Success — bubble up to main.tsx to set isAuthenticated = true
        // (auto-login: user lands directly on the Admin Dashboard)
        onLoginSuccess?.(data.restaurantId);
      } else {
        // Server returned a structured error (e.g. 409 duplicate, 400 validation)
        setSignUpError(data.error || "Sign-up failed. Please try again.");
      }
    } catch (err) {
      console.error("Sign-up fetch error:", err);
      setSignUpError("Could not connect to the server. Make sure the backend is running.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="form-panel" key="signup">
      <div className="form-content">
        <h1 className="form-title">Create Your Account</h1>
        <p className="form-subtitle">Create an account to easily manage your shop.</p>
        <button className="btn-google">
          <GoogleIcon /> Sign up with Google
        </button>
        <div className="divider"><span>Or use email</span></div>
        <InputField label="Restaurant Name" placeholder="Enter your restaurant name" value={name} onChange={e => setName(e.target.value)} />
        <InputField label="Email" type="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.target.value)} />
        <InputField label="Password" placeholder="Create a password" value={password} onChange={e => setPassword(e.target.value)} hasToggle />

        {/* Inline error — no alert() popups, consistent with SignInScreen pattern */}
        {signUpError && (
          <p style={{ color: '#c0392b', fontSize: '0.8rem', margin: '-4px 0 8px', textAlign: 'center' }}>
            {signUpError}
          </p>
        )}

        <button
          className="btn-primary"
          onClick={handleSignUp}
          disabled={isLoading}
          style={{ opacity: isLoading ? 0.7 : 1, cursor: isLoading ? 'wait' : 'pointer' }}
        >
          {isLoading ? "Creating Account..." : "Sign Up"}
        </button>
        <p className="form-footer">Already have an account? <button className="btn-link" onClick={() => onNavigate("signin")}>Sign In</button></p>
      </div>
    </div>
  );
}

// ─── Screen: Forgot Password ─────────────────────────────────────────────────
function ForgotScreen({ onNavigate }: NavigateProps) {
  const [email, setEmail] = useState("");
  return (
    <div className="form-panel" key="forgot">
      <div className="form-content">
        <h1 className="form-title">Forgot Password</h1>
        <p className="form-subtitle">No worries, we'll send you reset instructions.</p>
        <InputField label="Email" type="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.target.value)} />
        <button className="btn-primary" onClick={() => onNavigate("code")}>Reset Password</button>
        <p className="form-footer">Back to <button className="btn-link" onClick={() => onNavigate("signin")}>Sign In</button></p>
      </div>
    </div>
  );
}

// ─── Screen: Enter Code ──────────────────────────────────────────────────────
function CodeScreen({ onNavigate }: NavigateProps) {
  const [digits, setDigits] = useState<string[]>(["9", "0", "0", "0"]);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  const handleChange = (i: number, val: string) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    if (val && i < 3) refs[i + 1].current?.focus();
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs[i - 1].current?.focus();
  };

  return (
    <div className="form-panel" key="code">
      <div className="form-content">
        <h1 className="form-title">Enter Code</h1>
        <p className="form-subtitle">We sent a code to <span className="text-accent">your email</span>.</p>
        <div className="otp-grid">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={refs[i]}
              className="otp-input"
              maxLength={1}
              value={d}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
            />
          ))}
        </div>
        <button className="btn-primary" onClick={() => onNavigate("newpassword")}>Verify Code</button>
        <button className="btn-outline" onClick={() => {}}>Resend</button>
        <p className="form-footer">Back to <button className="btn-link" onClick={() => onNavigate("signin")}>Sign In</button></p>
      </div>
    </div>
  );
}

// ─── Screen: New Password ────────────────────────────────────────────────────
function NewPasswordScreen({ onNavigate }: NavigateProps) {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  return (
    <div className="form-panel" key="newpassword">
      <div className="form-content">
        <h1 className="form-title">Set a New Password</h1>
        <p className="form-subtitle">Must be at least 8 characters.</p>
        <InputField label="Password" placeholder="Enter password" value={pw} onChange={e => setPw(e.target.value)} hasToggle />
        <InputField label="Confirm Password" placeholder="Enter password" value={confirm} onChange={e => setConfirm(e.target.value)} hasToggle />
        <button className="btn-primary" onClick={() => onNavigate("done")}>Reset Password</button>
        <p className="form-footer">Back to <button className="btn-link" onClick={() => onNavigate("signin")}>Sign In</button></p>
      </div>
    </div>
  );
}

// ─── Screen: All Done ─────────────────────────────────────────────────────────
function DoneScreen({ onNavigate }: NavigateProps) {
  return (
    <div className="form-panel" key="done">
      <div className="form-content form-content--center">
        <div className="success-icon">
          <CheckIcon />
        </div>
        <h1 className="form-title">All Done!</h1>
        <p className="form-subtitle">Your password has been successfully reset.</p>
        <button className="btn-primary" onClick={() => onNavigate("signin")}>Back to Sign In</button>
      </div>
    </div>
  );
}

// ─── Nav Pills ────────────────────────────────────────────────────────────────
const SCREENS: ScreenType[] = ["signin", "signup", "forgot", "code", "newpassword", "done"];
const LABELS  = ["Sign In", "Sign Up", "Forgot", "Code", "New PW", "Done"];

// ─── App / LoginPage Main Component ───────────────────────────────────────────
// We accept the `onLoginSuccess` prop so we can pass it down to the SignInScreen!
export default function LoginPage({ onLoginSuccess }: { onLoginSuccess?: (restId: string) => void }) {
  const [screen, setScreen] = useState<ScreenType>("signin");

  const renderScreen = () => {
    if (screen !== 'signin') return <div className="form-panel"><div className="form-content">
      <h1 className="form-title">Controlled account access</h1>
      <p role="status" className="form-subtitle">Contact your authorized administrator to provision an account or reset your password. Self-service signup and password recovery are unavailable.</p>
      <button className="btn-primary" onClick={() => setScreen('signin')}>Back to Sign In</button>
    </div></div>;
    switch (screen as ScreenType) {
      case "signin":      return <SignInScreen onNavigate={setScreen} onLoginSuccess={onLoginSuccess} />;
      case "signup":      return <SignUpScreen onNavigate={setScreen} onLoginSuccess={onLoginSuccess} />;
      case "forgot":      return <ForgotScreen onNavigate={setScreen} />;
      case "code":        return <CodeScreen onNavigate={setScreen} />;
      case "newpassword": return <NewPasswordScreen onNavigate={setScreen} />;
      case "done":        return <DoneScreen onNavigate={setScreen} />;
      default:            return <SignInScreen onNavigate={setScreen} onLoginSuccess={onLoginSuccess} />;
    }
  };

  return (
    <div className="app">
      {/* Dev nav - You can remove this nav later once your flow is automated */}
      <nav className="dev-nav">
        {SCREENS.map((s, i) => (
          <button key={s} className={`dev-nav__btn ${screen === s ? "active" : ""}`} onClick={() => setScreen(s)}>
            {LABELS[i]}
          </button>
        ))}
      </nav>
      
      {/* Notice <LeftPanel /> is gone, leaving just the centered form! */}
      <div className="auth-card">
        {renderScreen()}
      </div>
    </div>
  );
}