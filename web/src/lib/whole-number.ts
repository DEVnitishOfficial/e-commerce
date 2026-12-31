/** Reads a number out of an address. Anyone can edit an address, so a wrong value is no value. */
export const wholeNumber = (value: string | null | undefined, min: number, max: number) => {
  const number = Number(value?.trim() || NaN);
  return Number.isInteger(number) && number >= min && number <= max ? number : undefined;
};
