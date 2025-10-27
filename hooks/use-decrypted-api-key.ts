'use client';

import { useEffect, useState } from 'react';
import { decryptSecret } from '@/lib/secure-storage';
import { useProviderStore } from '@/stores/provider-store';

export function useDecryptedApiKey(providerId?: string | null) {
  const provider = useProviderStore((state) =>
    providerId ? state.providers.find((item) => item.id === providerId) : undefined
  );
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const decrypt = async () => {
      if (!provider || !provider.encryptedApiKey) {
        setApiKey(null);
        setError(null);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const value = await decryptSecret(provider.encryptedApiKey);
        if (!cancelled) {
          setApiKey(value);
        }
      } catch (err) {
        if (!cancelled) {
          setApiKey(null);
          setError(err instanceof Error ? err.message : 'Failed to decrypt API key');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    decrypt();

    return () => {
      cancelled = true;
    };
  }, [provider]);

  return { apiKey, loading, error };
}
