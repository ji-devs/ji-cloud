// Consumers: the card games and the printed cards.

/** Goes on after `ms` milliseconds. A task awaits it through its `run`, so that it can be cancelled. */
export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
