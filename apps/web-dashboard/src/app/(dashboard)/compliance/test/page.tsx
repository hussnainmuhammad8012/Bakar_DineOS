'use client';

/**
 * apps/web-dashboard/src/app/(dashboard)/compliance/test/page.tsx
 * 
 * B-030 — FBR Sandbox Testing Harness
 * 
 * Self-serve test page where owner enters sandbox credentials and tests
 * canonical FBR scenarios (B2C, B2B, refund) before going live.
 */

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Loader2, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react';

interface TestResult {
  type: string;
  description: string;
  success: boolean;
  latency_ms: number;
  response: {
    invoice_number?: string;
    qr_code?: string;
    qr_signature?: string;
  } | null;
  error: string | null;
}

interface TestHarnessResponse {
  all_passed: boolean;
  results: TestResult[];
  ready_for_production: boolean;
}

export default function FBRTestHarnessPage() {
  const [selectedOutlet, setSelectedOutlet] = useState<string>('');
  const [sandboxCreds, setSandboxCreds] = useState({
    registration_number: '',
    api_key: '',
    api_secret: '',
  });
  const [testResults, setTestResults] = useState<TestHarnessResponse | null>(null);

  // Fetch outlets
  const { data: outlets, isLoading: outletsLoading } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  // Run test harness
  const runTests = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<TestHarnessResponse>(
        '/compliance/fbr/test-harness',
        {
          outlet_id: selectedOutlet,
          authority_code: 'FBR',
          sandbox_registration_number: sandboxCreds.registration_number || undefined,
          sandbox_api_key: sandboxCreds.api_key || undefined,
          sandbox_api_secret: sandboxCreds.api_secret || undefined,
        }
      );
      return response;
    },
    onSuccess: (data) => {
      setTestResults(data);
    },
  });

  // Switch to production
  const switchToProduction = useMutation({
    mutationFn: async () => {
      return apiClient.post('/compliance/fbr/switch-to-production', {
        outlet_id: selectedOutlet,
        authority_code: 'FBR',
      });
    },
    onSuccess: () => {
      alert('Successfully switched to FBR production mode!');
    },
  });

  const handleRunTests = () => {
    if (!selectedOutlet) {
      alert('Please select an outlet');
      return;
    }
    setTestResults(null);
    runTests.mutate();
  };

  const handleSwitchToProduction = () => {
    if (!testResults?.all_passed) {
      alert('All tests must pass before switching to production');
      return;
    }
    if (confirm('Are you sure you want to switch to FBR production mode? This will submit real invoices to FBR.')) {
      switchToProduction.mutate();
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-white">FBR Sandbox Testing Harness</h1>
        <p className="mt-1 text-sm text-slate-400">
          Test your FBR integration with canonical scenarios before going live
        </p>
      </div>

      {/* Outlet Selection */}
      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">1. Select Outlet</h2>
        {outletsLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
        ) : (
          <select
            value={selectedOutlet}
            onChange={(e) => setSelectedOutlet(e.target.value)}
            className="input w-full"
          >
            <option value="">-- Select an outlet --</option>
            {outlets?.data.map((outlet: any) => (
              <option key={outlet.id} value={outlet.id}>
                {outlet.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Sandbox Credentials */}
      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">2. Sandbox Credentials (Optional)</h2>
        <p className="text-sm text-slate-400">
          Enter sandbox credentials to test, or leave blank to use stored configuration
        </p>
        <div className="space-y-3">
          <div>
            <label className="label">Registration Number (POS ID)</label>
            <input
              type="text"
              value={sandboxCreds.registration_number}
              onChange={(e) =>
                setSandboxCreds({ ...sandboxCreds, registration_number: e.target.value })
              }
              className="input w-full"
              placeholder="e.g., 1234567890123"
            />
          </div>
          <div>
            <label className="label">API Key</label>
            <input
              type="text"
              value={sandboxCreds.api_key}
              onChange={(e) => setSandboxCreds({ ...sandboxCreds, api_key: e.target.value })}
              className="input w-full"
              placeholder="Sandbox API key"
            />
          </div>
          <div>
            <label className="label">API Secret (Optional)</label>
            <input
              type="password"
              value={sandboxCreds.api_secret}
              onChange={(e) =>
                setSandboxCreds({ ...sandboxCreds, api_secret: e.target.value })
              }
              className="input w-full"
              placeholder="Sandbox API secret"
            />
          </div>
        </div>
      </div>

      {/* Run Tests Button */}
      <div className="flex gap-3">
        <button
          onClick={handleRunTests}
          disabled={!selectedOutlet || runTests.isPending}
          className="btn btn-primary flex items-center gap-2"
        >
          {runTests.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Tests...
            </>
          ) : (
            'Run Test Scenarios'
          )}
        </button>

        {testResults?.all_passed && (
          <button
            onClick={handleSwitchToProduction}
            disabled={switchToProduction.isPending}
            className="btn bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
          >
            {switchToProduction.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Switching...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Switch to Production
              </>
            )}
          </button>
        )}
      </div>

      {/* Test Results */}
      {testResults && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Test Results</h2>
            {testResults.all_passed ? (
              <div className="flex items-center gap-2 text-green-400">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-semibold">All Tests Passed</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-red-400">
                <XCircle className="h-5 w-5" />
                <span className="font-semibold">Some Tests Failed</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {testResults.results.map((result, idx) => (
              <div
                key={idx}
                className={`border rounded-lg p-4 ${
                  result.success
                    ? 'border-green-500/30 bg-green-500/5'
                    : 'border-red-500/30 bg-red-500/5'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {result.success ? (
                        <CheckCircle2 className="h-5 w-5 text-green-400" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-400" />
                      )}
                      <h3 className="font-semibold text-white">{result.type}</h3>
                    </div>
                    <p className="mt-1 text-sm text-slate-400">{result.description}</p>

                    {result.success && result.response && (
                      <div className="mt-3 space-y-2 text-sm">
                        {result.response.invoice_number && (
                          <div className="flex gap-2">
                            <span className="text-slate-500">Invoice Number:</span>
                            <span className="text-slate-300 font-mono">
                              {result.response.invoice_number}
                            </span>
                          </div>
                        )}
                        {result.response.qr_code && (
                          <div className="flex gap-2">
                            <span className="text-slate-500">QR Code:</span>
                            <span className="text-slate-300 font-mono text-xs truncate max-w-md">
                              {result.response.qr_code.substring(0, 50)}...
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {!result.success && result.error && (
                      <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded text-sm text-red-300">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <span>{result.error}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-slate-400 text-sm">
                    <Clock className="h-4 w-4" />
                    <span>{result.latency_ms}ms</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {testResults.ready_for_production && (
            <div className="mt-4 p-4 bg-green-500/10 border border-green-500/30 rounded">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-green-400">Ready for Production</h3>
                  <p className="mt-1 text-sm text-slate-300">
                    All test scenarios passed successfully. You can now switch to production mode
                    to start submitting real invoices to FBR.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {runTests.isError && (
        <div className="card p-4 bg-red-500/10 border border-red-500/30">
          <div className="flex items-start gap-3">
            <XCircle className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-red-400">Test Failed</h3>
              <p className="mt-1 text-sm text-slate-300">
                {(runTests.error as any)?.message || 'An error occurred while running tests'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
