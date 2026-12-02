import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './theme/ThemeContext';
import { AuthProvider, useAuth } from './services/AuthContext';
import { Login } from './screens/Login/Login';
import { Register } from './screens/Register/Register';
import { ForgotPassword } from './screens/ForgotPassword/ForgotPassword';
import { Dashboard } from './screens/Dashboard/Dashboard';
import { RoomsAdmin } from './screens/RoomsAdmin/RoomsAdmin';
import { Profile } from './screens/Profile/Profile';
import { ResetPassword } from './screens/ResetPassword/ResetPassword';

function PrivateRoute({ children }) {
  const { user, checkingAuth } = useAuth();
  const hasToken = Boolean(localStorage.getItem('auth_token'));
  if (!hasToken) return <Navigate to="/login" replace />;
  if (checkingAuth && !user) return null;
  return user ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { user, isAdmin, checkingAuth } = useAuth();
  const hasToken = Boolean(localStorage.getItem('auth_token'));
  if (!hasToken) return <Navigate to="/login" replace />;
  if (checkingAuth && !user) return null;
  if (!user) return <Navigate to="/login" replace />;
  return isAdmin ? children : <Navigate to="/" replace />;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <div key={location.pathname} className="pageTransition">
      <Routes location={location}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
        <Route path="/admin/salas" element={<AdminRoute><RoomsAdmin /></AdminRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}