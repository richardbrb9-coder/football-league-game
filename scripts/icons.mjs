import sharp from 'sharp';
const ball = (s) => `<g transform="translate(256 256) scale(${s})"><circle r="150" fill="#fff"/><path fill="#0a2269" d="M0-62 59-19 36 50h-72l-23-69zM-30-146 0-122l30-24a150 150 0 0 0-60 0zM146-34l-32 22 8 40 28 0a150 150 0 0 0-4-62zM-146-34l32 22-8 40-28 0a150 150 0 0 1 4-62zM70 132l-2-38 38-14 20 24a150 150 0 0 1-56 28zM-70 132l2-38-38-14-20 24a150 150 0 0 0 56 28z"/><path stroke="#0a2269" stroke-width="10" d="M0-62v-60M59-19l55 7M36 50l32 44M-36 50l-32 44M-59-19l-55 7"/></g>`;
const svg = (r, s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#1238b4"/><stop offset="1" stop-color="#0a2269"/></linearGradient></defs><rect width="512" height="512" rx="${r}" fill="url(#g)"/><rect y="440" width="512" height="${r ? 0 : 72}" fill="#e3131b"/>${ball(s)}</svg>`);
await sharp(svg(96, 1.2)).resize(192).png().toFile('public/icon-192.png');
await sharp(svg(96, 1.2)).resize(512).png().toFile('public/icon-512.png');
await sharp(svg(0, 0.95)).resize(512).png().toFile('public/icon-maskable.png');
