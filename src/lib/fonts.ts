/** The page's fonts for canvas text. Canvas can't use one until it has loaded. */
async function load(variable: string, weights: number[]): Promise<string> {
  const css = getComputedStyle(document.documentElement);
  const family = `${css.getPropertyValue(variable) || "sans-serif"}, sans-serif`;
  await Promise.all(weights.map((w) => document.fonts.load(`${w} 100px ${family}`))).catch(
    () => undefined,
  );
  return family;
}

/** Chakra Petch, for everything. */
export const canvasFont = () => load("--font-chakra", [500, 600, 700]);

/** Tilt Neon, for the one lit sign. */
export const tubeFont = () => load("--font-tilt", [400]);
