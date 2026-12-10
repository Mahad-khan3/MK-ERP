import { createContext, useState, useEffect, useMemo, useRef, useContext } from 'react';
import axios from 'axios';
import { refreshSession } from '../lib/apiClient';

const AuthContext = createContext();

const ROLE_HOME = {
  school_admin: '/dashboard',
  parent: '/parent-dashboard',
  employee: '/staff-dashboard',
  principal: '/staff-dashboard',
  accountant: '/staff-dashboard',
  receptionist: '/staff-dashboard',
};

export const roleHomePath = (role) => ROLE_HOME[role] || '/login';

const AUTH_STORAGE_KEYS = ['token', 'role', 'accountType', 'school', 'account'];

const clearStoredAuth = () => {
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
};

const parseStored = (key) => {
  try {
    const value = localStorage.getItem(key);
    if (!value) return null;
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    localStorage.removeItem(key);
    return null;
  } catch (parseError) {
    localStorage.removeItem(key);
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState(null);
  const [account, setAccount] = useState(null);

  const resetState = () => {
    clearStoredAuth();
    setUser(null);
    setSchool(null);
    setAccount(null);
  };

  const applySession = (session) => {
    const role = session?.role || session?.account?.role;
    const accountType = session?.accountType || (role === 'school_admin' ? 'school' : 'user');
    if (!session?.token || !role) return false;

    localStorage.setItem('token', session.token);
    localStorage.setItem('role', role);
    localStorage.setItem('accountType', accountType);
    if (session.school) localStorage.setItem('school', JSON.stringify(session.school));
    if (session.account) localStorage.setItem('account', JSON.stringify(session.account));
    setUser({ token: session.token, role, accountType, school: session.school || null, account: session.account || null });
    setSchool(session.school || null);
    setAccount(session.account || null);
    return true;
  };

  const verifyToken = async (token) => {
    if (!token) throw new Error('Missing session token');
    const res = await axios.get('/api/account/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const role = res.data?.account?.role;
    const accountType = res.data?.accountType;
    if (!role || !accountType) throw new Error('Invalid session response');
    return {
      token,
      role,
      accountType,
      account: res.data.account,
      school: res.data.school,
    };
  };

  useEffect(() => {
    let active = true;
    const storedToken = localStorage.getItem('token');

    const restoreStoredSession = () => {
      const role = localStorage.getItem('role');
      if (!storedToken || !role) return;
      const accountType = localStorage.getItem('accountType') || (role === 'school_admin' ? 'school' : 'user');
      const storedSession = {
        token: storedToken,
        role,
        accountType,
        account: parseStored('account'),
        school: parseStored('school'),
      };
      setUser({ ...storedSession });
      setSchool(storedSession.school);
      setAccount(storedSession.account);
    };

    const tryRefresh = async () => {
      const session = await refreshSession();
      if (active) applySession(session);
    };

    const loadSession = async () => {
      try {
        if (storedToken) {
          try {
            const session = await verifyToken(storedToken);
            if (active) applySession(session);
          } catch (verifyError) {
            await tryRefresh();
          }
        } else {
          await tryRefresh();
        }
      } catch (refreshError) {
        restoreStoredSession();
      } finally {
        if (active) setLoading(false);
      }
    };

    const handleRefreshed = (event) => {
      if (!active || !event.detail?.token) return;
      applySession(event.detail);
    };

    loadSession();
    window.addEventListener('auth-refreshed', handleRefreshed);
    return () => {
      active = false;
      window.removeEventListener('auth-refreshed', handleRefreshed);
    };
  }, []);

  const setUserData = async (data) => {
    try {
      const session = await verifyToken(data?.token);
      return applySession(session);
    } catch (sessionError) {
      return false;
    }
  };

  const login = async (identifier, password) => {
    try {
      const res = await axios.post('/api/auth/login', { identifier, password });
      const session = {
        token: res.data.token,
        role: res.data.role,
        accountType: res.data.accountType,
        account: res.data.account,
        school: res.data.school,
      };
      if (!applySession(session)) throw new Error('Invalid login response');
      return { success: true, role: session.role, data: res.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Login failed',
        code: err.response?.data?.code,
      };
    }
  };

  const logout = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        await axios.post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
      } catch (logoutError) {
        clearStoredAuth();
      }
    }
    resetState();
  };

  const forgotPassword = async (email) => {
    try {
      const res = await axios.post('/api/auth/forgot-password', { email });
      return { success: true, message: res.data?.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to send OTP' };
    }
  };

  const verifyOtp = async (email, otp) => {
    try {
      await axios.post('/api/auth/verify-otp', { email, otp });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'OTP verification failed' };
    }
  };

  const resetPasswordOtp = async (email, password, confirmPassword) => {
    try {
      await axios.post('/api/auth/reset-password-otp', { email, password, confirmPassword });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to reset password' };
    }
  };

  const updateSchool = (newSchoolData) => {
    localStorage.setItem('school', JSON.stringify(newSchoolData));
    setSchool(newSchoolData);
    setUser((prev) => ({ ...prev, school: newSchoolData }));
  };

  const actionsRef = useRef(null);
  if (!actionsRef.current) {
    actionsRef.current = {
      login: (...args) => login(...args),
      logout: (...args) => logout(...args),
      verifyToken: (...args) => verifyToken(...args),
      forgotPassword: (...args) => forgotPassword(...args),
      verifyOtp: (...args) => verifyOtp(...args),
      resetPasswordOtp: (...args) => resetPasswordOtp(...args),
      setUserData: (...args) => setUserData(...args),
      updateSchool: (...args) => updateSchool(...args),
      setAccount,
    };
  }

  const contextValue = useMemo(() => ({
    user,
    loading,
    school,
    account,
    ...actionsRef.current,
  }), [user, loading, school, account]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
