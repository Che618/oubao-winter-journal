// 先显示未翻开的 LOGO 原图，再下载应用与字体。
const cover = document.querySelector<HTMLImageElement>('#startup-cover img');
void (cover?.decode().catch(() => {}) ?? Promise.resolve()).then(() => import('./main'));
export {};
