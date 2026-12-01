/** The player's last known level (home, profile, results), so Sax has the right head everywhere. */
let known = 1;

export const rememberLevel = (level: number) => {
  known = level;
};
export const knownLevel = () => known;
