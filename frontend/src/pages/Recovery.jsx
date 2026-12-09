import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { requestPasswordReset, updatePasswordWithResetToken } from "../services/authService";
import "../styles/auth.css";

export default function Recovery({ mode }) {
  const reset = mode === "reset";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const resetToken = new URLSearchParams(window.location.search).get("token");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (reset && !resetToken) {
      setError("This password reset link is invalid or has expired. Request a new one.");
      return;
    }
    if (reset && (password.length < 8 || password !== confirm)) {
      setError("Use matching passwords with at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (reset) {
        await updatePasswordWithResetToken(resetToken, password);
        setMessage("Your password has been updated. You can now sign in.");
        setTimeout(() => navigate("/login"), 900);
      } else {
        await requestPasswordReset(email);
        setMessage("If an account exists for that address, reset instructions will be sent.");
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-brand-panel">
        <div className="brand-logo"><ShieldCheck size={32} /></div>
        <div className="brand-content">
          <h1>Secure access.<br />Clear next steps.</h1>
          <p>Manage your account access for the workspace.</p>
        </div>
      </div>
      <div className="auth-form-panel">
        <div className="auth-form-wrapper">
          <h2>{reset ? "Set a new password" : "Reset your password"}</h2>
          <p className="auth-subtitle">
            {reset
              ? "Choose a strong password for your workspace."
              : "Enter your work email and we’ll help you continue."}
          </p>
          {reset && !resetToken && (
            <p className="auth-error">This password reset link is invalid or has expired. Request a new one.</p>
          )}
          <form onSubmit={submit}>
            {!reset && (
              <div className="form-group">
                <label htmlFor="recovery-email">Work email</label>
                <input
                  id="recovery-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                />
              </div>
            )}
            {reset && (
              <>
                <div className="form-group">
                  <label htmlFor="new-password">New password</label>
                  <div className="password-wrapper">
                    <input
                      id="new-password"
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      minLength="8"
                      maxLength="128"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShow(!show)}
                      aria-label={show ? "Hide password" : "Show password"}
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <input
                    id="confirm-password"
                    type={show ? "text" : "password"}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    minLength="8"
                    maxLength="128"
                    required
                  />
                </div>
              </>
            )}
            {error && <p className="auth-error">{error}</p>}
            {message && <p className="auth-success">{message}</p>}
            <button className="auth-button" type="submit" disabled={submitting || (reset && !resetToken)}>
              {submitting
                ? "Please wait..."
                : reset
                  ? "Update password"
                  : "Send reset instructions"}
            </button>
          </form>
          <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
