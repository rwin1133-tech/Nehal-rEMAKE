// Audio is addressed by role, never by file. Replace a file by editing `url` only.
const B = import.meta.env.BASE_URL;
export const AUDIO = {
  ambience: [
    { id: 'wind', title: 'باد و پرنده‌ها', url: `${B}assets/audio/ambience-wind-birds.mp3`, areas: { entrance: 0.9, hall: 0.25, garden: 0.5, hidden: 0.8 } },
    { id: 'interior', title: 'طبیعت آرام', url: `${B}assets/audio/ambience-nature-soft.mp3`, areas: { hall: 0.8, counter: 0.7, reading: 0.8, garden: 0.55, art: 0.8, photo: 0.8, personal: 0.7, shop: 0.7 } },
    { id: 'rain', title: 'باران در جنگل', url: `${B}assets/audio/ambience-rain-forest.mp3`, areas: { personal: 0.35, garden: 0.2, hidden: 0.55 } },
  ],
  // Extra tracks for the playlist (selectable only by hand; never used by the automatic area mix).
  // Put files in public/assets/music/ and add: { id: 'my-song', title: 'نام آهنگ', url: `${B}assets/music/my-song.mp3` }
  music: [],
};
