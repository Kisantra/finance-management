const { pathname, hash } = window.location;
if (pathname === '/setup' && hash) {
    window.history.replaceState(window.history.state, '', pathname);
    const token = hash.slice(1);
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
    if (csrf && /^[a-f0-9]{64}$/.test(token)) {
        void fetch('/setup/unlock', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrf,
            },
            body: JSON.stringify({ setup_token: token }),
            redirect: 'error',
        }).then((response) => {
            if (response.status === 204) window.location.reload();
        }, () => {});
    }
}

window.addEventListener('hashchange', () => {
    if (window.location.pathname === '/setup' && window.location.hash) {
        window.location.reload();
    }
});
