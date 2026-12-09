import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Recovery from "./pages/Recovery";
import { OpsTrackProvider } from "./context/OpsTrackContext";
import { hasValidSession } from "./services/session";

function ProtectedRoute({ children }) {
  return hasValidSession() ? (
    <OpsTrackProvider>{children}</OpsTrackProvider>
  ) : (
    <Navigate to="/login" replace />
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<Recovery mode="forgot" />} />
        <Route path="/reset-password" element={<Recovery mode="reset" />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
