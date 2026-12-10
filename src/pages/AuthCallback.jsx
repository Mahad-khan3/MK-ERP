import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, roleHomePath } from '../contexts/AuthContext';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUserData } = useAuth();

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (error) {
      navigate('/login?error=' + encodeURIComponent(error));
      return;
    }

    if (!token) {
      navigate('/login', { replace: true });
      return;
    }

    setUserData({ token }).then((verified) => {
      if (!verified) {
        navigate('/login?error=session-invalid', { replace: true });
        return;
      }
      const role = localStorage.getItem('role');
      const home = roleHomePath(role);
      navigate(home === '/login' ? '/login?error=unsupported-role' : home, { replace: true });
    });
  }, [searchParams, navigate, setUserData]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
      <div className="text-[var(--text-primary)] text-xl">Authenticating...</div>
    </div>
  );
};

export default AuthCallback;
