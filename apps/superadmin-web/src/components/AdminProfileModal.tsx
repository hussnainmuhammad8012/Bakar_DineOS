'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, Loader2, Mail, User, Lock, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';

interface AdminProfileModalProps {
  currentEmail: string;
  currentName: string;
  onClose: () => void;
  onUpdate: (email: string, name: string) => void;
}

export default function AdminProfileModal({ currentEmail, currentName, onClose, onUpdate }: AdminProfileModalProps) {
  const [email, setEmail] = useState(currentEmail);
  const [fullName, setFullName] = useState(currentName);
  const [password, setPassword] = useState('');
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: () => api.patch('/admins/me', { email, fullName, password: password || undefined }),
    onSuccess: () => {
      onUpdate(email, fullName);
      setSuccess(true);
      setTimeout(onClose, 2000);
    },
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-white/10 p-8 w-full max-w-md mx-4 rounded-2xl shadow-2xl space-y-6 relative overflow-hidden">
        {success && (
          <div className="absolute inset-0 bg-slate-900/90 z-10 flex flex-col items-center justify-center animate-in fade-in duration-300">
            <CheckCircle2 size={48} className="text-emerald-500 mb-4 animate-bounce" />
            <p className="text-xl font-bold text-white">Profile Updated!</p>
            <p className="text-sm text-slate-400 mt-2">Closing modal...</p>
          </div>
        )}

        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Admin Settings</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Full Name</label>
            <div className="relative">
              <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input 
                className="glass-input pl-10" 
                value={fullName} 
                onChange={e => setFullName(e.target.value)} 
                placeholder="John Doe"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Email Address</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input 
                className="glass-input pl-10" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                placeholder="admin@dineos.pk"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-white/5 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Change Password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input 
                type="password"
                className="glass-input pl-10" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                placeholder="Leave blank to keep current"
              />
            </div>
            <p className="text-[9px] text-slate-500 italic">Only fill this if you want to change your password.</p>
          </div>
        </div>

        {mutation.error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {(mutation.error as Error).message}
          </div>
        )}

        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || !email || !fullName}
          className="btn-premium w-full flex items-center justify-center gap-2"
        >
          {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
