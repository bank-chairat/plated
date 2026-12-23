/** Ready-made pictures for anyone who would rather not use a photo. Files are in public/avatars. */
export const AVATARS = ['orange', 'lemon', 'lime', 'kiwi', 'tomato', 'watermelon', 'egg', 'onion', 'cucumber', 'dragonfruit', 'beet', 'avocado'].map((name) => ({
  name: name === 'orange' ? 'blood orange' : name === 'dragonfruit' ? 'dragon fruit' : name,
  src: `/avatars/slice-${name}.webp`,
}))
