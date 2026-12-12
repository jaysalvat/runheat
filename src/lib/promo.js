// The presentation video isn't in the repository: its address is a build variable, VITE_PROMO_VIDEO
// (README, "Deploy your own"). Beside the .mp4, under the same name: .av1.mp4 (a third lighter, for
// the browsers that read it) and .jpg (its picture). Without it, the welcome popup shows no video.
// VITE_PROMO_VIDEO_VERTICAL, optional, is the one played on phones held upright.
const film = (file) =>
  file
    ? { h264: file, av1: file.replace(/\.mp4$/, '.av1.mp4'), picture: file.replace(/\.mp4$/, '.jpg') }
    : null;

export const promo = film(import.meta.env.VITE_PROMO_VIDEO);
export const promoVertical = film(import.meta.env.VITE_PROMO_VIDEO_VERTICAL);
