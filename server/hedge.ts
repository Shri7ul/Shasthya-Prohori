export interface HedgedChoice<T> {
  readonly value: T;
  readonly winner: 'primary' | 'secondary';
}

type Settled<T> =
  | { readonly side: 'primary'; readonly value: T }
  | { readonly side: 'secondary'; readonly value: T };

type PrimaryWindow<T> =
  | { readonly kind: 'value'; readonly value: T }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'error' };

function waitForPrimary<T>(primary: Promise<T>, windowMs: number): Promise<PrimaryWindow<T>> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout>;
    const finish = (result: PrimaryWindow<T>): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    timer = setTimeout(() => finish({ kind: 'timeout' }), Math.max(0, windowMs));
    primary.then(
      (value) => finish({ kind: 'value', value }),
      () => finish({ kind: 'error' }),
    );
  });
}

/**
 * Resolve two already-started attempts. A usable primary always wins when it
 * arrives first. A usable secondary waits briefly so a nearly-simultaneous
 * higher-quality primary can win; after the window the secondary is used.
 */
export async function raceWithPreference<T>(
  primary: Promise<T>,
  secondary: Promise<T>,
  isPreferred: (value: T) => boolean,
  preferPrimaryWithinMs: number,
): Promise<HedgedChoice<T>> {
  // Attach rejection handlers up front so an ignored losing attempt cannot
  // become an unhandled rejection after the winner returns.
  primary.catch(() => undefined);
  secondary.catch(() => undefined);

  const first = await Promise.race<Settled<T>>([
    primary.then((value): Settled<T> => ({ side: 'primary', value })),
    secondary.then((value): Settled<T> => ({ side: 'secondary', value })),
  ]);

  if (first.side === 'primary') {
    if (isPreferred(first.value)) return { value: first.value, winner: 'primary' };
    const secondaryValue = await secondary;
    if (isPreferred(secondaryValue)) return { value: secondaryValue, winner: 'secondary' };
    return { value: first.value, winner: 'primary' };
  }

  if (!isPreferred(first.value)) {
    const primaryValue = await primary;
    if (isPreferred(primaryValue)) return { value: primaryValue, winner: 'primary' };
    return { value: first.value, winner: 'secondary' };
  }

  const primaryWindow = await waitForPrimary(primary, preferPrimaryWithinMs);
  if (primaryWindow.kind === 'value' && isPreferred(primaryWindow.value)) {
    return { value: primaryWindow.value, winner: 'primary' };
  }
  return { value: first.value, winner: 'secondary' };
}