/**
 * Utility for conditionally joining class names
 */

/**
 * Combines class names intelligently
 * @param {...(string|object|array)} classes - class names to combine
 * @returns {string}
 */
export function cn(...classes) {
  return classes
    .flat()
    .filter((c) => typeof c === 'string' && c.trim())
    .join(' ');
}

export default cn;
