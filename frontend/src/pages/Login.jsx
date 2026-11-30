import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { loginUser } from "../services/authService";
import "../styles/auth.css";

function Login() {
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      await loginUser({
        email: email,
        password: password,
      });

      

      navigate("/dashboard");

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-brand-panel">
        <div className="brand-logo">
          <ShieldCheck size={32} />
          <span>OpsTrack</span>
        </div>

        <div className="brand-content">
          <h1>Track. Manage.<br />Stay in Control.</h1>

          <p>
            A centralized workspace to track tickets, patches,
            issues and follow-ups across your team.
          </p>
        </div>

        <div className="brand-footer">
          Operational tracking made simple.
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-wrapper">
          <h2>Welcome back</h2>

          <p className="auth-subtitle">
            Sign in to continue to OpsTrack
          </p>

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Email address</label>

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>

              <div className="password-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-label">
                <input type="checkbox" />
                Remember me
              </label>

              <Link to="/forgot-password" className="forgot-link">
                Forgot password?
              </Link>
            </div>

            {error && (
              <p style={{ color: "#dc2626", marginBottom: "12px" }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="auth-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account?{" "}
            <Link to="/signup">Create account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
