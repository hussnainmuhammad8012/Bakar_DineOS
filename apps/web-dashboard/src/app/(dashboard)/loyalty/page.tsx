'use client';
import { useState } from 'react';
import { Star, Plus } from 'lucide-react';
import CampaignModal from '@/components/loyalty/CampaignModal';
import LoyaltyProgramModal from '@/components/loyalty/LoyaltyProgramModal';
import LoyaltyTiersModal from '@/components/loyalty/LoyaltyTiersModal';
import RewardCatalogModal from '@/components/loyalty/RewardCatalogModal';

export default function LoyaltyPage() {
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const [isTiersModalOpen, setIsTiersModalOpen] = useState(false);
  const [isRewardsModalOpen, setIsRewardsModalOpen] = useState(false);

  const configs = [
    { label: 'Program Editor', icon: Star, onClick: () => setIsProgramModalOpen(true) },
    { label: 'Tiers (Silver / Gold / Platinum)', icon: Star, onClick: () => setIsTiersModalOpen(true) },
    { label: 'Rewards Catalog', icon: Star, onClick: () => setIsRewardsModalOpen(true) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Loyalty Program</h1>
        <button 
          onClick={() => setIsCampaignModalOpen(true)}
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" /> New Campaign
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {configs.map(cfg => (
          <div key={cfg.label} className="card card-body flex flex-col items-center gap-3 py-8 text-center">
            <cfg.icon className="h-8 w-8 text-brand-400 opacity-60" />
            <p className="text-sm font-medium text-slate-300">{cfg.label}</p>
            <button 
              onClick={cfg.onClick}
              className="btn btn-outline btn-sm"
            >
              Configure
            </button>
          </div>
        ))}
      </div>

      <div className="card card-body">
        <p className="mb-4 text-sm font-semibold text-slate-300">Customer Search</p>
        <div className="flex gap-4">
          <input className="input w-80" placeholder="Search by phone or name…" />
          <button className="btn btn-secondary">Search</button>
        </div>
      </div>

      <CampaignModal 
        isOpen={isCampaignModalOpen} 
        onClose={() => setIsCampaignModalOpen(false)} 
      />

      <LoyaltyProgramModal
        isOpen={isProgramModalOpen}
        onClose={() => setIsProgramModalOpen(false)}
      />

      <LoyaltyTiersModal
        isOpen={isTiersModalOpen}
        onClose={() => setIsTiersModalOpen(false)}
      />

      <RewardCatalogModal
        isOpen={isRewardsModalOpen}
        onClose={() => setIsRewardsModalOpen(false)}
      />
    </div>
  );
}
