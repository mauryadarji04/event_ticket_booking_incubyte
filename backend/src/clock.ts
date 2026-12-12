/** Injectable clock abstraction for deterministic time-based rules and tests. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export const fixedClock = (date: string | Date): Clock => {
  const ms = new Date(date).getTime();
  return () => new Date(ms);
};

export const hasStarted = (dateTime: string, now: Clock): boolean =>
  new Date(dateTime).getTime() <= now().getTime();
