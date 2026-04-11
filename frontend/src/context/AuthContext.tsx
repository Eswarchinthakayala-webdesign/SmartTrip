import React, { createContext, useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

interface User {
  id: string | number;
  username?: string;
  full_name?: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (userData: any, token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const savedToken = localStorage.getItem("auth_token");
    const savedUser = localStorage.getItem("auth_user");
    
    if (savedToken && savedUser) {
      try {
        // Decode JWT payload to check expiration
        const payloadBase64 = savedToken.split('.')[1];
        const decodedPayload = JSON.parse(atob(payloadBase64));
        const isExpired = decodedPayload.exp * 1000 < Date.now();
        
        if (isExpired) {
          console.warn("Auth token is expired. Automatically clearing session...");
          localStorage.removeItem("auth_token");
          localStorage.removeItem("auth_user");
          setToken(null);
          setUser(null);
          navigate("/login");
          return;
        }

        const userData = JSON.parse(savedUser);
        // Ensure username is populated for components that expect it
        if (!userData.username && userData.full_name) {
          userData.username = userData.full_name;
        }

        setToken(savedToken);
        setUser(userData);
      } catch (err) {
        console.error("Invalid token format in storage. Clearing...");
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
      }
    }
  }, [navigate]);

  const login = (userData: any, authToken: string) => {
    // Ensure username is populated from full_name if backend uses full_name
    if (!userData.username && userData.full_name) {
      userData.username = userData.full_name;
    }
    setUser(userData);
    setToken(authToken);
    localStorage.setItem("auth_token", authToken);
    localStorage.setItem("auth_user", JSON.stringify(userData));
    navigate("/dashboard");
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    navigate("/");
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
