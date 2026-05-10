'use client';

import { motion } from 'framer-motion';
import { ShieldAlert, Server, Users, ArrowRight, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SuperadminPage() {
  const [isHovered, setIsHovered] = useState(false);
  const [email, setEmail] = useState('admin@dine-os.com');
  const [password, setPassword] = useState('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_SUPERADMIN_API_URL || 'http://localhost:4001';
      const response = await fetch(`${apiUrl}/api/superadmin/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      // Store token
      localStorage.setItem('superadmin_token', data.access_token);
      
      // Redirect to dashboard
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center">
      {/* Background Orbs */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/20 blur-[120px] pointer-events-none mix-blend-screen" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600/20 blur-[120px] pointer-events-none mix-blend-screen" />
      
      <div className="relative z-10 w-full max-w-5xl px-6 grid md:grid-cols-2 gap-12 items-center">
        
        {/* Left Column - Hero Text */}
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="space-y-8"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm font-medium">
            <ShieldAlert size={16} />
            Restricted Access
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold leading-tight tracking-tight">
            Superadmin
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-200">
              Control Center
            </span>
          </h1>
          
          <p className="text-lg text-slate-400 max-w-md">
            The central command for Dine-OS. Manage tenants, billing, server health, and platform-wide metrics with absolute control.
          </p>

          <div className="flex gap-4">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Server size={18} className="text-emerald-500" />
              99.9% Uptime
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Users size={18} className="text-emerald-500" />
              2,451 Tenants
            </div>
          </div>
        </motion.div>

        {/* Right Column - Login Box */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
          className="glass-panel p-8 md:p-10 relative"
        >
          {/* Decorative glowing border top */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent" />
          
          <h2 className="text-2xl font-bold text-white mb-2">Secure Authentication</h2>
          <p className="text-slate-400 text-sm mb-8">Enter your master credentials to proceed.</p>

          <form className="space-y-5" onSubmit={handleLogin}>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Email Address</label>
              <input 
                type="email" 
                className="glass-input" 
                placeholder="admin@dine-os.com" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Master Password</label>
              <input 
                type="password" 
                className="glass-input" 
                placeholder="••••••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
                {error}
              </div>
            )}

            <button 
              type="submit"
              className="btn-premium w-full mt-4 group"
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <>
                  Authenticate
                  <motion.div animate={{ x: isHovered ? 5 : 0 }}>
                    <ArrowRight size={18} />
                  </motion.div>
                </>
              )}
            </button>
          </form>
          
          <div className="mt-8 text-center text-xs text-slate-500">
            Protected by Dine-OS Zero Trust Architecture
          </div>
        </motion.div>
        
      </div>
    </div>
  );
}
