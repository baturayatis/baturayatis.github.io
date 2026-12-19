import { fruitArt } from './fruit-art.mjs';
import { themeArt } from './theme-art.mjs';

export const backArt = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 30 16 16 30 2 16Z M16 9l7 7-7 7-7-7Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

export function cardArt(pack, index) {
    return pack === 'fruit' ? fruitArt(index) : themeArt(pack, index);
}
