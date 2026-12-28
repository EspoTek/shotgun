// What this theme makes of the car's own words.

// What a video's title has round the song: (Official Music Video), [HD], (Lyrics).
const EXTRAS = /\s*[([][^)\]]*\b(?:official|lyrics?|audio|video|visuali[sz]er|hd|hq|4k|remaster(?:ed)?)\b[^)\]]*[)\]]/gi;

/** A song's title without that, or the artist in front of it, for where the whole of it is too long to be large. */
export function songOnly({ title, artist }) {
  let short = title.replace(EXTRAS, '').trim();
  const by = artist ? short.match(/^(.+?)\s+[-–—]\s+(.+)$/) : null;
  if (by && by[1].toLowerCase() === artist.toLowerCase()) short = by[2];
  return short || title;
}

export const ago = (at) => {
  const minutes = Math.floor((Date.now() - at) / 60000);
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
};
