import { AVATARS, type PokemonSummary, type TrainerProfile } from '../domain/types';
import { officialArtworkUrl } from './pokeApi';

function loadArtwork(id: number): Promise<HTMLImageElement | null> {
  const source = officialArtworkUrl(id);
  if (!source) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

export async function downloadTrainerCard(profile: TrainerProfile, team: PokemonSummary[]): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('PNG export is unavailable in this browser.');

  const images = await Promise.all(team.map((pokemon) => loadArtwork(pokemon.id)));
  const themeColors: Record<TrainerProfile['theme'], [string, string, string]> = {
    sunset: ['#f27b60', '#6e354d', '#ffe6a7'],
    meadow: ['#4f9a73', '#214c46', '#e5f1bd'],
    ocean: ['#438eb4', '#254a72', '#b9e7ed'],
    midnight: ['#444477', '#201f3d', '#e2d4ff'],
  };
  const [top, bottom, accent] = themeColors[profile.theme];
  const gradient = context.createLinearGradient(0, 0, 1200, 760);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  context.fillStyle = '#f7f0de';
  context.fillRect(0, 0, 1200, 760);
  roundedRect(context, 28, 28, 1144, 704, 36);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = '#ffffff';
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = accent;
  context.globalAlpha = 0.16;
  context.beginPath();
  context.arc(1080, 150, 220, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;

  const avatar = AVATARS.find((item) => item.id === profile.avatarId)?.emoji ?? 'T';
  context.textAlign = 'left';
  context.fillStyle = '#fffaf1';
  context.font = '700 24px system-ui, sans-serif';
  context.fillText('POKEDATADEX / TRAINER CARD', 76, 92);
  context.font = '700 58px system-ui, sans-serif';
  context.fillText(profile.nickname.trim() || 'Your Trainer', 76, 180, 680);
  context.font = '600 24px system-ui, sans-serif';
  context.fillStyle = accent;
  context.fillText(profile.title.toUpperCase(), 78, 226);
  context.font = '96px system-ui, sans-serif';
  context.fillText(avatar, 980, 165);
  context.font = '500 18px system-ui, sans-serif';
  context.fillStyle = '#fffaf1';
  context.fillText('YOUR FIELD TEAM', 78, 292);

  team.slice(0, 6).forEach((pokemon, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = 72 + col * 352;
    const y = 322 + row * 174;
    roundedRect(context, x, y, 324, 148, 20);
    context.fillStyle = 'rgba(255, 250, 241, 0.14)';
    context.fill();
    const image = images[index];
    if (image) context.drawImage(image, x + 14, y + 14, 116, 116);
    context.textAlign = 'left';
    context.fillStyle = '#fffaf1';
    context.font = '700 25px system-ui, sans-serif';
    context.fillText(pokemon.name.toUpperCase(), x + 145, y + 64, 165);
    context.font = '500 17px system-ui, sans-serif';
    context.fillStyle = accent;
    context.fillText(`#${String(pokemon.id).padStart(4, '0')}`, x + 147, y + 98);
  });
  context.textAlign = 'right';
  context.font = '500 15px system-ui, sans-serif';
  context.fillStyle = 'rgba(255,255,255,.8)';
  context.fillText('Made in your browser', 1120, 700);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('The browser could not export this card.')), 'image/png');
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'pokedatedex-trainer-card.png';
  link.rel = 'noopener';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}
