type StageResult = 'staged' | 'invalid' | 'failed';

function stageFragment(): Promise<StageResult> | undefined {
    const { pathname, hash } = window.location;
    if (pathname !== '/platform/claim' || !hash) return undefined;

    // Remove the secret before Inertia stores the initial URL in browser history.
    window.history.replaceState(window.history.state, '', pathname);
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
    if (!csrf) return Promise.resolve('failed');

    return fetch('/platform/claim/stage', {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrf,
        },
        body: JSON.stringify({ claim_token: /^[a-f0-9]{64}$/.test(hash.slice(1)) ? hash.slice(1) : '' }),
        redirect: 'error',
    }).then(
        (response) => {
            if (response.status === 204) {
                window.location.reload();
                return 'staged';
            }
            return response.status === 422 ? 'invalid' : 'failed';
        },
        () => 'failed',
    );
}

export const ownerClaimStage = stageFragment();

// Pasting a second link on the same page can change the fragment without loading the document.
window.addEventListener('hashchange', () => {
    if (window.location.pathname === '/platform/claim' && window.location.hash) {
        window.location.reload();
    }
});
