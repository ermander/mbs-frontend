/**
 * The `cover_bookmakers` parameter of GET /matcher/results (§14.102, §14.425): the bookmakers
 * the legs other than the stake leg may sit on, exactly the ones chosen in the page's cover menu
 * («Exchange» on the Oddsmatcher, «Bookmaker di copertura» on the Dutcher and the Trimatcher,
 * exchanges included). Nothing is added to the choice: until §14.425 a choice of books only
 * brought every exchange along, so a Dutcher with Bet365 as cover showed Betfair covers too.
 * Nothing chosen: no parameter (any bookmaker). Sorted, so the same choice gives the same query key.
 */
export function coverBookmakersParam(selectedCovers: string[]): string | undefined {
  if (selectedCovers.length === 0) return undefined
  return [...new Set(selectedCovers)].sort().join(',')
}

/** The `bookmaker` parameter: the chosen books, sorted for a stable query key. */
export function bookmakersParam(selectedBooks: string[]): string | undefined {
  if (selectedBooks.length === 0) return undefined
  return [...new Set(selectedBooks)].sort().join(',')
}
