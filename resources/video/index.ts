import { cancelRender, continueRender, delayRender, getRemotionEnvironment, registerRoot } from 'remotion';
import { RemotionRoot } from './Root';

if (getRemotionEnvironment().isRendering) {
    // CSS aplikasi dan Studio memakai satu font variabel. Tunggu agar frame awal tidak memakai font fallback.
    const fontRender = delayRender('Memuat Plus Jakarta Sans lokal');
    document.fonts.load('800 1rem "Plus Jakarta Sans"').then(() => continueRender(fontRender), cancelRender);
}

registerRoot(RemotionRoot);
