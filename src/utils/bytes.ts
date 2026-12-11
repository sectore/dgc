/** The bytes of all items. */
export const sumBytes = (list: { bytes: number }[]) => list.reduce((n, item) => n + item.bytes, 0);
