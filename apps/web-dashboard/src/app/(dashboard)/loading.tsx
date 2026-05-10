import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Page heading skeleton */}
      <div className="space-y-2">
        <div className="h-8 w-48 bg-slate-700/50 rounded-brand" />
        <div className="h-4 w-64 bg-slate-700/30 rounded-brand" />
      </div>

      {/* KPI Strip skeleton */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-32 bg-slate-800/40 border border-slate-700/30 rounded-brand p-5 space-y-3">
            <div className="flex justify-between">
              <div className="h-3 w-20 bg-slate-700/50 rounded" />
              <div className="h-8 w-8 bg-slate-700/50 rounded-brand" />
            </div>
            <div className="h-8 w-28 bg-slate-700/50 rounded" />
            <div className="h-3 w-12 bg-slate-700/30 rounded" />
          </div>
        ))}
      </div>

      {/* Main grid skeleton */}
      <div className="grid grid-cols-12 gap-6">
        {/* Revenue chart skeleton */}
        <div className="col-span-12 lg:col-span-7 h-[350px] bg-slate-800/40 border border-slate-700/30 rounded-brand p-5">
          <div className="flex justify-between mb-8">
            <div className="h-5 w-32 bg-slate-700/50 rounded" />
            <div className="flex gap-2">
              <div className="h-8 w-16 bg-slate-700/50 rounded" />
              <div className="h-8 w-16 bg-slate-700/30 rounded" />
            </div>
          </div>
          <div className="h-48 w-full bg-slate-700/20 rounded" />
        </div>

        {/* Branch status skeleton */}
        <div className="col-span-12 lg:col-span-5 h-[350px] bg-slate-800/40 border border-slate-700/30 rounded-brand p-5 space-y-4">
          <div className="h-5 w-40 bg-slate-700/50 rounded" />
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2 border-t border-slate-700/30">
              <div className="h-10 w-10 bg-slate-700/50 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 bg-slate-700/50 rounded" />
                <div className="h-3 w-20 bg-slate-700/30 rounded" />
              </div>
              <div className="h-6 w-16 bg-slate-700/50 rounded-full" />
            </div>
          ))}
        </div>

        {/* Bottom row skeletons */}
        {[...Array(2)].map((_, i) => (
          <div key={i} className="col-span-12 lg:col-span-6 h-[300px] bg-slate-800/40 border border-slate-700/30 rounded-brand p-5">
            <div className="h-5 w-32 bg-slate-700/50 mb-6 rounded" />
            <div className="space-y-4">
              {[...Array(3)].map((_, j) => (
                <div key={j} className="h-12 w-full bg-slate-700/20 rounded" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
