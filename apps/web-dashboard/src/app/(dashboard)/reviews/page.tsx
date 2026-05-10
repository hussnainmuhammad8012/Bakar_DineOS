'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { MessageSquare, Plus, Star } from 'lucide-react';
import ReviewFormModal from '@/components/reviews/ReviewFormModal';

export default function ReviewsPage() {
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  
  const { data } = useQuery({
    queryKey: ['reviews'],
    queryFn: () => apiClient.get<{ responses: any[] }>('/reviews?limit=50'),
  });
  const responses = data?.responses ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Reviews</h1>
        <button 
          onClick={() => setIsFormModalOpen(true)}
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" /> New Form
        </button>
      </div>
      
      <ReviewFormModal 
        isOpen={isFormModalOpen} 
        onClose={() => setIsFormModalOpen(false)} 
      />
      <div className="card overflow-hidden">
        <div className="card-header">
          <span className="font-semibold">Responses</span>
          <span className="badge badge-blue">{responses.length}</span>
        </div>
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Order</th><th>Rating</th><th>Comment</th></tr>
          </thead>
          <tbody>
            {responses.length === 0 ? (
              <tr><td colSpan={4} className="py-12 text-center text-slate-500">
                <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-30" />
                No reviews yet
              </td></tr>
            ) : responses.map(r => (
              <tr key={r.id}>
                <td className="text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString()}</td>
                <td className="font-mono text-xs">{r.order_id?.slice(-6)}</td>
                <td>
                  <span className="flex items-center gap-1 text-yellow-400">
                    <Star className="h-3 w-3 fill-current" /> {r.rating}/5
                  </span>
                </td>
                <td className="max-w-xs truncate text-slate-300">{r.comment ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
