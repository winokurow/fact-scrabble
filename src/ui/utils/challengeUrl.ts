export interface ChallengeParams {
    readonly deckId: string;
    readonly seed: string;
  }
  
  export function parseChallengeParams(
    search?: string,
  ): ChallengeParams | null {
    if (typeof window === 'undefined' && search === undefined) {
      return null;
    }
  
    const rawSearch = search ?? window.location.search;
    const params = new URLSearchParams(rawSearch);
    const deckId = params.get('deck')?.trim();
    const seed = params.get('seed')?.trim();
  
    if (!deckId || !seed) {
      return null;
    }
  
    return { deckId, seed };
  }
  
  export function buildChallengeUrl(deckId: string, seed: string): string {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('deck', deckId);
    url.searchParams.set('seed', seed);
    return url.toString();
  }
  
  export function clearChallengeParamsFromUrl(): void {
    if (typeof window === 'undefined') return;
  
    const url = new URL(window.location.href);
    if (!url.searchParams.has('deck') && !url.searchParams.has('seed')) {
      return;
    }
  
    url.searchParams.delete('deck');
    url.searchParams.delete('seed');
    window.history.replaceState({}, '', url.toString());
  }