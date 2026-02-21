import { createContext, useContext, useState, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext(null);

const DEMO_ADMIN = {
  name: 'Dr. Sarah Chen',
  email: 'sarah.chen@fedsentiment.ai',
  picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SarahChen',
  role: 'admin',
  clientId: null,
};

const DEMO_CLIENTS = {
  1: { name: 'Dr. James Wilson', email: 'j.wilson@stmarys.org', picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=JamesW' },
  2: { name: 'Dr. Emily Park', email: 'e.park@pacifichealth.com', picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=EmilyP' },
  3: { name: 'Dr. Michael Torres', email: 'm.torres@midwestmed.org', picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=MichaelT' },
  4: { name: 'Dr. Aisha Patel', email: 'a.patel@bostonri.edu', picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AishaP' },
  5: { name: 'Dr. Liam Nakamura', email: 'l.nakamura@seattlelab.io', picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=LiamN' },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('fedsentiment_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const persistUser = useCallback((userData) => {
    setUser(userData);
    if (userData) {
      localStorage.setItem('fedsentiment_user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('fedsentiment_user');
    }
  }, []);

  const loginWithGoogle = useCallback(
    (credentialResponse, role, clientId = 1) => {
      try {
        const decoded = jwtDecode(credentialResponse.credential);
        const userData = {
          name: decoded.name || decoded.given_name || 'User',
          email: decoded.email,
          picture: decoded.picture,
          role,
          clientId: role === 'client' ? clientId : null,
        };
        persistUser(userData);
        return userData;
      } catch (err) {
        console.error('Google login decode failed:', err);
        return null;
      }
    },
    [persistUser]
  );

  const loginDemo = useCallback(
    (role, clientId = 1) => {
      const userData =
        role === 'admin'
          ? { ...DEMO_ADMIN }
          : {
              ...DEMO_CLIENTS[clientId],
              role: 'client',
              clientId,
            };
      persistUser(userData);
      return userData;
    },
    [persistUser]
  );

  const logout = useCallback(() => {
    persistUser(null);
  }, [persistUser]);

  const isGoogleConfigured =
    !!import.meta.env.VITE_GOOGLE_CLIENT_ID &&
    import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your-google-client-id-here.apps.googleusercontent.com';

  return (
    <AuthContext.Provider
      value={{ user, loginWithGoogle, loginDemo, logout, isGoogleConfigured }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
